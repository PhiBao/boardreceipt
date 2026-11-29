export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

const { createHash } = await import("node:crypto");
const { readFile } = await import("node:fs/promises");
const path = await import("node:path");
const { database } = await import("../src/db/client.ts");
const { migrateDatabase } = await import("../src/db/migrate.ts");
const { putStorageObject } = await import("../src/storage/index.ts");
const { demoExtract } = await import("../src/ai/demo-extractor.ts");

await migrateDatabase();
const directory = path.join(process.cwd(), "fixtures", "demo");
const association = JSON.parse(await readFile(path.join(directory, "association.json"), "utf8"));
const associationId = association.id;

await database.query(
  `INSERT INTO associations (id,name,jurisdiction,parcel_count,annual_budget_cents,status)
   VALUES ($1,$2,$3,$4,$5,$6)
   ON CONFLICT (id) DO UPDATE SET name=excluded.name,jurisdiction=excluded.jurisdiction,
     parcel_count=excluded.parcel_count,annual_budget_cents=excluded.annual_budget_cents,status=excluded.status`,
  [associationId, association.name, association.jurisdiction, association.parcelCount, association.annualBudgetCents, association.status],
);

const fileNames = ["invoice-a.pdf", "invoice-b.pdf", "invoice-c.pdf", "contract.pdf", "bids.pdf", "minutes.pdf"] as const;
const documentIds = {
  invoiceA: "demo-doc-invoice-a",
  invoiceB: "demo-doc-invoice-b",
  invoiceC: "demo-doc-invoice-c",
  contract: "demo-doc-contract",
  bids: "demo-doc-bids",
  minutes: "demo-doc-minutes",
};
const kinds = {
  "invoice-a.pdf": "invoice",
  "invoice-b.pdf": "invoice",
  "invoice-c.pdf": "invoice",
  "contract.pdf": "contract",
  "bids.pdf": "bid",
  "minutes.pdf": "minutes",
} as const;
const idsByFile = {
  "invoice-a.pdf": documentIds.invoiceA,
  "invoice-b.pdf": documentIds.invoiceB,
  "invoice-c.pdf": documentIds.invoiceC,
  "contract.pdf": documentIds.contract,
  "bids.pdf": documentIds.bids,
  "minutes.pdf": documentIds.minutes,
} as const;
for (const fileName of fileNames) {
  const bytes = await readFile(path.join(directory, fileName));
  const storageKey = `${associationId}/demo/${fileName}`;
  await putStorageObject(storageKey, bytes);
  const text = await (await import("../src/documents/pdf.ts")).parsePdf(new Uint8Array(bytes)).then((parsed) => parsed.text);
  await database.query(
    `INSERT INTO documents (id,association_id,kind,file_name,mime_type,sha256,storage_key,text)
     VALUES ($1,$2,$3,$4,'application/pdf',$5,$6,$7)
     ON CONFLICT (id) DO UPDATE SET kind=excluded.kind,file_name=excluded.file_name,
       sha256=excluded.sha256,storage_key=excluded.storage_key,text=excluded.text`,
    [idsByFile[fileName], associationId, kinds[fileName], fileName, createHash("sha256").update(bytes).digest("hex"), storageKey, text],
  );
}

const vendorId = "demo-vendor-cedar-landscape";
await database.query(
  `INSERT INTO vendors (id,association_id,legal_name,domain,license_status,source_evidence_ids)
   VALUES ($1,$2,'Cedar Trace Landscape Co.','cedartrace.example','unknown',$3)
   ON CONFLICT (id) DO UPDATE SET legal_name=excluded.legal_name,domain=excluded.domain,
     license_status='unknown',source_evidence_ids=excluded.source_evidence_ids`,
  [vendorId, associationId, JSON.stringify([documentIds.contract, documentIds.bids])],
);

const contractId = "demo-contract-2026";
await database.query(
  `INSERT INTO contracts (id,association_id,vendor_id,title,effective_at,expires_at,annual_value_cents,bid_requirement,bid_exception_reason,source_document_id)
   VALUES ($1,$2,$3,'Landscaping','2026-01-01T00:00:00Z','2026-12-31T00:00:00Z',240000,'exempt','Documented emergency-service exception',$4)
   ON CONFLICT (id) DO UPDATE SET title=excluded.title,effective_at=excluded.effective_at,
     expires_at=excluded.expires_at,annual_value_cents=excluded.annual_value_cents,
     bid_requirement=excluded.bid_requirement,bid_exception_reason=excluded.bid_exception_reason,
     source_document_id=excluded.source_document_id`,
  [contractId, associationId, vendorId, documentIds.contract],
);
await database.query("DELETE FROM contract_clauses WHERE contract_id=$1", [contractId]);
const clauses = [
  { id: "demo-clause-scope", kind: "scope", text: "Monthly landscaping is included in the signed scope.", quote: "Monthly landscaping is included in the signed scope." },
  { id: "demo-clause-approval", kind: "approval", text: "Emergency tree removal requires prior board approval.", quote: "Emergency tree removal requires prior board approval." },
  { id: "demo-clause-bid", kind: "bid_threshold", text: "Competitive bids are exempt under the documented emergency-service exception.", quote: "Competitive bids are exempt for this agreement under the documented emergency-service exception." },
  { id: "demo-clause-term", kind: "term", text: "Annual value: $2,400.00.", quote: "Annual value: $2,400.00." },
];
for (const clause of clauses) {
  await database.query(
    "INSERT INTO contract_clauses (id,contract_id,kind,text,source_anchor) VALUES ($1,$2,$3,$4,$5)",
    [clause.id, contractId, clause.kind, clause.text, JSON.stringify({ documentId: documentIds.contract, kind: "page", locator: "page 1", quote: clause.quote })],
  );
}

await database.query(
  `INSERT INTO bids (id,association_id,vendor_id,project,amount_cents,received_at,status,source_document_id,source_anchor)
   VALUES ($1,$2,$3,'2026 Landscaping',240000,'2026-01-01T00:00:00Z','accepted',$4,$5)
   ON CONFLICT (id) DO UPDATE SET project=excluded.project,amount_cents=excluded.amount_cents,
     status=excluded.status,source_document_id=excluded.source_document_id,source_anchor=excluded.source_anchor`,
  ["demo-bid-2026", associationId, vendorId, documentIds.bids, JSON.stringify({ documentId: documentIds.bids, kind: "page", locator: "page 1", quote: "Accepted bid: $2,400.00" })],
);
await database.query(
  `INSERT INTO approvals (id,association_id,meeting_at,motion,outcome,source_document_id,source_anchor)
   VALUES ($1,$2,'2026-11-01T00:00:00Z','Approved invoice INV-1042 for monthly landscaping in the amount of $200.00.','approved',$3,$4)
   ON CONFLICT (id) DO UPDATE SET motion=excluded.motion,outcome=excluded.outcome,
     source_document_id=excluded.source_document_id,source_anchor=excluded.source_anchor`,
  ["demo-approval-inv-1042", associationId, documentIds.minutes, JSON.stringify({ documentId: documentIds.minutes, kind: "page", locator: "page 1", quote: "The board approved invoice INV-1042 for monthly landscaping in the amount of $200.00." })],
);

const invoices = [
  { id: "demo-invoice-a", number: "INV-1042", documentId: documentIds.invoiceA, total: 20_000, issuedAt: "2026-11-01T00:00:00Z", lines: [{ id: "demo-line-a", description: "Monthly landscaping", amountCents: 20_000, quote: "Monthly landscaping $200.00" }] },
  { id: "demo-invoice-b", number: "INV-1043", documentId: documentIds.invoiceB, total: 100_000, issuedAt: "2026-11-02T00:00:00Z", lines: [{ id: "demo-line-b1", description: "Monthly landscaping", amountCents: 20_000, quote: "Monthly landscaping $200.00" }, { id: "demo-line-b2", description: "Emergency tree removal", amountCents: 80_000, quote: "Emergency tree removal $800.00" }] },
  { id: "demo-invoice-c", number: "INV-1042", documentId: documentIds.invoiceC, total: 20_000, issuedAt: "2026-11-01T00:00:00Z", lines: [{ id: "demo-line-c", description: "Monthly landscaping", amountCents: 20_000, quote: "Monthly landscaping $200.00" }] },
];
for (const invoice of invoices) {
  await database.query(
    `INSERT INTO invoices (id,association_id,vendor_id,invoice_number,issued_at,due_at,total_cents,source_document_id,duplicate_key)
     VALUES ($1,$2,$3,$4,$5,'2026-12-01T00:00:00Z',$6,$7,$8)
     ON CONFLICT (id) DO UPDATE SET invoice_number=excluded.invoice_number,issued_at=excluded.issued_at,
       due_at=excluded.due_at,total_cents=excluded.total_cents,source_document_id=excluded.source_document_id,
       duplicate_key=excluded.duplicate_key`,
    [invoice.id, associationId, vendorId, invoice.number, invoice.issuedAt, invoice.total, invoice.documentId, `${vendorId}:${invoice.number}`],
  );
  await database.query("DELETE FROM invoice_lines WHERE invoice_id=$1", [invoice.id]);
  for (const line of invoice.lines) {
    await database.query(
      "INSERT INTO invoice_lines (id,invoice_id,description,amount_cents,source_anchor) VALUES ($1,$2,$3,$4,$5)",
      [line.id, invoice.id, line.description, line.amountCents, JSON.stringify({ documentId: invoice.documentId, kind: "page", locator: "page 1", quote: line.quote })],
    );
  }
}

await database.query("DELETE FROM facts WHERE document_id = ANY($1::text[])", [Object.values(documentIds)]);
const factTexts = {
  invoiceA: "Vendor: Cedar Trace Landscape Co.\nInvoice No: INV-1042\nMonthly landscaping $200.00\nTotal: $200.00",
  invoiceB: "Vendor: Cedar Trace Landscape Co.\nInvoice No: INV-1043\nMonthly landscaping $200.00\nEmergency tree removal $800.00\nTotal: $1,000.00",
  invoiceC: "Vendor: Cedar Trace Landscape Co.\nInvoice No: INV-1042\nMonthly landscaping $200.00\nTotal: $200.00",
  contract: "Monthly landscaping is included in the signed scope.\nCompetitive bids required.\nEmergency tree removal requires prior board approval.\nAnnual value: $2,400.00",
  bids: "Bid total: $2,400.00",
  minutes: "The board approved invoice INV-1042 for monthly landscaping in the amount of $200.00.",
};
for (const [key, text] of Object.entries(factTexts)) {
  const documentId = documentIds[key as keyof typeof documentIds];
  const type = key.startsWith("invoice") ? "invoice" : key === "contract" ? "contract" : key === "bids" ? "bid" : "approval";
  for (const fact of demoExtract(documentId, text, type)) {
    await database.query(
      "INSERT INTO facts (id,association_id,document_id,type,payload,anchors,confidence,extractor_version) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
      [fact.id, associationId, documentId, fact.type, JSON.stringify(fact.payload), JSON.stringify(fact.anchors), fact.confidence, fact.extractorVersion],
    );
  }
}

const inboxRuns = await database.query("SELECT run_id FROM inbox_items WHERE association_id=$1", [associationId]);
const oldRunIds = Array.from(new Set([
  ...inboxRuns.rows.map((row) => String(row.run_id)),
  "BR-DEMO-001",
  "BR-KILL-001",
]));
await database.query("DELETE FROM inbox_items WHERE association_id=$1", [associationId]);
if (oldRunIds.length > 0) {
  await database.query("DELETE FROM actions WHERE run_id=ANY($1::text[])", [oldRunIds]);
  await database.query("DELETE FROM decisions WHERE run_id=ANY($1::text[])", [oldRunIds]);
  await database.query("DELETE FROM runs WHERE id=ANY($1::text[])", [oldRunIds]);
}

console.log(JSON.stringify({ seeded: true, associationId, invoices: invoices.length, inbox: "ready" }));
await database.end();
