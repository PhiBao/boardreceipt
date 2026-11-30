import type { RunContext } from "@/core/contracts";
import { isTerminal } from "./machine";

export interface RunSnapshot {
  run: RunContext;
  recentEvents: {
    id: string;
    type: string;
    occurredAt: string;
    actorType: string;
    actorId: string;
    tool?: string;
    outputRef?: string;
    costMicro: number;
    metadata?: Record<string, unknown>;
  }[];
  unknownCostCalls: number;
  decision?: {
    id: string;
    outcome: string;
    reason: string;
    ruleVersions: string[];
    permittedNextAction: string;
  };
}

export function countUnknownCostCalls(events: RunSnapshot["recentEvents"]): number {
  return events.filter((event) =>
    event.type === "tool.returned" &&
    event.metadata?.costStatus === "unknown"
  ).length;
}

export async function pollRun(input: {
  runId: string;
  load: (runId: string) => Promise<RunSnapshot>;
  onUpdate: (snapshot: RunSnapshot) => void;
  intervalMs?: number;
  maxConsecutiveErrors?: number;
  signal: AbortSignal;
}): Promise<void> {
  const interval = input.intervalMs ?? 1_000;
  const maxConsecutiveErrors = input.maxConsecutiveErrors ?? 5;
  let consecutiveErrors = 0;
  while (!input.signal.aborted) {
    try {
      const snapshot = await input.load(input.runId);
      consecutiveErrors = 0;
      input.onUpdate(snapshot);
      if (isTerminal(snapshot.run.state)) return;
    } catch (error) {
      if (input.signal.aborted) return;
      consecutiveErrors += 1;
      if (consecutiveErrors >= maxConsecutiveErrors) throw error;
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, interval);
      input.signal.addEventListener("abort", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    });
  }
}
