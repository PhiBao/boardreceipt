import { EventEmitter } from "node:events";
import { database } from "@/db/client";
import type { RunContext } from "@/core/contracts";
import { isTerminal } from "./machine";

export interface RunSnapshot {
  run: RunContext;
  recentEvents: {
    id: string;
    type: string;
    occurredAt: string;
    actorType: string;
    outputRef?: string;
    costMicro: number;
  }[];
  decision?: {
    id: string;
    outcome: string;
    reason: string;
    permittedNextAction: string;
  };
}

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

  const [events, decisions] = await Promise.all([
    database.query(
      `SELECT id, type, occurred_at, actor_type, output_ref, cost_micro
       FROM audit_events WHERE run_id = $1
       ORDER BY occurred_at DESC LIMIT 20`,
      [runId],
    ),
    database.query(
      `SELECT id, outcome, reason, permitted_next_action FROM decisions
       WHERE run_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [runId],
    ),
  ]);

  return {
    run: {
      id: row.id,
      associationId: row.association_id,
      trigger: row.trigger,
      state: row.state,
      costMicro: Number(row.cost_micro),
      steps: Number(row.steps),
      maxSteps: Number(row.max_steps),
      timeoutMs: Number(row.timeout_ms),
      cancellationRequested: row.cancellation_requested,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    },
    recentEvents: events.rows.map((event) => ({
      id: event.id,
      type: event.type,
      occurredAt: new Date(event.occurred_at).toISOString(),
      actorType: event.actor_type,
      outputRef: event.output_ref ?? undefined,
      costMicro: Number(event.cost_micro),
    })),
    decision: decisions.rows[0] ? {
      id: decisions.rows[0].id,
      outcome: decisions.rows[0].outcome,
      reason: decisions.rows[0].reason,
      permittedNextAction: decisions.rows[0].permitted_next_action,
    } : undefined,
  };
}

export async function pollRun(input: {
  runId: string;
  load: (runId: string) => Promise<RunSnapshot>;
  onUpdate: (snapshot: RunSnapshot) => void;
  intervalMs?: number;
  signal: AbortSignal;
}): Promise<void> {
  const interval = input.intervalMs ?? 1_000;
  while (!input.signal.aborted) {
    const snapshot = await input.load(input.runId);
    input.onUpdate(snapshot);
    publishRunEvent(input.runId, snapshot);
    if (isTerminal(snapshot.run.state)) return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, interval);
      input.signal.addEventListener("abort", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    });
  }
}
