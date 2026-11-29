import { describe, expect, it } from "vitest";
import type { ApprovalRecord, BidRecord, ContractRecord, InvoiceRecord, VendorRecord } from "@/core/contracts";
import { matchInvoice } from "@/core/matching/match-invoice";

const anchor = { documentId: "doc", kind: "page" as const, locator: "page 1", quote: "Source text." };

const association = {
  id: "assoc",
  name: "Test HOA",
  jurisdiction: "FL" as const,
  parcelCount: 100,
  annualBudgetCents: 1_000_000,
  governingDocumentIds: [],
  status: "active" as const,
};

const vendor: VendorRecord = {
  id: "vendor",
  associationId: "assoc",
  legalName: "Green Landscaping",
  licenseStatus: "verified",
  sourceEvidenceIds: [],
};

const invoice: InvoiceRecord = {
  id: "invoice",
  associationId: "assoc",
  vendorId: "vendor",
  invoiceNumber: "INV-1",
  issuedAt: "2026-11-01T00:00:00Z",
  dueAt: "2026-12-01T00:00:00Z",
  totalCents: 1_000,
  lines: [
    { id: "line-1", description: "Monthly landscaping", amountCents: 200, sourceAnchor: anchor },
    { id: "line-2", description: "Emergency tree removal", amountCents: 800, sourceAnchor: anchor },
  ],
  sourceDocumentId: "doc-invoice",
  duplicateKey: "vendor:INV-1",
};

const contract: ContractRecord = {
  id: "contract",
  associationId: "assoc",
  vendorId: "vendor",
  title: "Landscaping",
  effectiveAt: "2026-01-01T00:00:00Z",
  annualValueCents: 2_400,
  bidRequirement: "required",
  clauses: [
    { id: "scope", kind: "scope", text: "Monthly landscaping", sourceAnchor: anchor },
    { id: "approval", kind: "approval", text: "Emergency work requires prior board approval", sourceAnchor: anchor },
  ],
  sourceDocumentId: "doc-contract",
};

const bid: BidRecord = {
  id: "bid",
  associationId: "assoc",
  vendorId: "vendor",
  project: "Landscaping",
  amountCents: 2_400,
  receivedAt: "2026-01-01T00:00:00Z",
  status: "accepted",
  sourceDocumentId: "doc-bid",
  sourceAnchor: anchor,
};

const approval: ApprovalRecord = {
  id: "approval",
  associationId: "assoc",
  meetingAt: "2026-02-01T00:00:00Z",
  motion: "Approved INV-1 emergency tree removal",
  outcome: "approved",
  sourceDocumentId: "doc-minutes",
  sourceAnchor: anchor,
};

function run(overrides: Partial<Parameters<typeof matchInvoice>[0]> = {}) {
  return matchInvoice({
    association,
    invoice,
    vendors: [vendor],
    contracts: [contract],
    bids: [bid],
    approvals: [approval],
    existingInvoices: [],
    ...overrides,
  });
}

describe("invoice matching", () => {
  it("matches vendor, contract, accepted bid, and approval", () => {
    const result = run();
    expect(result.contract?.id).toBe("contract");
    expect(result.bid?.id).toBe("bid");
    expect(result.approval?.id).toBe("approval");
    expect(result.confidence).toBe(1);
  });

  it("flags an unsupported invoice line", () => {
    expect(run().unsupportedLines.map((line) => line.id)).toContain("line-2");
  });

  it("flags a duplicate", () => {
    expect(run({ existingInvoices: [{ ...invoice, id: "old-invoice" }] }).duplicate?.id).toBe("old-invoice");
  });

  it("flags a near-duplicate invoice number without matching a different amount", () => {
    const near = { ...invoice, id: "near-invoice", invoiceNumber: "INV-1A", duplicateKey: "vendor:INV-1A" };
    expect(run({ existingInvoices: [near] }).duplicate?.id).toBe("near-invoice");
    expect(run({ existingInvoices: [{ ...near, totalCents: invoice.totalCents + 1 }] }).duplicate).toBeUndefined();
  });

  it("fails closed on ambiguous contracts", () => {
    const result = run({ contracts: [contract, { ...contract, id: "contract-2" }] });
    expect(result.ambiguous).toBe(true);
    expect(result.confidence).toBe(0.4);
  });
});
