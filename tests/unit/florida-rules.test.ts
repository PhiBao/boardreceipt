import { describe, expect, it } from "vitest";
import type { PolicyContext } from "@/core/policy/engine";
import { competitiveBidRule, writtenContractRule, isSection7203055SnapshotCurrent } from "@/core/rules/florida-720-3055";
import { meetingVoteRecordRule, recordsRequestDeadline, isSection720303SnapshotCurrent } from "@/core/rules/florida-720-303";

const anchor = {
  documentId: "doc-contract",
  kind: "page" as const,
  locator: "page 1",
  quote: "Written service contract.",
};

function context(overrides: Partial<PolicyContext> = {}): PolicyContext {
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
      totalCents: 20_000,
      lines: [{ id: "line", description: "Service", amountCents: 20_000, sourceAnchor: anchor }],
      sourceDocumentId: "doc-invoice",
      duplicateKey: "vendor:INV-1",
    },
    contract: {
      id: "contract",
      associationId: "assoc",
      vendorId: "vendor",
      title: "Landscaping",
      effectiveAt: "2026-01-01T00:00:00Z",
      annualValueCents: 200_000,
      bidRequirement: "required",
      clauses: [
        { id: "scope", kind: "scope", text: "Monthly landscaping.", sourceAnchor: anchor },
        { id: "bid", kind: "bid_threshold", text: "Competitive bids required.", sourceAnchor: anchor },
      ],
      sourceDocumentId: "doc-contract",
    },
    requiresApproval: false,
    ...overrides,
  };
}

describe("Florida HOA rules", () => {
  it("fails when no written contract exists", () => {
    expect(writtenContractRule.evaluate(context({ contract: undefined })).status).toBe("fail");
  });

  it("requires an accepted bid when the contract requires one", () => {
    expect(competitiveBidRule.evaluate(context()).status).toBe("fail");
  });

  it("passes with an accepted bid", () => {
    const result = competitiveBidRule.evaluate(context({
      bid: {
        id: "bid",
        associationId: "assoc",
        vendorId: "vendor",
        project: "Landscaping",
        amountCents: 200_000,
        receivedAt: "2026-01-01T00:00:00Z",
        status: "accepted",
        sourceDocumentId: "doc-bid",
        sourceAnchor: anchor,
      },
    }));
    expect(result.status).toBe("pass");
  });

  it("requires a reason for a bid exception", () => {
    const base = context();
    base.contract!.bidRequirement = "exempt";
    expect(competitiveBidRule.evaluate(base).status).toBe("review");
  });

  it("fails when approval is required but missing", () => {
    expect(meetingVoteRecordRule.evaluate(context({ requiresApproval: true })).status).toBe("fail");
  });

  it("calculates ten business days for a records request", () => {
    expect(recordsRequestDeadline("2026-11-23T00:00:00Z")).toBe("2026-12-07T00:00:00.000Z");
  });

  it("invalidates a changed statute snapshot", () => {
    expect(isSection720303SnapshotCurrent("0".repeat(64))).toBe(false);
    expect(isSection7203055SnapshotCurrent("0".repeat(64))).toBe(false);
  });
});
