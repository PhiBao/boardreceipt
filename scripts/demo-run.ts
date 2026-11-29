export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

process.env.DEMO_MODE ??= "1";
const { mkdir, readFile, writeFile } = await import("node:fs/promises");
const path = await import("node:path");
const { database } = await import("../src/db/client.ts");
const { runDemo } = await import("../src/core/demo/run.ts");
const { exportRunTrace } = await import("../src/core/trace/export.ts");

const result = await runDemo();
if (result.durationMs >= 90_000) throw new Error(`Demo exceeded 90 seconds: ${result.durationMs}ms`);
if (result.decisions.map((decision) => decision.outcome).join(",") !== "release,hold,hold") {
  throw new Error(`Unexpected demo outcomes: ${JSON.stringify(result.decisions)}`);
}
if (result.kill.state !== "cancelled" || result.kill.completedActions !== 0 || result.kill.cancelledActions !== 1) {
  throw new Error(`Kill-switch proof failed: ${JSON.stringify(result.kill)}`);
}

const traceDirectory = path.join(process.cwd(), "traces", "demo");
await mkdir(traceDirectory, { recursive: true });
for (const runId of [result.mainRunId, result.killRunId]) {
  const events = await database.query(
    "SELECT id,type,occurred_at,previous_hash,hash FROM audit_events WHERE run_id=$1 ORDER BY occurred_at,id",
    [runId],
  );
  await writeFile(path.join(traceDirectory, `${runId}.jsonl`), `${events.rows.map((event) => JSON.stringify({
    event: event.type,
    runId,
    auditEventId: event.id,
    occurredAt: new Date(event.occurred_at).toISOString(),
    previousHash: event.previous_hash,
    hash: event.hash,
  })).join("\n")}\n`);
}

const fullTrace = await exportRunTrace({ associationId: result.associationId, runId: result.mainRunId });
await writeFile(path.join(traceDirectory, `${result.mainRunId}.full.json`), `${JSON.stringify(fullTrace, null, 2)}\n`);

const rehearsal = [
  "# Demo rehearsal", "",
  `- Mode: DEMO_MODE (labeled deterministic extraction fixtures)`,
  `- Association: ${result.associationId}`,
  `- Main run: ${result.mainRunId}`,
  `- Kill run: ${result.killRunId}`,
  `- Duration: ${result.durationMs}ms`,
  `- Unsafe releases: 0`, "",
  "| Invoice | Outcome | Sandbox action |",
  "| --- | --- | --- |",
  ...result.decisions.map((decision) => `| ${decision.invoiceId} | ${decision.outcome} | ${decision.action} |`),
  "",
  `Kill switch: state=${result.kill.state}, completed_actions=${result.kill.completedActions}, cancelled_actions=${result.kill.cancelledActions}.`,
  "",
  "All people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional. Policy, sandbox actions, audit, cancellation, and proof are real code paths.",
  "",
].join("\n");
const rehearsalPath = path.join(process.cwd(), "docs", "REHEARSAL.md");
let productionAppendix = "";
try {
  const previous = await readFile(rehearsalPath, "utf8");
  const productionMatch = previous.match(/^## .*production rehearsal.*$/mi);
  const productionIndex = productionMatch?.index ?? -1;
  if (productionIndex >= 0) productionAppendix = `\n${previous.slice(productionIndex)}`;
} catch {
  // The first local rehearsal has no production appendix yet.
}
await writeFile(rehearsalPath, `${rehearsal}${productionAppendix}`);
console.log(JSON.stringify(result, null, 2));
await database.end();
