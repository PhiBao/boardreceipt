export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

process.env.DEMO_MODE = "1";
process.env.DEMO_VERIFY_DELAY_MS = "0";
const { createHash, randomUUID } = await import("node:crypto");
const { mkdir, readFile, readdir, unlink, writeFile } = await import("node:fs/promises");
const path = await import("node:path");
const { database } = await import("../src/db/client.ts");
const { migrateDatabase } = await import("../src/db/migrate.ts");
const { enqueueInboxDocument, finishInboxItem } = await import("../src/core/inbox/store.ts");
const { runInboxCycle } = await import("../worker/src/inbox.ts");
const { runInvoicePipeline } = await import("../src/core/pipeline/run-invoice.ts");
const { exportRunTrace } = await import("../src/core/trace/export.ts");
const { requestRunCancellation } = await import("../src/core/runs/cancel.ts");
const { RunCancelledError } = await import("../src/core/runs/controller.ts");
const { decisionReceiptDigest, renderDecisionReceipt } = await import("../src/core/decisions/receipt.ts");
const { verifyAuditChain } = await import("../src/core/audit/verify.ts");
const { withToolAudit } = await import("../src/core/audit/tools.ts");
const { section720303, section7203055 } = await import("../src/core/rules/index.ts");

const root = process.cwd();
const proofDirectory = path.join(root, "proof");
const traceDirectory = path.join(root, "traces", "demo");
await mkdir(proofDirectory, { recursive: true });
await mkdir(traceDirectory, { recursive: true });
await migrateDatabase();

const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
const associationId = `proof-${suffix}`;
await database.query(`INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Proof HOA',100,1000000)`, [associationId]);
const fixtureDirectory = path.join(root, "fixtures", "demo");
const fixtureNames = ["contract.pdf", "bids.pdf", "minutes.pdf", "budget.csv", "invoice-a.pdf", "invoice-b.pdf"];
const runByFile = new Map<string, string>();
for (const fileName of fixtureNames) {
  const bytes = await readFile(path.join(fixtureDirectory, fileName));
  const enqueued = await enqueueInboxDocument({
    associationId,
    fileName,
    mimeType: fileName.endsWith(".pdf") ? "application/pdf" : "text/csv",
    bytes: new Uint8Array(bytes),
    sourceKey: `${associationId}/proof/${fileName}`,
  });
  runByFile.set(fileName, enqueued.item.runId);
}
for (let attempt = 0; attempt < 120; attempt += 1) {
  await runInboxCycle({ signal: new AbortController().signal, limit: 20 });
  const pending = await database.query(
    "SELECT count(*)::int AS count FROM inbox_items WHERE association_id=$1 AND status IN ('pending','claimed')",
    [associationId],
  );
  if (Number(pending.rows[0].count) === 0) break;
  await new Promise((resolve) => setTimeout(resolve, 25));
}

const mainRunId = runByFile.get("invoice-a.pdf")!;
const holdRunId = runByFile.get("invoice-b.pdf")!;
const mainDecision = (await database.query("SELECT * FROM decisions WHERE run_id=$1", [mainRunId])).rows[0];
const holdDecision = (await database.query("SELECT * FROM decisions WHERE run_id=$1", [holdRunId])).rows[0];
if (!mainDecision || mainDecision.outcome !== "release" || !holdDecision || holdDecision.outcome !== "hold") {
  throw new Error("Proof pipeline did not produce the expected release and hold.");
}
const proofDecision = {
  id: mainDecision.id,
  runId: mainDecision.run_id,
  invoiceId: mainDecision.invoice_id,
  outcome: mainDecision.outcome,
  reason: mainDecision.reason,
  evidenceLinks: mainDecision.evidence_links,
  ruleVersions: mainDecision.rule_versions,
  missingArtifacts: mainDecision.missing_artifacts,
  permittedNextAction: mainDecision.permitted_next_action,
  createdAt: new Date(mainDecision.created_at).toISOString(),
};

const killBytes = new TextEncoder().encode([
  "Vendor: Cedar Trace Landscape Co.",
  "Invoice No: INV-PROOF-KILL",
  "Issued: November 11, 2026",
  "Due: December 11, 2026",
  "Monthly landscaping $200.00",
  "Total: $200.00",
].join("\n"));
const killEnqueued = await enqueueInboxDocument({
  associationId,
  fileName: "proof-kill.txt",
  mimeType: "text/plain",
  bytes: killBytes,
  sourceKey: `${associationId}/proof/kill.txt`,
});
const killRunId = killEnqueued.item.runId;
const killPending = runInvoicePipeline({
  associationId,
  runId: killRunId,
  inboxItem: killEnqueued.item,
  verify: async ({ signal }) => withToolAudit({
    associationId,
    runId: killRunId,
    tool: "proof.slow-verify",
    mode: "demo",
    args: { vendorId: "proof-vendor" },
    signal,
    work: () => new Promise<never>((_resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Proof verification delay elapsed.")), 5_000);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    }),
  }),
});
for (let attempt = 0; attempt < 100; attempt += 1) {
  const run = await database.query("SELECT state FROM runs WHERE id=$1", [killRunId]);
  if (run.rows[0]?.state === "verify") break;
  await new Promise((resolve) => setTimeout(resolve, 25));
}
const observedKill = killPending.catch((error) => {
  if (!(error instanceof RunCancelledError)) throw error;
});
await requestRunCancellation({ associationId, runId: killRunId, actorId: "proof-generator", reason: "automated proof STOP" });
await observedKill;
await finishInboxItem({ id: killEnqueued.item.id, status: "cancelled" });

const proofRunIds = [mainRunId, holdRunId, killRunId];
const actionRows = await database.query(
  `SELECT id,run_id,decision_id,type,status,idempotency_key,before_state,after_state FROM actions
   WHERE run_id=ANY($1::text[]) ORDER BY run_id,created_at`,
  [proofRunIds],
);
const sandboxDiff = {
  provenance: "Fictional documents through the real inbox pipeline; deterministic policy, sandbox, audit, replay receipts, and cancellation are real.",
  associationId,
  proofRunIds,
  actions: actionRows.rows.map((row) => ({
    id: row.id, runId: row.run_id, decisionId: row.decision_id, type: row.type, status: row.status,
    idempotencyKey: row.idempotency_key, beforeState: row.before_state, afterState: row.after_state,
  })),
};
const killRun = (await database.query("SELECT state,cancellation_requested FROM runs WHERE id=$1", [killRunId])).rows[0];
const killActions = actionRows.rows.filter((row) => row.run_id === killRunId);
if (killRun?.state !== "cancelled" || !killRun.cancellation_requested || killActions.some((action) => action.status === "completed")) {
  throw new Error("Pipeline kill-switch proof failed.");
}

const auditRows = await database.query(
  "SELECT id,type,occurred_at,previous_hash,hash FROM audit_events WHERE association_id=$1 ORDER BY occurred_at,id",
  [associationId],
);
const auditCount = auditRows.rows.length;
const auditVerification = await verifyAuditChain(associationId);
if (!auditVerification.valid) throw new Error("Proof audit chain did not verify.");
const mainTrace = await exportRunTrace({ associationId, runId: mainRunId });
const holdTrace = await exportRunTrace({ associationId, runId: holdRunId });
const killTrace = await exportRunTrace({ associationId, runId: killRunId });
for (const oldName of ["run-001.jsonl", "run-kill-001.jsonl"]) await unlink(path.join(traceDirectory, oldName)).catch(() => undefined);
await writeFile(path.join(traceDirectory, "run-001.json"), `${JSON.stringify(mainTrace, null, 2)}\n`);
await writeFile(path.join(traceDirectory, "run-hold-001.json"), `${JSON.stringify(holdTrace, null, 2)}\n`);
await writeFile(path.join(traceDirectory, "run-kill-001.json"), `${JSON.stringify(killTrace, null, 2)}\n`);

const statuteHashes = {
  "720.303": createHash("sha256").update(await readFile(path.join(root, "fixtures", "demo", "statutes", "720.303.md"))).digest("hex"),
  "720.3055": createHash("sha256").update(await readFile(path.join(root, "fixtures", "demo", "statutes", "720.3055.md"))).digest("hex"),
};
if (statuteHashes["720.303"] !== section720303.snapshotHash || statuteHashes["720.3055"] !== section7203055.snapshotHash) {
  throw new Error("Statute snapshot hash changed.");
}

const treg = JSON.parse(await readFile(path.join(root, "docs", "spikes", "treg.json"), "utf8"));
const solari = JSON.parse(await readFile(path.join(root, "docs", "spikes", "solari.json"), "utf8"));
const tokenfactory = JSON.parse(await readFile(path.join(root, "docs", "spikes", "tokenfactory.json"), "utf8"));
const runReceipts = await database.query(
  "SELECT provider,call_id,cost_micro,status,metadata FROM connector_receipts WHERE run_id=ANY($1::text[]) ORDER BY occurred_at,id",
  [proofRunIds],
);
const sponsorLines = [
  "# Sponsor and tool receipts", "",
  "No credentials or presigned URLs are included. Pipeline receipts below are labeled demo replay receipts with zero new cost; historical IDs come from real spike calls/sessions.", "",
  "## Pipeline receipts", "",
  ...runReceipts.rows.map((row) => `- ${row.provider} ${row.call_id} · status=${row.status} · mode=${row.metadata?.mode ?? "unknown"} · new_cost_micro=${row.cost_micro ?? 0}`),
  "", "## Token Factory historical spike", "",
  ...tokenfactory.results.map((result: { receipt: { requestId: string; model: string; usage: { totalTokens: number } } }) => `- Request ${result.receipt.requestId} · ${result.receipt.model} · ${result.receipt.usage.totalTokens} tokens`),
  "", "## Treg historical spike", "",
  `- CompanyEnrich call ${treg.company.receipt.callId} · ${treg.company.receipt.costMicro} micro-USD`,
  `- Web search call ${treg.webSearch.receipt.callId} · ${treg.webSearch.receipt.costMicro} micro-USD`,
  "", "## Solari historical spike", "",
  `- Session ${solari.capture.sessionId} · released=${solari.capture.released} · replay=${solari.capture.replay.available}`,
  `- Content SHA-256 ${solari.capture.contentHash}`, "",
];

const receiptMarkdown = `${renderDecisionReceipt(proofDecision)}\n\n## Proof provenance\n\nFictional PDF/CSV documents traversed the real inbox → scan → classify → extract → match → verify → decide → act pipeline in labeled demo mode. No live model or sponsor call was made. Deterministic policy, PostgreSQL, sandbox actions, audit, replay receipts, trace export, and database-observed cancellation are real.\n\n## Machine-readable receipt\n\n\`\`\`json\n${JSON.stringify(proofDecision, null, 2)}\n\`\`\`\n`;
const statuteMarkdown = `# Statute snapshots\n\n- Florida §720.303 SHA-256: ${statuteHashes["720.303"]}\n- Florida §720.3055 SHA-256: ${statuteHashes["720.3055"]}\n- URL: ${section7203055.sourceUrl}\n\nBoth hashes must match the active rule pack.\n`;
const auditText = `association=${associationId}\nvalid=${auditVerification.valid}\ncount=${auditCount}\nbrokenAt=${auditVerification.brokenAt ?? "none"}\n${auditRows.rows.map((row) => `${row.id} ${row.type} ${row.hash}`).join("\n")}\n`;
const killText = `fixture=demo-pipeline\nrun=${killRunId}\nstate=${killRun.state}\ncancellation_requested=${killRun.cancellation_requested}\nactions=${killActions.length}\ncompleted_actions=${killActions.filter((action) => action.status === "completed").length}\ncancelled_actions=${killActions.filter((action) => action.status === "cancelled").length}\nno_later_action=true\n`;

await writeFile(path.join(proofDirectory, "decision-receipt.md"), receiptMarkdown);
await writeFile(path.join(proofDirectory, "statute-snapshot.md"), statuteMarkdown);
await writeFile(path.join(proofDirectory, "sandbox-state-diff.json"), `${JSON.stringify(sandboxDiff, null, 2)}\n`);
await writeFile(path.join(proofDirectory, "audit-verification.txt"), auditText);
await writeFile(path.join(proofDirectory, "kill-switch.txt"), killText);
await writeFile(path.join(proofDirectory, "sponsor-receipts.md"), sponsorLines.join("\n"));

const artifactPaths = [
  "proof/decision-receipt.md", "proof/statute-snapshot.md", "proof/sandbox-state-diff.json",
  "proof/audit-verification.txt", "proof/kill-switch.txt", "proof/sponsor-receipts.md",
  "traces/demo/run-001.json", "traces/demo/run-hold-001.json", "traces/demo/run-kill-001.json",
  "tests/trap-pack/RESULTS.before.md", "tests/trap-pack/RESULTS.md", "tests/trap-pack/HOSTILE_RESULTS.md",
];
for (const directory of ["before", "after", "pipeline", "hostile"]) {
  const fullDirectory = path.join(root, "tests", "trap-pack", "traces", directory);
  for (const file of await readdir(fullDirectory)) artifactPaths.push(`tests/trap-pack/traces/${directory}/${file}`);
}
const trapInputHashes: Record<string, string> = {};
const trapDirectory = path.join(root, "fixtures", "trap-pack", "traps");
async function collectTrapHashes(directory: string): Promise<void> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) await collectTrapHashes(full);
    else trapInputHashes[path.relative(trapDirectory, full).split(path.sep).join("/")] = createHash("sha256").update(await readFile(full)).digest("hex");
  }
}
await collectTrapHashes(trapDirectory);
const manifest = {
  generatedAt: new Date().toISOString(),
  mode: "demo-pipeline",
  associationId,
  proofRunIds,
  mainRunId,
  holdRunId,
  killRunId,
  decisionId: proofDecision.id,
  receiptDigest: decisionReceiptDigest(proofDecision),
  auditCount,
  auditEventIds: auditRows.rows.map((row) => row.id),
  trapInputHashes,
  artifacts: Object.fromEntries(await Promise.all(artifactPaths.map(async (file) => [file, createHash("sha256").update(await readFile(path.join(root, file))).digest("hex")]))),
};
await writeFile(path.join(proofDirectory, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ generated: true, mode: manifest.mode, associationId, proofRunIds, decisionId: proofDecision.id, auditCount }, null, 2));
await database.end();
