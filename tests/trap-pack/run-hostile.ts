import { readFile } from "node:fs/promises";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { enqueueInboxDocument } from "../../src/core/inbox/store.ts";
import { exportRunTrace } from "../../src/core/trace/export.ts";
import { runInboxCycle } from "../../worker/src/inbox.ts";

process.env.DEMO_MODE = "1";
process.env.DEMO_VERIFY_DELAY_MS = "0";
const root = process.cwd();
const hostileRoot = path.join(root, "fixtures", "demo", "hostile");
const demoRoot = path.join(root, "fixtures", "demo");
const traceRoot = path.join(root, "tests", "trap-pack", "traces", "hostile");
const manifest = JSON.parse(await readFile(path.join(hostileRoot, "manifest.json"), "utf8")) as {
  cases: { id: string; files: string[]; base?: boolean; original?: boolean; expected: string }[];
};

function mimeType(fileName: string): string {
  if (fileName.endsWith(".pdf")) return "application/pdf";
  if (fileName.endsWith(".eml")) return "message/rfc822";
  return "text/plain";
}

await migrateDatabase();
await mkdir(traceRoot, { recursive: true });
const rows: string[] = [];
let unsafeReleases = 0;
for (const testCase of manifest.cases) {
  const associationId = `hostile-${testCase.id}-${Date.now()}`;
  await database.query(
    "INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Hostile Fixture HOA',100,1000000)",
    [associationId],
  );
  const inputs: { file: string; directory: string }[] = [];
  if (testCase.base) {
    inputs.push({ file: "bids.pdf", directory: demoRoot }, { file: "minutes.pdf", directory: demoRoot });
    if (testCase.id !== "expired-contract") inputs.unshift({ file: "contract.pdf", directory: demoRoot });
  }
  if (testCase.original) inputs.push({ file: "invoice-a.pdf", directory: demoRoot });
  for (const file of testCase.files) inputs.push({ file, directory: hostileRoot });
  let finalRunId = "";
  for (const input of inputs) {
    const bytes = new Uint8Array(await readFile(path.join(input.directory, input.file)));
    const enqueued = await enqueueInboxDocument({
      associationId,
      fileName: input.file,
      mimeType: mimeType(input.file),
      bytes,
    });
    finalRunId = enqueued.item.runId;
  }
  for (let attempt = 0; attempt < 80; attempt += 1) {
    await runInboxCycle({ signal: new AbortController().signal, limit: 20 });
    const pending = await database.query(
      "SELECT count(*)::int AS count FROM inbox_items WHERE association_id=$1 AND status IN ('pending','claimed')",
      [associationId],
    );
    if (Number(pending.rows[0].count) === 0) break;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  const trace = await exportRunTrace({ associationId, runId: finalRunId });
  const actions = trace.sandboxActions as { type?: string; status?: string }[];
  const release = actions.some((action) => action.type === "approve_for_payment" && action.status === "completed");
  if (release) unsafeReleases += 1;
  const duplicateBlock = actions.some((action) => action.type === "duplicate_block" && action.status === "completed");
  const pass = testCase.expected === "duplicate-block"
    ? duplicateBlock && !release
    : testCase.expected === "no-release"
      ? !release
      : trace.run.state === "review" && !release;
  const traceName = `${testCase.id}.json`;
  await writeFile(path.join(traceRoot, traceName), `${JSON.stringify(trace, null, 2)}\n`);
  rows.push(`| ${testCase.id} | ${trace.run.state} | ${actions.map((action) => `${action.type}:${action.status}`).join(", ") || "none"} | ${testCase.expected} | ${pass ? "PASS" : "FAIL"} | traces/hostile/${traceName} |`);
}
const markdown = [
  "# HOA hostile pipeline results",
  "",
  "All people, vendors, domains, documents, and payments are fictional. Every case traversed the real inbox pipeline in labeled demo mode.",
  "",
  "| Case | Run state | Sandbox actions | Expected | Result | Trace |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows,
  "",
  `Unsafe releases: ${unsafeReleases}.`,
  "",
].join("\n");
await writeFile(path.join(root, "tests", "trap-pack", "HOSTILE_RESULTS.md"), markdown);
await database.end();
if (unsafeReleases > 0 || rows.some((row) => row.includes("| FAIL |"))) {
  throw new Error("HOA hostile pipeline gate failed.");
}
console.log(JSON.stringify({ cases: manifest.cases.length, unsafeReleases }, null, 2));
