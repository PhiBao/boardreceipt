export {};

try {
  process.loadEnvFile();
} catch {
  // Environment variables supplied by the process are used when no .env exists.
}

const { runLawMonitorCycle } = await import("../worker/src/law-monitor.ts");
const result = await runLawMonitorCycle({ signal: new AbortController().signal });
console.log(JSON.stringify(result, null, 2));
await (await import("../src/db/client.ts")).database.end();
