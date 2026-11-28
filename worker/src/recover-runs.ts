import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { decisionReceiptSchema } from "@/core/contracts";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { loadRunController, type RunController } from "@/core/runs/controller";
import { isTerminal } from "@/core/runs/machine";

export type RunRecoveryHandler = (controller: RunController, signal: AbortSignal) => Promise<void>;

export async function recoverRunWithDecision(controller: RunController, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return;
  const { associationId, id: runId, state } = controller.context;

  if (state === "record") {
    await controller.transition("completed");
  } else if (state === "act" || state === "decide") {
    const result = await database.query(
      `SELECT id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions,
              missing_artifacts, permitted_next_action, created_at
       FROM decisions WHERE run_id=$1 ORDER BY created_at DESC LIMIT 1`,
      [runId],
    );
    const row = result.rows[0];
    if (!row) {
      await controller.transition("review");
    } else {
      const receipt = decisionReceiptSchema.parse({
        id: row.id,
        runId: row.run_id,
        invoiceId: row.invoice_id,
        outcome: row.outcome,
        reason: row.reason,
        evidenceLinks: row.evidence_links,
        ruleVersions: row.rule_versions,
        missingArtifacts: row.missing_artifacts,
        permittedNextAction: row.permitted_next_action,
        createdAt: new Date(row.created_at).toISOString(),
      });
      if (state === "decide") await controller.transition("act");
      await executeSandboxAction(runId, receipt, signal);
      await controller.transition("record");
      await controller.transition("completed");
    }
  } else {
    await controller.transition("review");
  }

  await appendAuditEvent({
    associationId,
    runId,
    actorType: "system",
    actorId: "worker-recovery",
    type: "run.recovered",
    inputRefs: [],
    outputRef: controller.state,
    costMicro: 0,
  });
}

export async function recoverInterruptedRuns(input: {
  signal: AbortSignal;
  olderThanMs?: number;
  limit?: number;
  handler?: RunRecoveryHandler;
  associationId?: string;
}): Promise<{ recovered: string[]; failed: { runId: string; message: string }[] }> {
  const olderThanMs = input.olderThanMs ?? 120_000;
  const limit = input.limit ?? 10;
  const handler = input.handler ?? recoverRunWithDecision;
  const result: { recovered: string[]; failed: { runId: string; message: string }[] } = { recovered: [], failed: [] };
  const associationFilter = input.associationId ? "AND association_id=$3" : "";
  const candidates = await database.query(
    `SELECT id, association_id, updated_at FROM runs
     WHERE state NOT IN ('completed','held','review','cancelled','failed')
       AND cancellation_requested=false
       AND updated_at < now() - ($1::int * interval '1 millisecond')
       ${associationFilter}
     ORDER BY updated_at ASC LIMIT $2`,
    input.associationId ? [olderThanMs, limit, input.associationId] : [olderThanMs, limit],
  );

  for (const candidate of candidates.rows) {
    if (input.signal.aborted) break;
    const claimed = await database.query(
      `UPDATE runs SET updated_at=now()
       WHERE id=$1 AND association_id=$2
         AND updated_at < now() - ($3::int * interval '1 millisecond')
         AND state NOT IN ('completed','held','review','cancelled','failed')
       RETURNING id`,
      [candidate.id, candidate.association_id, olderThanMs],
    );
    if (!claimed.rows[0]) continue;

    try {
      const controller = await loadRunController(String(candidate.id));
      await handler(controller, input.signal);
      if (!isTerminal(controller.state)) throw new Error("Recovery handler did not reach a terminal state.");
      result.recovered.push(controller.context.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Recovery failed.";
      result.failed.push({ runId: String(candidate.id), message });
      const controller = await loadRunController(String(candidate.id)).catch(() => undefined);
      if (controller && !isTerminal(controller.state)) {
        await controller.transition("failed").catch(() => undefined);
      }
    }
  }

  return result;
}
