export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

const { readFile } = await import("node:fs/promises");
const path = await import("node:path");
const { database } = await import("../src/db/client.ts");
const { migrateDatabase } = await import("../src/db/migrate.ts");
const { putStorageObject } = await import("../src/storage/index.ts");
const { withInboxCycleLock } = await import("../src/core/inbox/lock.ts");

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

const fileNames = ["contract.pdf", "bids.pdf", "minutes.pdf", "budget.csv", "invoice-a.pdf", "invoice-b.pdf", "invoice-c.pdf"];
await withInboxCycleLock(async () => {
  await database.query("DELETE FROM inbox_items WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM actions WHERE run_id IN (SELECT id FROM runs WHERE association_id=$1)", [associationId]);
  await database.query("DELETE FROM decisions WHERE run_id IN (SELECT id FROM runs WHERE association_id=$1)", [associationId]);
  await database.query("DELETE FROM runs WHERE association_id=$1", [associationId]);

  await database.query("DELETE FROM invoice_lines WHERE invoice_id IN (SELECT id FROM invoices WHERE association_id=$1)", [associationId]);
  await database.query("DELETE FROM invoices WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM contract_clauses WHERE contract_id IN (SELECT id FROM contracts WHERE association_id=$1)", [associationId]);
  await database.query("DELETE FROM contracts WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM bids WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM approvals WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM evidence_links WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM connector_receipts WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM review_tasks WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM vendors WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM facts WHERE association_id=$1", [associationId]);
  await database.query("DELETE FROM documents WHERE association_id=$1", [associationId]);

  for (const fileName of fileNames) {
    const bytes = await readFile(path.join(directory, fileName));
    await putStorageObject(`${associationId}/inbox/demo/${fileName}`, bytes);
  }
});

console.log(JSON.stringify({ seeded: true, associationId, inboxFiles: fileNames.length }));
await database.end();
