import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { enqueueInboxDocument } from "@/core/inbox/store";
import { runInboxCycle } from "../../worker/src/inbox";
import { exportRunTrace } from "@/core/trace/export";

const associationId = `pipeline-extraction-${randomUUID().slice(0, 8)}`;
const fixtureDirectory = path.join(process.cwd(), "fixtures", "demo");
process.env.DEMO_MODE = "1";

beforeAll(async () => {
  await migrateDatabase();
  await database.query(
    "INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Pipeline Extraction HOA',100,1000000)",
    [associationId],
  );
  for (const fileName of ["contract.pdf", "bids.pdf", "minutes.pdf", "budget.csv", "invoice-a.pdf"]) {
    const bytes = await readFile(path.join(fixtureDirectory, fileName));
    await enqueueInboxDocument({
      associationId,
      fileName,
      mimeType: fileName.endsWith(".pdf") ? "application/pdf" : "text/csv",
      bytes: new Uint8Array(bytes),
    });
  }
  await runInboxCycle({ signal: new AbortController().signal, limit: 10 });
});

afterAll(async () => {
  // Audit rows are append-only, so the isolated association is retained.
  await database.end();
});

describe("document-driven normalization", () => {
  it("builds association and invoice records from parsed fixture text", async () => {
    const counts = await database.query(
      `SELECT
         (SELECT count(*) FROM documents WHERE association_id=$1) AS documents,
         (SELECT count(*) FROM facts WHERE association_id=$1) AS facts,
         (SELECT count(*) FROM contracts WHERE association_id=$1) AS contracts,
         (SELECT count(*) FROM bids WHERE association_id=$1) AS bids,
         (SELECT count(*) FROM approvals WHERE association_id=$1) AS approvals,
         (SELECT count(*) FROM invoices WHERE association_id=$1) AS invoices`,
      [associationId],
    );
    expect(Object.fromEntries(Object.entries(counts.rows[0]).map(([key, value]) => [key, Number(value)]))).toMatchObject({
      documents: 5, contracts: 1, bids: 1, approvals: 1, invoices: 1,
    });
    expect(Number(counts.rows[0].facts)).toBeGreaterThanOrEqual(10);
    const invoice = await database.query(
      "SELECT invoice_number,total_cents FROM invoices WHERE association_id=$1",
      [associationId],
    );
    expect(invoice.rows[0]).toMatchObject({ invoice_number: "INV-1042", total_cents: "20000" });
    const invalidAnchors = await database.query(
      `SELECT count(*)::int AS count FROM facts f JOIN documents d ON d.id=f.document_id
       WHERE d.association_id=$1 AND EXISTS (
         SELECT 1 FROM jsonb_array_elements(f.anchors) anchor
         WHERE d.text NOT LIKE '%' || (anchor->>'quote') || '%'
       )`,
      [associationId],
    );
    expect(invalidAnchors.rows[0].count).toBe(0);
  });

  it("exports one trace with document hashes, facts, tool calls, decision, and action", async () => {
    const inbox = await database.query(
      "SELECT run_id FROM inbox_items WHERE association_id=$1 AND file_name='invoice-a.pdf'",
      [associationId],
    );
    const trace = await exportRunTrace({ associationId, runId: inbox.rows[0].run_id });
    expect(trace.documents).toHaveLength(1);
    expect(trace.documents[0].sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(trace.extractedFacts.length).toBeGreaterThan(0);
    expect(trace.auditEvents.some((event) => event.type === "tool.called")).toBe(true);
    expect(trace.auditEvents.some((event) => event.type === "tool.returned")).toBe(true);
    const toolNames = trace.auditEvents.filter((event) => event.type === "tool.called").map((event) => event.tool);
    expect(toolNames).toEqual(expect.arrayContaining(["demo.classify", "demo.extract", "rule-snapshot", "replay.treg", "replay.solari", "sandbox.action"]));
    const classifyCall = trace.auditEvents.find((event) => event.type === "tool.called" && event.tool === "demo.classify");
    expect(classifyCall).toBeDefined();
    expect(classifyCall!.metadata.args).not.toHaveProperty("text");
    expect(classifyCall?.metadata.args).not.toHaveProperty("prompt");
    expect(trace.decisions).toHaveLength(1);
    expect(trace.sandboxActions).toHaveLength(1);
  });

  it("changes extracted records when the source text changes", async () => {
    const bytes = new TextEncoder().encode([
      "Vendor: Pipeline Vendor",
      "Invoice No: INV-CHANGED",
      "Issued: November 3, 2026",
      "Due: December 3, 2026",
      "Monthly service $125.00",
      "Total: $125.00",
    ].join("\n"));
    await enqueueInboxDocument({ associationId, fileName: "changed.txt", mimeType: "text/plain", bytes });
    await runInboxCycle({ signal: new AbortController().signal, limit: 10 });
    const invoice = await database.query(
      "SELECT invoice_number,total_cents FROM invoices WHERE association_id=$1 AND invoice_number='INV-CHANGED'",
      [associationId],
    );
    expect(invoice.rows[0]).toMatchObject({ invoice_number: "INV-CHANGED", total_cents: "12500" });
  });

  it("sends missing required fields to review without inventing an invoice", async () => {
    const bytes = new TextEncoder().encode([
      "Vendor: Pipeline Vendor",
      "Invoice No: INV-MISSING-DUE",
      "Issued: November 4, 2026",
      "Monthly service $140.00",
      "Total: $140.00",
    ].join("\n"));
    const enqueued = await enqueueInboxDocument({ associationId, fileName: "missing-due.txt", mimeType: "text/plain", bytes });
    await runInboxCycle({ signal: new AbortController().signal, limit: 10 });
    const run = await database.query("SELECT state FROM runs WHERE id=$1", [enqueued.item.runId]);
    expect(run.rows[0]?.state).toBe("review");
    const invoice = await database.query(
      `SELECT i.id FROM invoices i JOIN documents d ON d.id=i.source_document_id
       WHERE d.association_id=$1 AND d.file_name='missing-due.txt'`,
      [associationId],
    );
    expect(invoice.rows).toEqual([]);
  });
});
