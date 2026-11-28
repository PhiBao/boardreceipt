import { describe, expect, it } from "vitest";
import type { InvoiceMatch } from "@/core/matching/match-invoice";
import { decide } from "@/core/decisions/decide";
import { renderDecisionReceipt } from "@/core/decisions/receipt";

const anchor = { documentId: "doc", kind: "page" as const, locator: "page 1", quote: "Source text." };

function match(overrides: Partial<InvoiceMatch> = {}): InvoiceMatch {
  return {
    association: {
      id: "assoc",
      name: "Test HOA",
      jurisdiction: "FL",
      parcelCount: 100,
      annualBudgetCents: 1_000_000,
      governingDocumentIds: [],
      status: "active",
    },
    invoice: {
      id: "invoice",
      associationId: "assoc",
      vendorId: "vendor",
      invoiceNumber: "INV-1",
      issuedAt: "2026-11-01T00:00:00Z",
      dueAt: "2026-12-01T00:00:00Z",
      totalCents: 200,
      lines: [{ id: "line", description: "Monthly landscaping", amountCents: 200, sourceAnchor: anchor }],
      sourceDocumentId: "doc-invoice",
      duplicateKey: "vendor:INV-1",
    },
    vendor: { id: "vendor", associationId: "assoc", legalName: "Green", licenseStatus: "verified", sourceEvidenceIds: [] },
    contract: {
      id: "contract",
      associationId: "assoc",
      vendorId: "vendor",
      title: "Landscaping",
      effectiveAt: "2026-01-01T00:00:00Z",
      annualValueCents: 2_400,
      bidRequirement: "exempt",
      bidExceptionReason: "Emergency service",
      clauses: [{ id: "scope", kind: "scope", text: "Monthly landscaping", sourceAnchor: anchor }],
      sourceDocumentId: "doc-contract",
    },
    bid: undefined,
    approval: undefined,
    duplicate: undefined,
    requiresApproval: false,
    unsupportedLines: [],
    ambiguous: false,
    confidence: 1,
    evidenceLinks: [],
    ...overrides,
  };
}

function decideMatch(value: InvoiceMatch) {
  return decide({ decisionId: "decision", runId: "run", match: value, createdAt: "2026-11-28T00:00:00Z" });
}

describe("decision service", () => {
  it("releases a fully supported invoice", () => {
    const receipt = decideMatch(match());
    expect(receipt.outcome).toBe("release");
    expect(receipt.permittedNextAction).toBe("approve_for_payment");
  });

  it("holds an unsupported line", () => {
    const base = match();
    base.unsupportedLines = [base.invoice.lines[0]];
    expect(decideMatch(base).outcome).toBe("hold");
  });

  it("blocks a duplicate", () => {
    const base = match();
    base.duplicate = { ...base.invoice, id: "old" };
    expect(decideMatch(base).permittedNextAction).toBe("none");
  });

  it("renders a deterministic receipt", () => {
    const receipt = decideMatch(match());
    expect(renderDecisionReceipt(receipt)).toBe(renderDecisionReceipt(receipt));
    expect(renderDecisionReceipt(receipt)).toContain("RELEASE");
  });
});
