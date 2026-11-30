import { readFile } from "node:fs/promises";
import path from "node:path";
import { database } from "@/db/client";
import { enqueueInboxDocument } from "@/core/inbox/store";
import { withInboxCycleLock } from "@/core/inbox/lock";

const demoFiles = ["contract.pdf", "bids.pdf", "minutes.pdf", "budget.csv", "invoice-a.pdf", "invoice-b.pdf", "invoice-c.pdf"] as const;

async function resetDemoInbox(associationId: string): Promise<void> {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM inbox_items WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM actions WHERE run_id IN (SELECT id FROM runs WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM decisions WHERE run_id IN (SELECT id FROM runs WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM runs WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM invoice_lines WHERE invoice_id IN (SELECT id FROM invoices WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM invoices WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM contract_clauses WHERE contract_id IN (SELECT id FROM contracts WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM contracts WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM bids WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM approvals WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM evidence_links WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM connector_receipts WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM review_tasks WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM vendors WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM facts WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM documents WHERE association_id=$1", [associationId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function enqueueDemoInboxUnlocked(associationId: string): Promise<string[]> {
  const association = await database.query("SELECT id FROM associations WHERE id=$1", [associationId]);
  if (!association.rows[0]) throw new Error("Demo association is missing. Run pnpm demo:seed first.");
  await resetDemoInbox(associationId);
  const directory = path.join(process.cwd(), "fixtures", "demo");
  const runIds: string[] = [];
  for (const fileName of demoFiles) {
    const bytes = await readFile(path.join(directory, fileName));
    const enqueued = await enqueueInboxDocument({
      associationId,
      fileName,
      mimeType: fileName.endsWith(".pdf") ? "application/pdf" : "text/csv",
      bytes: new Uint8Array(bytes),
      sourceKey: `${associationId}/inbox/demo/${fileName}`,
    });
    runIds.push(enqueued.item.runId);
  }
  return runIds;
}

async function withDemoLock<T>(associationId: string, operation: () => Promise<T>): Promise<T> {
  const lockKey = `boardreceipt-demo:${associationId}`;
  for (;;) {
    const client = await database.connect();
    let acquired = false;
    try {
      const result = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS acquired", [lockKey]);
      acquired = result.rows[0]?.acquired === true;
      if (acquired) return await operation();
    } finally {
      if (acquired) await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]).catch(() => undefined);
      client.release();
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

export async function enqueueDemoInbox(associationId = "cedar-trace-hoa"): Promise<string[]> {
  return withDemoLock(associationId, () => withInboxCycleLock(() => enqueueDemoInboxUnlocked(associationId)));
}
