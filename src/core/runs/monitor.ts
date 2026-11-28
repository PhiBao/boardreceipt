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
