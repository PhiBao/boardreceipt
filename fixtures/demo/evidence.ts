export const demoDocuments = [
  {
    id: "doc-invoice-1042",
    label: "Invoice 1042 · Cedar Trace Landscape Co.",
    kind: "invoice",
    text: "Monthly landscaping $200.00\nEmergency tree removal $800.00\nTotal: $1,000.00",
  },
  {
    id: "doc-contract-2026",
    label: "Landscaping contract · 2026",
    kind: "contract",
    text: "Monthly landscaping is included. Emergency tree removal requires prior board approval. Annual value: $2,400.00.",
  },
  {
    id: "doc-minutes-november",
    label: "Board minutes · November 2026",
    kind: "minutes",
    text: "The board approved invoice INV-1042 for monthly landscaping in the amount of $200.00. No emergency tree removal motion was recorded.",
  },
  {
    id: "doc-statute-720-3055",
    label: "Florida Statutes §720.3055",
    kind: "statute",
    text: "Contracts for products and services must be in writing. Contracts above 10 percent of the total annual budget require competitive bids, subject to documented exceptions.",
    url: "https://flsenate.gov/Laws/Statutes/2026/0720.3055",
  },
] as const;

export const demoFacts = [
  { id: "fact-landscape", label: "Monthly landscaping", value: "$200.00", documentId: "doc-invoice-1042" },
  { id: "fact-emergency", label: "Emergency tree removal", value: "$800.00", documentId: "doc-invoice-1042" },
  { id: "fact-scope", label: "Contract scope", value: "Monthly landscaping only", documentId: "doc-contract-2026" },
  { id: "fact-approval", label: "Approval record", value: "Not found for emergency work", documentId: "doc-minutes-november" },
] as const;

export const demoMissingEvidence = [
  "Board approval for emergency tree removal was not found in the November minutes.",
] as const;

export const demoLinks = [
  { id: "link-scope", relation: "EXCLUDES", note: "Emergency removal is outside the signed scope.", source: "doc-contract-2026", factId: "fact-emergency" },
  { id: "link-approval", relation: "REQUIRES", note: "No board approval was recorded.", source: "doc-minutes-november", factId: "fact-approval" },
  { id: "link-statute", relation: "REQUIRES", note: "Written contract and bid rules apply.", source: "doc-statute-720-3055", factId: "fact-scope" },
] as const;
