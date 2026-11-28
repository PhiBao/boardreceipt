export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

const { mkdir, writeFile } = await import("node:fs/promises");
const path = await import("node:path");
const { captureSolariPage } = await import("../src/connectors/solari/client.ts");

const capture = await captureSolariPage("https://www.flsenate.gov/Laws/Statutes/2026/0720.3055");
if (!capture.title.includes("3055") || !capture.title.includes("Florida Statutes")) {
  throw new Error(`Unexpected Solari page title: ${capture.title}`);
}
if (!capture.text.includes("Contracts for products and services")) {
  throw new Error("Solari did not capture the official statute body.");
}
if (!capture.released) throw new Error("Solari session was not released.");

const report = {
  provider: "solari",
  sdk: "@solarisdk/browser@0.5.2",
  verifiedAt: new Date().toISOString(),
  capture,
};
const directory = path.join(process.cwd(), "docs", "spikes");
await mkdir(directory, { recursive: true });
await writeFile(path.join(directory, "solari.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({
  verified: true,
  title: capture.title,
  sessionId: capture.sessionId,
  released: capture.released,
  recordingEnabled: capture.recordingEnabled,
  stealthEnabled: capture.stealthEnabled,
  egress: capture.egress,
  replay: capture.replay,
  contentHash: capture.contentHash,
}, null, 2));
