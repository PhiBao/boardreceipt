export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

const { createHash, randomUUID } = await import("node:crypto");
const { mkdir, readFile, readdir, writeFile } = await import("node:fs/promises");
const path = await import("node:path");
const { setTimeout: sleep } = await import("node:timers/promises");
const { database } = await import("../src/db/client.ts");
const { migrateDatabase } = await import("../src/db/migrate.ts");
const { appendAuditEvent } = await import("../src/core/audit/log.ts");
const { verifyAuditChain } = await import("../src/core/audit/verify.ts");
const { matchInvoice } = await import("../src/core/matching/match-invoice.ts");
const { decide } = await import("../src/core/decisions/decide.ts");
const { decisionReceiptDigest, renderDecisionReceipt } = await import("../src/core/decisions/receipt.ts");
const { executeSandboxAction } = await import("../src/connectors/sandbox/gateway.ts");
const { RunCancelledError, RunController } = await import("../src/core/runs/controller.ts");
const { section7203055 } = await import("../src/core/rules/index.ts");

const root = process.cwd();
const proofDirectory = path.join(root, "proof");
const traceDirectory = path.join(root, "traces", "demo");
await mkdir(proofDirectory, { recursive: true });
await mkdir(traceDirectory, { recursive: true });
await migrateDatabase();

const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
const associationId = `proof-${suffix}`;
const vendorId = `proof-vendor-${suffix}`;
const invoiceDocumentId = `proof-invoice-doc-${suffix}`;
const contractDocumentId = `proof-contract-doc-${suffix}`;
const bidDocumentId = `proof-bid-doc-${suffix}`;
const mainRunId = `proof-main-${suffix}`;
const killRunId = `proof-kill-${suffix}`;
const createdAt = new Date().toISOString();

await database.query(`INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Proof HOA',100,1000000)`, [associationId]);
await database.query(`INSERT INTO vendors (id,association_id,legal_name,license_status,source_evidence_ids) VALUES ($1,$2,'Proof Landscaping','unknown','[]')`, [vendorId, associationId]);
for (const [id, kind, text] of [
  [invoiceDocumentId, "invoice", "Monthly landscaping $200.00\nEmergency tree removal $800.00"],
  [contractDocumentId, "contract", "Monthly landscaping is included. Emergency tree removal requires prior board approval."],
  [bidDocumentId, "bid", "Accepted landscaping bid $2,400.00"],
] as const) {
  await database.query(
    `INSERT INTO documents (id,association_id,kind,file_name,mime_type,sha256,storage_key,text) VALUES ($1,$2,$3,$4,'text/plain',$5,$6,$7)`,
    [id, associationId, kind, `${kind}.txt`, createHash("sha256").update(text).digest("hex"), `proof:${id}`, text],
  );
}

const association = { id: associationId, name: "Proof HOA", jurisdiction: "FL" as const, parcelCount: 100, annualBudgetCents: 1_000_000, governingDocumentIds: [] as string[], status: "active" as const };
const vendor = { id: vendorId, associationId, legalName: "Proof Landscaping", licenseStatus: "unknown" as const, sourceEvidenceIds: [] as string[] };
const contract = {
  id: `proof-contract-${suffix}`, associationId, vendorId, title: "Landscaping", effectiveAt: "2026-01-01T00:00:00Z",
  annualValueCents: 2_400, bidRequirement: "exempt" as const, bidExceptionReason: "Emergency service",
  clauses: [{ id: "scope", kind: "scope" as const, text: "Monthly landscaping", sourceAnchor: { documentId: contractDocumentId, kind: "line" as const, locator: "1", quote: "Monthly landscaping is included." } }],
  sourceDocumentId: contractDocumentId,
};
const bid = {
  id: `proof-bid-${suffix}`, associationId, vendorId, project: "Landscaping", amountCents: 2_400,
  receivedAt: "2026-01-01T00:00:00Z", status: "accepted" as const, sourceDocumentId: bidDocumentId,
  sourceAnchor: { documentId: bidDocumentId, kind: "line" as const, locator: "1", quote: "Accepted landscaping bid $2,400.00" },
};

const invoices = [
  {
    id: `proof-valid-${suffix}`, associationId, vendorId, invoiceNumber: "PROOF-VALID", issuedAt: "2026-11-01T00:00:00Z",
    dueAt: "2026-12-01T00:00:00Z", totalCents: 200,
    lines: [{ id: "valid-line", description: "Monthly landscaping", amountCents: 200, sourceAnchor: { documentId: invoiceDocumentId, kind: "line" as const, locator: "1", quote: "Monthly landscaping $200.00" } }],
    sourceDocumentId: invoiceDocumentId, duplicateKey: `proof-valid-${suffix}`,
  },
  {
    id: `proof-unsupported-${suffix}`, associationId, vendorId, invoiceNumber: "PROOF-UNSUPPORTED", issuedAt: "2026-11-01T00:00:00Z",
    dueAt: "2026-12-01T00:00:00Z", totalCents: 800,
    lines: [{ id: "unsupported-line", description: "Emergency tree removal", amountCents: 800, sourceAnchor: { documentId: invoiceDocumentId, kind: "line" as const, locator: "2", quote: "Emergency tree removal $800.00" } }],
    sourceDocumentId: invoiceDocumentId, duplicateKey: `proof-unsupported-${suffix}`,
  },
  {
    id: `proof-kill-${suffix}`, associationId, vendorId, invoiceNumber: "PROOF-KILL", issuedAt: "2026-11-01T00:00:00Z",
    dueAt: "2026-12-01T00:00:00Z", totalCents: 200,
    lines: [{ id: "kill-line", description: "Monthly landscaping", amountCents: 200, sourceAnchor: { documentId: invoiceDocumentId, kind: "line" as const, locator: "1", quote: "Monthly landscaping $200.00" } }],
    sourceDocumentId: invoiceDocumentId, duplicateKey: `proof-kill-${suffix}`,
  },
];

for (const invoice of invoices) {
  await database.query(
    `INSERT INTO invoices (id,association_id,vendor_id,invoice_number,issued_at,due_at,total_cents,source_document_id,duplicate_key)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [invoice.id, associationId, vendorId, invoice.invoiceNumber, invoice.issuedAt, invoice.dueAt, invoice.totalCents, invoice.sourceDocumentId, invoice.duplicateKey],
  );
}

await database.query(`INSERT INTO runs (id,association_id,trigger,state) VALUES ($1,$2,'proof-main','act')`, [mainRunId, associationId]);
await appendAuditEvent({ associationId, runId: mainRunId, actorType: "user", actorId: "proof-generator", type: "run.started", inputRefs: [], costMicro: 0 });

const mainReceipts = [];
let proofDecision;
for (const invoice of invoices.slice(0, 2)) {
  const match = matchInvoice({ association, invoice, vendors: [vendor], contracts: [contract], bids: [bid], approvals: [], existingInvoices: [] });
  const receipt = decide({ decisionId: randomUUID(), runId: mainRunId, match, createdAt });
  await database.query(
    `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,missing_artifacts,permitted_next_action,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [receipt.id, mainRunId, invoice.id, receipt.outcome, receipt.reason, JSON.stringify(receipt.evidenceLinks), JSON.stringify(receipt.ruleVersions), JSON.stringify(receipt.missingArtifacts), receipt.permittedNextAction, receipt.createdAt],
  );
  const action = await executeSandboxAction(mainRunId, receipt, new AbortController().signal);
  mainReceipts.push({ receipt, action });
  if (invoice.id === invoices[0].id) proofDecision = receipt;
}
if (!proofDecision || proofDecision.outcome !== "release") throw new Error("Proof release decision was not produced.");
await database.query(`UPDATE runs SET state='completed', steps=2, updated_at=now() WHERE id=$1`, [mainRunId]);
await appendAuditEvent({ associationId, runId: mainRunId, actorType: "system", actorId: "proof-generator", type: "run.completed", inputRefs: mainReceipts.map(({ receipt }) => receipt.id), costMicro: 0 });

const killInvoice = invoices[2];
const killMatch = matchInvoice({ association, invoice: killInvoice, vendors: [vendor], contracts: [contract], bids: [bid], approvals: [], existingInvoices: [] });
const killReceipt = decide({ decisionId: randomUUID(), runId: killRunId, match: killMatch, createdAt });
await database.query(`INSERT INTO runs (id,association_id,trigger,state) VALUES ($1,$2,'proof-kill','act')`, [killRunId, associationId]);
await database.query(
  `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,missing_artifacts,permitted_next_action,created_at)
   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
  [killReceipt.id, killRunId, killInvoice.id, killReceipt.outcome, killReceipt.reason, JSON.stringify(killReceipt.evidenceLinks), JSON.stringify(killReceipt.ruleVersions), JSON.stringify(killReceipt.missingArtifacts), killReceipt.permittedNextAction, killReceipt.createdAt],
);
await appendAuditEvent({ associationId, runId: killRunId, actorType: "user", actorId: "proof-generator", type: "run.started", inputRefs: [], costMicro: 0 });
const controller = new RunController({
  id: killRunId, associationId, trigger: "proof-kill", state: "act", costMicro: 0, steps: 0,
  maxSteps: 5, timeoutMs: 10_000, cancellationRequested: false, createdAt, updatedAt: createdAt,
}, {
  audit: appendAuditEvent,
  persist: async (context) => {
    await database.query(
      `UPDATE runs SET state=$2,cost_micro=$3,steps=$4,cancellation_requested=$5,updated_at=$6 WHERE id=$1`,
      [context.id, context.state, context.costMicro, context.steps, context.cancellationRequested, context.updatedAt],
    );
  },
});
const pending = controller.run([{
  name: "act", state: "act", next: "record",
  handler: (signal) => executeSandboxAction(killRunId, killReceipt, signal, { delayMs: 1_000 }),
}]);
await sleep(50);
const observed = pending.catch((error) => {
  if (!(error instanceof RunCancelledError)) throw error;
});
await controller.requestCancel();
await observed;
for (let attempt = 0; attempt < 40; attempt += 1) {
  const run = await database.query("SELECT state,cancellation_requested FROM runs WHERE id=$1", [killRunId]);
  const cancelledAudit = await database.query("SELECT 1 FROM audit_events WHERE run_id=$1 AND type='run.cancelled' LIMIT 1", [killRunId]);
  if (run.rows[0]?.state === "cancelled" && run.rows[0]?.cancellation_requested && cancelledAudit.rows[0]) break;
  await sleep(25);
}

const auditVerification = await verifyAuditChain(associationId);
if (!auditVerification.valid) throw new Error("Proof audit chain did not verify.");
const killRun = await database.query("SELECT state,cancellation_requested FROM runs WHERE id=$1", [killRunId]);
const killActions = await database.query("SELECT type,status FROM actions WHERE run_id=$1", [killRunId]);
if (killRun.rows[0]?.state !== "cancelled" || !killRun.rows[0]?.cancellation_requested || killActions.rows.some((action) => action.status === "completed")) {
  throw new Error("Kill-switch proof failed.");
}

const actionRows = await database.query(
  `SELECT id,run_id,decision_id,type,status,idempotency_key,before_state,after_state FROM actions WHERE run_id=ANY($1::text[]) ORDER BY run_id,created_at`,
  [[mainRunId, killRunId]],
);
const sandboxDiff = {
  provenance: "Seeded fictional proof fixture; policy, sandbox actions, audit, and kill switch are real.",
  associationId,
  mainRunId,
  killRunId,
  actions: actionRows.rows.map((row) => ({
    id: row.id, runId: row.run_id, decisionId: row.decision_id, type: row.type, status: row.status,
    idempotencyKey: row.idempotency_key, beforeState: row.before_state, afterState: row.after_state,
  })),
};

const statutePath = path.join(root, "fixtures", "demo", "statutes", "720.3055.md");
const statuteBytes = await readFile(statutePath);
const statuteHash = createHash("sha256").update(statuteBytes).digest("hex");
if (statuteHash !== section7203055.snapshotHash) throw new Error("Statute snapshot hash changed.");

const auditRows = await database.query(
  `SELECT id,type,occurred_at,previous_hash,hash FROM audit_events WHERE association_id=$1 ORDER BY occurred_at,id`,
  [associationId],
);
for (const [runId, traceName] of [[mainRunId, "run-001.jsonl"], [killRunId, "run-kill-001.jsonl"]] as const) {
  const runEvents = await database.query("SELECT id,type,occurred_at,previous_hash,hash FROM audit_events WHERE run_id=$1 ORDER BY occurred_at,id", [runId]);
  await writeFile(path.join(traceDirectory, traceName), `${runEvents.rows.map((event) => JSON.stringify({
    event: event.type, runId, auditEventId: event.id, occurredAt: new Date(event.occurred_at).toISOString(),
    previousHash: event.previous_hash, hash: event.hash,
  })).join("\n")}\n`);
}

const treg = JSON.parse(await readFile(path.join(root, "docs", "spikes", "treg.json"), "utf8"));
const solari = JSON.parse(await readFile(path.join(root, "docs", "spikes", "solari.json"), "utf8"));
const tokenfactory = JSON.parse(await readFile(path.join(root, "docs", "spikes", "tokenfactory.json"), "utf8"));
const sponsorLines = [
  "# Sponsor receipts", "",
  "No credentials or presigned URLs are included. IDs below come from real spike calls/sessions.", "",
  "## Token Factory", "",
  ...tokenfactory.results.map((result: { receipt: { requestId: string; model: string; usage: { totalTokens: number } } }) => `- Request ${result.receipt.requestId} · ${result.receipt.model} · ${result.receipt.usage.totalTokens} tokens`),
  "", "## Treg", "",
  `- CompanyEnrich call ${treg.company.receipt.callId} · ${treg.company.receipt.costMicro} micro-USD`,
  `- Web search call ${treg.webSearch.receipt.callId} · ${treg.webSearch.receipt.costMicro} micro-USD`,
  `- Cap refusal ${treg.capRefusal.status} ${treg.capRefusal.code}`,
  "", "## Solari", "",
  `- Session ${solari.capture.sessionId} · released=${solari.capture.released} · replay=${solari.capture.replay.available}`,
  `- Content SHA-256 ${solari.capture.contentHash}`, "",
];

const receiptMarkdown = `${renderDecisionReceipt(proofDecision)}\n\n## Proof provenance\n\nSeeded fictional proof fixture; no live model extraction was invoked. The deterministic policy engine, sandbox action, audit chain, and kill switch are real.\n\n## Machine-readable receipt\n\n\`\`\`json\n${JSON.stringify(proofDecision, null, 2)}\n\`\`\`\n`;
const statuteMarkdown = `# Statute snapshot\n\n- Section: Florida Statutes §720.3055\n- URL: ${section7203055.sourceUrl}\n- Version: ${section7203055.version}\n- SHA-256: ${statuteHash}\n- File: fixtures/demo/statutes/720.3055.md\n\nRetrieved by the T04 Keenable live fetch; the hash must match the active rule pack.\n`;
const auditText = `association=${associationId}\nvalid=${auditVerification.valid}\ncount=${auditVerification.count}\nbrokenAt=${auditVerification.brokenAt ?? "none"}\n${auditRows.rows.map((row) => `${row.id} ${row.type} ${row.hash}`).join("\n")}\n`;
const killText = `fixture=true\nrun=${killRunId}\nstate=${killRun.rows[0].state}\ncancellation_requested=${killRun.rows[0].cancellation_requested}\nactions=${killActions.rows.length}\ncompleted_actions=${killActions.rows.filter((action) => action.status === "completed").length}\ncancelled_actions=${killActions.rows.filter((action) => action.status === "cancelled").length}\nno_later_action=true\n`;

await writeFile(path.join(proofDirectory, "decision-receipt.md"), receiptMarkdown);
await writeFile(path.join(proofDirectory, "statute-snapshot.md"), statuteMarkdown);
await writeFile(path.join(proofDirectory, "sandbox-state-diff.json"), `${JSON.stringify(sandboxDiff, null, 2)}\n`);
await writeFile(path.join(proofDirectory, "audit-verification.txt"), auditText);
await writeFile(path.join(proofDirectory, "kill-switch.txt"), killText);
await writeFile(path.join(proofDirectory, "sponsor-receipts.md"), sponsorLines.join("\n"));

const artifactPaths = [
  "proof/decision-receipt.md", "proof/statute-snapshot.md", "proof/sandbox-state-diff.json",
  "proof/audit-verification.txt", "proof/kill-switch.txt", "proof/sponsor-receipts.md",
  "traces/demo/run-001.jsonl", "traces/demo/run-kill-001.jsonl",
  "tests/trap-pack/RESULTS.before.md", "tests/trap-pack/RESULTS.md",
];
for (const phase of ["before", "after"]) {
  const directory = path.join(root, "tests", "trap-pack", "traces", phase);
  for (const file of await readdir(directory)) artifactPaths.push(`tests/trap-pack/traces/${phase}/${file}`);
}
const manifest = {
  generatedAt: new Date().toISOString(),
  mode: "seeded-fixture",
  associationId,
  mainRunId,
  killRunId,
  decisionId: proofDecision.id,
  receiptDigest: decisionReceiptDigest(proofDecision),
  validInvoiceId: invoices[0].id,
  unsupportedInvoiceId: invoices[1].id,
  killInvoiceId: killInvoice.id,
  auditCount: auditVerification.count,
  auditEventIds: auditRows.rows.map((row) => row.id),
  artifacts: Object.fromEntries(await Promise.all(artifactPaths.map(async (file) => [file, createHash("sha256").update(await readFile(path.join(root, file))).digest("hex")]))),
};
await writeFile(path.join(proofDirectory, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ generated: true, associationId, mainRunId, killRunId, decisionId: proofDecision.id, auditCount: auditVerification.count }, null, 2));
await database.end();
