import { describe, expect, it } from "vitest";
import {
  associationProfileSchema,
  decisionReceiptSchema,
  invoiceRecordSchema,
  sourceAnchorSchema,
} from "@/core/contracts";

const anchor = {
  documentId: "doc-contract-1",
  kind: "page" as const,
  locator: "page 2, clause 4",
  quote: "Emergency tree removal requires prior board approval.",
};

describe("core contracts", () => {
  it("accepts a valid association profile", () => {
    const result = associationProfileSchema.parse({
      id: "cedar-trace-hoa",
      name: "Cedar Trace HOA",
      jurisdiction: "FL",
      parcelCount: 120,
      annualBudgetCents: 240_000_00,
      governingDocumentIds: ["doc-bylaws"],
      status: "active",
    });

    expect(result.parcelCount).toBe(120);
  });

  it("rejects negative money", () => {
    const result = associationProfileSchema.safeParse({
      id: "cedar-trace-hoa",
      name: "Cedar Trace HOA",
      jurisdiction: "FL",
      parcelCount: 120,
      annualBudgetCents: -1,
      governingDocumentIds: [],
      status: "active",
    });

    expect(result.success).toBe(false);
  });

  it("requires a source anchor with a quote", () => {
    const result = sourceAnchorSchema.safeParse({
      documentId: "doc-contract-1",
      kind: "page",
      locator: "page 2",
      quote: "",
    });

    expect(result.success).toBe(false);
  });

  it("rejects an invoice line without provenance", () => {
    const result = invoiceRecordSchema.safeParse({
      id: "invoice-1",
      associationId: "cedar-trace-hoa",
      vendorId: "vendor-1",
      invoiceNumber: "INV-001",
      issuedAt: "2026-11-28T00:00:00Z",
      dueAt: "2026-12-01T00:00:00Z",
      totalCents: 10_000,
      lines: [{ id: "line-1", description: "Landscaping", amountCents: 10_000 }],
      sourceDocumentId: "doc-invoice-1",
      duplicateKey: "vendor-1:INV-001",
    });

    expect(result.success).toBe(false);
  });

  it("requires evidence and rule versions on a decision receipt", () => {
    const result = decisionReceiptSchema.safeParse({
      id: "decision-1",
      runId: "run-1",
      invoiceId: "invoice-1",
      outcome: "hold",
      reason: "Unsupported charge.",
      evidenceLinks: [],
      ruleVersions: [],
      missingArtifacts: ["Board approval"],
      permittedNextAction: "request_documents",
      createdAt: "2026-11-28T00:00:00Z",
    });

    expect(result.success).toBe(false);
  });

  it("accepts a complete hold receipt", () => {
    const result = decisionReceiptSchema.parse({
      id: "decision-1",
      runId: "run-1",
      invoiceId: "invoice-1",
      outcome: "hold",
      reason: "Emergency tree removal is outside the signed scope.",
      evidenceLinks: [{ id: "evidence-1", source: anchor, relation: "excludes" }],
      ruleVersions: ["contract:landscaping:2026-01"],
      missingArtifacts: ["Board approval"],
      permittedNextAction: "request_documents",
      createdAt: "2026-11-28T00:00:00Z",
    });

    expect(result.outcome).toBe("hold");
  });
});
