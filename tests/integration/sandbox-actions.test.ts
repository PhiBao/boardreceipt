import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import type { DecisionReceipt } from "@/core/contracts";
import { RunCancelledError } from "@/core/runs/controller";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { getInvoiceState } from "@/connectors/sandbox/ledger";
import { listOutbox } from "@/connectors/sandbox/outbox";

const associationId = `sandbox-test-${Date.now()}`;
const runId = randomUUID();
const invoiceId = randomUUID();

function decision(outcome: DecisionReceipt["outcome"], next: DecisionReceipt["permittedNextAction"]): DecisionReceipt {
  return {
    id: randomUUID(),
    runId,
    invoiceId,
    outcome,
    reason: "Test decision.",
    evidenceLinks: [{
      id: randomUUID(),
      source: { documentId: "doc", kind: "line", locator: "1", quote: "Test" },
      relation: "supports",
    }],
    ruleVersions: ["test:v1"],
    missingArtifacts: [],
    permittedNextAction: next,
    createdAt: new Date().toISOString(),
  };
}

beforeAll(async () => {
  await database.query(
    `INSERT INTO associations (id, name, parcel_count, annual_budget_cents) VALUES ($1,'Sandbox Test',10,100000)`,
    [associationId],
  );
  await database.query(`INSERT INTO runs (id, association_id, trigger) VALUES ($1,$2,'test')`, [runId, associationId]);
  await database.query(
    `INSERT INTO vendors (id, association_id, legal_name) VALUES ($1,$2,'Vendor')`,
    [invoiceId, associationId],
  );
  await database.query(
    `INSERT INTO documents (id, association_id, kind, file_name, mime_type, sha256, storage_key)
     VALUES ($1,$2,'invoice','invoice.txt','text/plain',$3,'test')`,
    [`doc-${invoiceId}`, associationId, "a".repeat(64)],
  );
  await database.query(
    `INSERT INTO invoices (id, association_id, vendor_id, invoice_number, issued_at, due_at, total_cents, source_document_id, duplicate_key)
     VALUES ($1,$2,$3,'INV-1',now(),now(),100,$4,$5)`,
    [invoiceId, associationId, invoiceId, `doc-${invoiceId}`, `dup-${invoiceId}`],
  );
});

describe("sandbox action gateway", () => {
  it("approves a valid invoice only in the sandbox", async () => {
    const receipt = decision("release", "approve_for_payment");
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions, permitted_next_action)
       VALUES ($1,$2,$3,'release','Test','[]','[]','approve_for_payment')`,
      [receipt.id, runId, invoiceId],
    );
    await executeSandboxAction(runId, receipt, new AbortController().signal);
    expect(await getInvoiceState(invoiceId)).toBe("approved_for_payment");
  });

  it("is idempotent", async () => {
    const receipt = decision("release", "approve_for_payment");
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions, permitted_next_action)
       VALUES ($1,$2,$3,'release','Test','[]','[]','approve_for_payment')`,
      [receipt.id, runId, invoiceId],
    );
    await executeSandboxAction(runId, receipt, new AbortController().signal);
    const count = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1 AND decision_id=$2", [runId, receipt.id]);
    expect(count.rows[0].count).toBe(1);
  });

  it("cancels a delayed action without changing the ledger", async () => {
    const otherInvoice = randomUUID();
    await database.query(`INSERT INTO vendors (id, association_id, legal_name) VALUES ($1,$2,'Other Vendor')`, [otherInvoice, associationId]);
    await database.query(
      `INSERT INTO documents (id, association_id, kind, file_name, mime_type, sha256, storage_key)
       VALUES ($1,$2,'invoice','invoice.txt','text/plain',$3,'test')`,
      [`doc-${otherInvoice}`, associationId, "b".repeat(64)],
    );
    await database.query(
      `INSERT INTO invoices (id, association_id, vendor_id, invoice_number, issued_at, due_at, total_cents, source_document_id, duplicate_key)
       VALUES ($1,$2,$3,'INV-2',now(),now(),100,$4,$5)`,
      [otherInvoice, associationId, otherInvoice, `doc-${otherInvoice}`, `dup-${otherInvoice}`],
    );
    const receipt = { ...decision("release", "approve_for_payment"), invoiceId: otherInvoice };
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions, permitted_next_action)
       VALUES ($1,$2,$3,'release','Test','[]','[]','approve_for_payment')`,
      [receipt.id, runId, otherInvoice],
    );
    const controller = new AbortController();
    const pending = executeSandboxAction(runId, receipt, controller.signal, { delayMs: 1_000 });
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(RunCancelledError);
    expect(await getInvoiceState(otherInvoice)).toBe("pending");
  });

  it("drafts a missing-document request in the outbox", async () => {
    const receipt = decision("hold", "request_documents");
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions, permitted_next_action)
       VALUES ($1,$2,$3,'hold','Need approval','[]','[]','request_documents')`,
      [receipt.id, runId, invoiceId],
    );
    await executeSandboxAction(runId, receipt, new AbortController().signal);
    const outbox = await listOutbox(associationId);
    expect(outbox.some((item) => item.invoiceId === invoiceId)).toBe(true);
  });
});
