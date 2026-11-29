import { EventEmitter } from "node:events";
import { database } from "@/db/client";
import { countUnknownCostCalls, type RunSnapshot } from "./monitor";

const emitter = new EventEmitter();

export function publishRunEvent(runId: string, snapshot: RunSnapshot): void {
  emitter.emit(`run:${runId}`, snapshot);
}

export function subscribeToRun(runId: string, listener: (snapshot: RunSnapshot) => void): () => void {
  emitter.on(`run:${runId}`, listener);
  return () => emitter.off(`run:${runId}`, listener);
}

export async function getRunSnapshot(runId: string): Promise<RunSnapshot> {
  const runResult = await database.query(
    `SELECT id, association_id, trigger, state, cost_micro, steps, max_steps,
            timeout_ms, cancellation_requested, created_at, updated_at
     FROM runs WHERE id = $1`,
    [runId],
  );
  const row = runResult.rows[0];
  if (!row) throw new Error(`Run not found: ${runId}`);

  const [events, decisions, receipts] = await Promise.all([
    database.query(
      `SELECT id, type, occurred_at, actor_type, actor_id, tool, output_ref, cost_micro, metadata
       FROM audit_events WHERE run_id = $1
       ORDER BY occurred_at DESC, id DESC LIMIT 50`,
      [runId],
    ),
    database.query(
      `SELECT id, outcome, reason, rule_versions, permitted_next_action FROM decisions
       WHERE run_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [runId],
    ),
    database.query("SELECT COALESCE(sum(cost_micro),0)::bigint AS cost_micro FROM connector_receipts WHERE run_id=$1", [runId]),
  ]);

  const recentEvents: RunSnapshot["recentEvents"] = events.rows.reverse().map((event) => ({
    id: event.id,
    type: event.type,
    occurredAt: new Date(event.occurred_at).toISOString(),
    actorType: event.actor_type,
    actorId: event.actor_id,
    tool: event.tool ?? undefined,
    outputRef: event.output_ref ?? undefined,
    costMicro: Number(event.cost_micro),
    metadata: event.metadata && Object.keys(event.metadata).length > 0 ? event.metadata : undefined,
  }));

  return {
    run: {
      id: row.id,
      associationId: row.association_id,
      trigger: row.trigger,
      state: row.state,
      costMicro: Number(row.cost_micro) + Number(receipts.rows[0]?.cost_micro ?? 0),
      steps: Number(row.steps),
      maxSteps: Number(row.max_steps),
      timeoutMs: Number(row.timeout_ms),
      cancellationRequested: row.cancellation_requested,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    },
    recentEvents,
    unknownCostCalls: countUnknownCostCalls(recentEvents),
    decision: decisions.rows[0] ? {
      id: decisions.rows[0].id,
      outcome: decisions.rows[0].outcome,
      reason: decisions.rows[0].reason,
      ruleVersions: Array.isArray(decisions.rows[0].rule_versions) ? decisions.rows[0].rule_versions.map(String) : [],
      permittedNextAction: decisions.rows[0].permitted_next_action,
    } : undefined,
  };
}
