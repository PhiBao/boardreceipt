export {};

try {
  process.loadEnvFile();
} catch {
  // Environment variables supplied by the process are used when no .env exists.
}

const { runWorker } = await import("../worker/src/index.ts");
const { startWorkerHealth } = await import("../worker/src/health.ts");
const controller = new AbortController();
process.once("SIGINT", () => controller.abort());
process.once("SIGTERM", () => controller.abort());

const httpMode = process.env.WORKER_MODE === "http";
let activeCycle: Promise<void> | undefined;
const health = startWorkerHealth(Number(process.env.PORT ?? 3000), httpMode ? {
  cycleToken: process.env.WORKER_CYCLE_TOKEN,
  onCycle: async () => {
    const cycle = runWorker({ signal: new AbortController().signal, once: true, throwOnError: true });
    activeCycle = cycle;
    try {
      await cycle;
    } finally {
      if (activeCycle === cycle) activeCycle = undefined;
    }
  },
} : {});

if (httpMode) {
  await new Promise<void>((resolve) => {
    if (controller.signal.aborted) resolve();
    else controller.signal.addEventListener("abort", () => resolve(), { once: true });
  });
} else {
  await runWorker({ signal: controller.signal, once: process.argv.includes("--once") });
}

const healthClosed = new Promise<void>((resolve, reject) => health.close((error) => error ? reject(error) : resolve()));
if (activeCycle) await activeCycle.catch(() => undefined);
await (await import("../src/db/client.ts")).database.end();
await healthClosed;
