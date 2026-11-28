import { describe, expect, it } from "vitest";
import { demoExtract } from "@/ai/demo-extractor";
import { getModelClient } from "@/ai/client";

describe("document extraction", () => {
  it("extracts deterministic invoice facts with source anchors", () => {
    const facts = demoExtract("doc-invoice", [
      "Vendor: Green Landscaping",
      "Invoice No: INV-1042",
      "Monthly landscaping $200.00",
      "Emergency tree removal $800.00",
      "Total: $1,000.00",
    ].join("\n"), "invoice");

    expect(facts.some((fact) => fact.type === "invoice_header")).toBe(true);
    expect(facts.some((fact) => fact.type === "invoice_line")).toBe(true);
    expect(facts.every((fact) => fact.anchors.length > 0)).toBe(true);
  });

  it("extracts contract clauses without inventing approvals", () => {
    const facts = demoExtract("doc-contract", [
      "Monthly landscaping is included.",
      "Competitive bids required.",
      "Emergency work requires prior board approval.",
      "Annual value: $2,000.00",
    ].join("\n"), "contract");

    expect(facts.filter((fact) => fact.type === "contract_clause")).toHaveLength(4);
    expect(facts.every((fact) => fact.anchors[0]?.quote.length > 0)).toBe(true);
  });

  it("fails closed when the live model key is missing", () => {
    const previous = process.env.TOKENFACTORY_API_KEY;
    delete process.env.TOKENFACTORY_API_KEY;
    try {
      expect(() => getModelClient()).toThrow("TOKENFACTORY_API_KEY");
    } finally {
      if (previous !== undefined) process.env.TOKENFACTORY_API_KEY = previous;
    }
  });
});
