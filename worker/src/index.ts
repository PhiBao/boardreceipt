import { runLawMonitorCycle } from "./law-monitor";
import { recoverInterruptedRuns } from "./recover-runs";

export interface WorkerOptions {
  signal: AbortSignal;
  intervalMs?: number;
  once?: boolean;
  onError?: (message: string) => void;
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

export async function runWorker(input: WorkerOptions): Promise<void> {
  const interval = input.intervalMs ?? 60_000;
  const onError = input.onError ?? ((message) => console.error(message));

  while (!input.signal.aborted) {
    try {
      const law = await runLawMonitorCycle({ signal: input.signal });
      if (!law.stopped) {
        console.log(JSON.stringify({ worker: "law-monitor", checkedUrls: law.checkedUrls, changedRules: law.changedRules, reviewTasks: law.reviewTasks, errors: law.errors.length }));
      }
    } catch (error) {
      onError(`Law monitor failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }

    if (input.signal.aborted) break;
    try {
      const recovery = await recoverInterruptedRuns({ signal: input.signal });
      if (recovery.recovered.length > 0 || recovery.failed.length > 0) {
        console.log(JSON.stringify({ worker: "recovery", ...recovery }));
      }
    } catch (error) {
      onError(`Run recovery failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }

    if (input.once || input.signal.aborted) break;
    await delay(interval, input.signal);
  }
}
