import { runLawMonitorCycle } from "./law-monitor";
import { recoverInterruptedRuns } from "./recover-runs";
import { runInboxCycle } from "./inbox";
import { recordWorkerCycle } from "./health";

export interface WorkerOptions {
  signal: AbortSignal;
  intervalMs?: number;
  once?: boolean;
  throwOnError?: boolean;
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
  let lastScheduledAt = 0;

  while (!input.signal.aborted) {
    let cycleError: string | undefined;
    try {
      const inbox = await runInboxCycle({ signal: input.signal });
      if (inbox.discovered || inbox.claimed || inbox.failed || inbox.recovered || inbox.pausedAssociations || inbox.busy) {
        console.log(JSON.stringify({ worker: "inbox", ...inbox }));
      }
    } catch (error) {
      cycleError = `Inbox cycle failed: ${error instanceof Error ? error.message : "unknown error"}`;
      onError(cycleError);
    }

    const now = Date.now();
    if (input.once || now - lastScheduledAt >= interval) {
      lastScheduledAt = now;
      try {
        const law = await runLawMonitorCycle({ signal: input.signal });
        if (!law.stopped) {
          console.log(JSON.stringify({ worker: "law-monitor", checkedUrls: law.checkedUrls, changedRules: law.changedRules, reviewTasks: law.reviewTasks, errors: law.errors.length }));
        }
      } catch (error) {
        cycleError = `Law monitor failed: ${error instanceof Error ? error.message : "unknown error"}`;
        onError(cycleError);
      }

      if (input.signal.aborted) break;
      try {
        const recovery = await recoverInterruptedRuns({ signal: input.signal });
        if (recovery.recovered.length > 0 || recovery.failed.length > 0) {
          console.log(JSON.stringify({ worker: "recovery", ...recovery }));
        }
      } catch (error) {
        cycleError = `Run recovery failed: ${error instanceof Error ? error.message : "unknown error"}`;
        onError(cycleError);
      }
    }

    recordWorkerCycle(new Date().toISOString(), cycleError);
    if (cycleError && input.throwOnError) throw new Error(cycleError);
    if (input.once || input.signal.aborted) break;
    await delay(1_000, input.signal);
  }
}
