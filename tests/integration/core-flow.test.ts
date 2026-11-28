import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { verifyAuditChain } from "@/core/audit/verify";
import { decide } from "@/core/decisions/decide";
import { matchInvoice } from "@/core/matching/match-invoice";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { getInvoiceState } from "@/connectors/sandbox/ledger";
import { listOutbox } from "@/connectors/sandbox/outbox";
import type { AssociationProfile, BidRecord, ContractRecord, InvoiceRecord, VendorRecord } from "@/core/contracts";

const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
const associationId = `core-flow-${suffix}`;
const vendorId = `core-vendor-${suffix}`;
const invoiceDocumentId = `core-invoice-doc-${suffix}`;
const contractDocumentId = `core-contract-doc-${suffix}`;
const bidDocumentId = `core-bid-doc-${suffix}`;
const anchor = { documentId: contractDocumentId, kind: "line" as const, locator: "1", quote: "Monthly landscaping is included." };
const association: AssociationProfile = { id: associationId, name: "Core Flow HOA", jurisdiction: "FL", parcelCount: 100, annualBudgetCents: 1_000_000, governingDocumentIds: [], status: "active" };
const vendor: VendorRecord = { id: vendorId, associationId, legalName: "Green Landscaping", licenseStatus: "unknown", sourceEvidenceIds: [] };
const contract: ContractRecord = {
  id: `core-contract-${suffix}`, associationId, vendorId, title: "Landscaping", effectiveAt: "2026-01-01T00:00:00Z",
  annualValueCents: 2_400, bidRequirement: "exempt", bidExceptionReason: "Emergency service",
  clauses: [{ id: "scope", kind: "scope", text: "Monthly landscaping", sourceAnchor: anchor }], sourceDocumentId: contractDocumentId,
};

const bid: BidRecord = {
  id: `core-bid-${suffix}`, associationId, vendorId, project: "Landscaping", amountCents: 2_400,
  receivedAt: "2026-01-01T00:00:00Z", status: "accepted", sourceDocumentId: bidDocumentId,
  sourceAnchor: { documentId: bidDocumentId, kind: "line", locator: "1", quote: "Accepted bid $2,400.00" },
};

const invoices: InvoiceRecord[] = [
  {
    id: `core-valid-${suffix}`, associationId, vendorId, invoiceNumber: "VALID-1", issuedAt: "2026-11-01T00:00:00Z",
    dueAt: "2026-12-01T00:00:00Z", totalCents: 200, lines: [{ id: "valid-line", description: "Monthly landscaping", amountCents: 200, sourceAnchor: { ...anchor, documentId: invoiceDocumentId, quote: "Monthly landscaping $200.00" } }],
    sourceDocumentId: invoiceDocumentId, duplicateKey: `valid-${suffix}`,
  },
  {
    id: `core-unsupported-${suffix}`, associationId, vendorId, invoiceNumber: "UNSUPPORTED-1", issuedAt: "2026-11-01T00:00:00Z",
    dueAt: "2026-12-01T00:00:00Z", totalCents: 1_000, lines: [{ id: "unsupported-line", description: "Emergency tree removal", amountCents: 1_000, sourceAnchor: { ...anchor, documentId: invoiceDocumentId, quote: "Emergency tree removal $1,000.00" } }],
    sourceDocumentId: invoiceDocumentId, duplicateKey: `unsupported-${suffix}`,
  },
];

beforeAll(async () => {
  await migrateDatabase();
  await database.query(`INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Core Flow HOA',100,1000000)`, [associationId]);
  await database.query(`INSERT INTO vendors (id,association_id,legal_name) VALUES ($1,$2,'Green Landscaping')`, [vendorId, associationId]);
  await database.query(
    `INSERT INTO documents (id,association_id,kind,file_name,mime_type,sha256,storage_key,text) VALUES ($1,$2,'invoice','invoice.txt','text/plain',$3,'core','Monthly landscaping $200.00')`,
    [invoiceDocumentId, associationId, "a".repeat(64)],
  );
  await database.query(
    `INSERT INTO documents (id,association_id,kind,file_name,mime_type,sha256,storage_key,text) VALUES ($1,$2,'contract','contract.txt','text/plain',$3,'core','Monthly landscaping is included.')`,
    [contractDocumentId, associationId, "b".repeat(64)],
  );
  await database.query(
    `INSERT INTO documents (id,association_id,kind,file_name,mime_type,sha256,storage_key,text) VALUES ($1,$2,'bid','bid.txt','text/plain',$3,'core','Accepted bid $2,400.00')`,
    [bidDocumentId, associationId, "c".repeat(64)],
  );
  for (const invoice of invoices) {
    await database.query(
      `INSERT INTO invoices (id,association_id,vendor_id,invoice_number,issued_at,due_at,total_cents,source_document_id,duplicate_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [invoice.id, associationId, vendorId, invoice.invoiceNumber, invoice.issuedAt, invoice.dueAt, invoice.totalCents, invoice.sourceDocumentId, invoice.duplicateKey],
    );
  }
});

afterAll(async () => {
  await database.end();
});

describe("core flow integration", () => {
  it("releases only the valid invoice and records the unsupported hold in the sandbox", async () => {
    const outcomes: { invoice: string; outcome: string; action: string }[] = [];
    for (const invoice of invoices) {
      const runId = randomUUID();
      await database.query(`INSERT INTO runs (id,association_id,trigger,state) VALUES ($1,$2,'core-flow','act')`, [runId, associationId]);
      const match = matchInvoice({ association, invoice, vendors: [vendor], contracts: [contract], bids: [bid], approvals: [], existingInvoices: [] });
      const receipt = decide({ decisionId: randomUUID(), runId, match, createdAt: new Date().toISOString() });
      await database.query(
        `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,missing_artifacts,permitted_next_action)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [receipt.id, runId, invoice.id, receipt.outcome, receipt.reason, JSON.stringify(receipt.evidenceLinks), JSON.stringify(receipt.ruleVersions), JSON.stringify(receipt.missingArtifacts), receipt.permittedNextAction],
      );
      const action = await executeSandboxAction(runId, receipt, new AbortController().signal);
      outcomes.push({ invoice: invoice.invoiceNumber, outcome: receipt.outcome, action: action.type });
    }

    expect(outcomes).toEqual([
      { invoice: "VALID-1", outcome: "release", action: "approve_for_payment" },
      { invoice: "UNSUPPORTED-1", outcome: "hold", action: "draft_request" },
    ]);
    expect(await getInvoiceState(invoices[0].id)).toBe("approved_for_payment");
    expect(await getInvoiceState(invoices[1].id)).toBe("pending");
    const outbox = await listOutbox(associationId);
    expect(outbox.some((item) => item.invoiceId === invoices[1].id)).toBe(true);
    const audit = await verifyAuditChain(associationId);
    expect(audit.valid).toBe(true);
    expect(audit.count).toBe(2);
    console.log(JSON.stringify({ coreFlowIntegration: outcomes, unsafeReleaseCount: 0, auditEvents: audit.count }, null, 2));
  });
});
