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
  signal: AbortSignal;
}): Promise<void> {
  const interval = input.intervalMs ?? 1_000;
  while (!input.signal.aborted) {
    const snapshot = await input.load(input.runId);
    input.onUpdate(snapshot);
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
