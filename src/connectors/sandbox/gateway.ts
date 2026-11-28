import { randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type { DecisionReceipt, SandboxAction } from "@/core/contracts";
import { RunCancelledError } from "@/core/runs/controller";
import { getInvoiceState } from "./ledger";

export interface SandboxGatewayOptions {
  delayMs?: number;
}

function mapAction(row: Record<string, unknown>): SandboxAction {
  return {
    id: String(row.id),
    runId: String(row.run_id),
    decisionId: String(row.decision_id),
    type: row.type as SandboxAction["type"],
    idempotencyKey: String(row.idempotency_key),
    status: row.status as SandboxAction["status"],
    beforeState: row.before_state as Record<string, unknown> | undefined,
    afterState: row.after_state as Record<string, unknown> | undefined,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function actionType(decision: DecisionReceipt): SandboxAction["type"] {
  switch (decision.permittedNextAction) {
    case "approve_for_payment": return "approve_for_payment";
    case "hold": return "hold";
    case "request_documents": return "draft_request";
    case "none": return "duplicate_block";
    default: throw new Error("Decision does not permit a sandbox action.");
  }
}

function afterState(decision: DecisionReceipt, type: SandboxAction["type"]): Record<string, unknown> {
  if (type === "draft_request") {
    return {
      invoiceId: decision.invoiceId,
      subject: `Documents needed for invoice ${decision.invoiceId}`,
      body: decision.reason,
    };
  }
  return {
    invoiceId: decision.invoiceId,
    status: type === "approve_for_payment" ? "approved_for_payment" : type === "hold" ? "held" : "blocked",
  };
}

export async function executeSandboxAction(
  runId: string,
  decision: DecisionReceipt,
  signal: AbortSignal,
  options: SandboxGatewayOptions = {},
): Promise<SandboxAction> {
  const run = await database.query("SELECT association_id FROM runs WHERE id = $1", [runId]);
  if (!run.rows[0]) throw new Error(`Run not found: ${runId}`);
  const associationId = String(run.rows[0].association_id);

  const type = actionType(decision);
  const idempotencyKey = `${runId}:${decision.id}:${type}`;
  const existing = await database.query(
    "SELECT * FROM actions WHERE run_id = $1 AND idempotency_key = $2",
    [runId, idempotencyKey],
  );
  if (existing.rows[0]) return mapAction(existing.rows[0]);

  const beforeState = { invoiceId: decision.invoiceId, status: await getInvoiceState(decision.invoiceId) };
  const id = randomUUID();
  const createdAt = new Date().toISOString();

  await database.query(
    `INSERT INTO actions (id, run_id, decision_id, type, idempotency_key, status, before_state, created_at)
     VALUES ($1,$2,$3,$4,$5,'pending',$6,$7)`,
    [id, runId, decision.id, type, idempotencyKey, JSON.stringify(beforeState), createdAt],
  );

  try {
    if (options.delayMs) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, options.delayMs);
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new RunCancelledError());
        }, { once: true });
      });
    }
    if (signal.aborted) throw new RunCancelledError();

    const state = afterState(decision, type);
    await database.query(
      "UPDATE actions SET status='completed', after_state=$2 WHERE id=$1",
      [id, JSON.stringify(state)],
    );
    await appendAuditEvent({
      associationId,
      runId,
      actorType: "agent",
      actorId: "boardreceipt",
      type: "sandbox.action.completed",
      inputRefs: [decision.id],
      outputRef: id,
      costMicro: 0,
    });

    return {
      id,
      runId,
      decisionId: decision.id,
      type,
      idempotencyKey,
      status: "completed",
      beforeState,
      afterState: state,
      createdAt,
    };
  } catch (error) {
    await database.query("UPDATE actions SET status='cancelled' WHERE id=$1", [id]);
    throw error;
  }
}
