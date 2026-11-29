import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type { RunContext } from "@/core/contracts";
import { RunController } from "./controller";

export function createRunController(
  context: RunContext,
  options: ConstructorParameters<typeof RunController>[1] = {},
): RunController {
  return new RunController(context, options);
}

export interface CancellationSummary {
  runId: string;
  cancelledActions: number;
  completedActions: number;
  pendingCalls: number;
}

export async function requestRunCancellation(input: {
  associationId: string;
  runId: string;
  actorId: string;
  reason?: string;
}): Promise<CancellationSummary | null> {
  const client = await database.connect();
  let summary: CancellationSummary | null = null;
  try {
    await client.query("BEGIN");
    const run = await client.query(
      `SELECT id,state FROM runs WHERE id=$1 AND association_id=$2 FOR UPDATE`,
      [input.runId, input.associationId],
    );
    const row = run.rows[0];
    if (!row || ["completed", "held", "review", "cancelled", "failed"].includes(row.state)) {
      await client.query("COMMIT");
      return null;
    }
    const actions = await client.query(
      "SELECT status,count(*)::int AS count FROM actions WHERE run_id=$1 GROUP BY status",
      [input.runId],
    );
    const cancelledActions = actions.rows.find((item) => item.status === "cancelled")?.count ?? 0;
    const completedActions = actions.rows.find((item) => item.status === "completed")?.count ?? 0;
    await client.query(
      `UPDATE runs SET cancellation_requested=true,state='cancelled',cancellation_actor=$3,
         cancellation_reason=$4,cancelled_at=now(),updated_at=now() WHERE id=$1 AND association_id=$2`,
      [input.runId, input.associationId, input.actorId, input.reason ?? "operator stop"],
    );
    summary = {
      runId: input.runId,
      cancelledActions: Number(cancelledActions),
      completedActions: Number(completedActions),
      pendingCalls: ["observe", "normalize", "match", "verify", "decide", "act", "record"].includes(row.state) ? 1 : 0,
    };
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
  if (summary) {
    await appendAuditEvent({
      associationId: input.associationId,
      runId: input.runId,
      actorType: "user",
      actorId: input.actorId,
      type: "run.cancelled",
      inputRefs: [],
      outputRef: `pending_calls=${summary.pendingCalls};cancelled_actions=${summary.cancelledActions};completed_actions=${summary.completedActions};${input.reason ?? "operator stop"}`,
      costMicro: 0,
    });
  }
  return summary;
}

export async function requestAssociationStop(input: {
  associationId: string;
  actorId: string;
  reason?: string;
}): Promise<CancellationSummary[]> {
  const client = await database.connect();
  const summaries: CancellationSummary[] = [];
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO association_controls (association_id,inbox_paused,updated_at) VALUES ($1,true,now())
       ON CONFLICT (association_id) DO UPDATE SET inbox_paused=true,updated_at=now()`,
      [input.associationId],
    );
    const runs = await client.query(
      `SELECT id FROM runs WHERE association_id=$1 AND state NOT IN ('completed','held','review','cancelled','failed') FOR UPDATE`,
      [input.associationId],
    );
    for (const run of runs.rows) {
      const actions = await client.query(
        "SELECT status,count(*)::int AS count FROM actions WHERE run_id=$1 GROUP BY status",
        [run.id],
      );
      const cancelledActions = actions.rows.find((item) => item.status === "cancelled")?.count ?? 0;
      const completedActions = actions.rows.find((item) => item.status === "completed")?.count ?? 0;
      const state = await client.query("SELECT state FROM runs WHERE id=$1", [run.id]);
      await client.query(
        `UPDATE runs SET cancellation_requested=true,state='cancelled',cancellation_actor=$2,
           cancellation_reason=$3,cancelled_at=now(),updated_at=now() WHERE id=$1`,
        [run.id, input.actorId, input.reason ?? "stop everything"],
      );
      summaries.push({
        runId: String(run.id),
        cancelledActions: Number(cancelledActions),
        completedActions: Number(completedActions),
        pendingCalls: ["observe", "normalize", "match", "verify", "decide", "act", "record"].includes(state.rows[0]?.state) ? 1 : 0,
      });
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
  for (const summary of summaries) {
    await appendAuditEvent({
      associationId: input.associationId,
      runId: summary.runId,
      actorType: "user",
      actorId: input.actorId,
      type: "run.cancelled",
      inputRefs: [],
      outputRef: `pending_calls=${summary.pendingCalls};cancelled_actions=${summary.cancelledActions};completed_actions=${summary.completedActions};stop_everything`,
      costMicro: 0,
    });
  }
  await appendAuditEvent({
    associationId: input.associationId,
    actorType: "user",
    actorId: input.actorId,
    type: "association.stop_everything",
    inputRefs: summaries.map((summary) => summary.runId),
    outputRef: `cancelled_runs=${summaries.length};inbox_paused=true`,
    costMicro: 0,
  });
  return summaries;
}

export async function resumeAssociationInbox(input: { associationId: string; actorId: string }): Promise<void> {
  await database.query(
    `INSERT INTO association_controls (association_id,inbox_paused,updated_at) VALUES ($1,false,now())
     ON CONFLICT (association_id) DO UPDATE SET inbox_paused=false,updated_at=now()`,
    [input.associationId],
  );
  await appendAuditEvent({
    associationId: input.associationId,
    actorType: "user",
    actorId: input.actorId,
    type: "association.inbox_resumed",
    inputRefs: [],
    outputRef: "inbox_paused=false",
    costMicro: 0,
  });
}

export async function isAssociationInboxPaused(associationId: string): Promise<boolean> {
  const result = await database.query("SELECT inbox_paused FROM association_controls WHERE association_id=$1", [associationId]);
  return result.rows[0]?.inbox_paused === true;
}

export function watchRunCancellation(controller: RunController): () => void {
  let stopped = false;
  const timer = setInterval(() => {
    if (stopped) return;
    void database.query("SELECT cancellation_requested,cancellation_actor,cancellation_reason FROM runs WHERE id=$1", [controller.context.id])
      .then((result) => {
        const row = result.rows[0];
        if (row?.cancellation_requested && !controller.signal.aborted) {
          void controller.requestCancel({
            actorId: row.cancellation_actor ? String(row.cancellation_actor) : "operator",
            reason: row.cancellation_reason ? String(row.cancellation_reason) : "database cancellation",
            audit: false,
          }).catch(() => undefined);
        }
      })
      .catch(() => undefined);
  }, 100);
  return () => { stopped = true; clearInterval(timer); };
}

export { RunCancelledError, RunLimitError } from "./controller";
