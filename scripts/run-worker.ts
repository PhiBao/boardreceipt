export {};

try {
  process.loadEnvFile();
} catch {
  // Environment variables supplied by the process are used when no .env exists.
}

const { runWorker } = await import("../worker/src/index.ts");
const controller = new AbortController();
process.once("SIGINT", () => controller.abort());
process.once("SIGTERM", () => controller.abort());

await runWorker({ signal: controller.signal, once: process.argv.includes("--once") });
await (await import("../src/db/client.ts")).database.end();
