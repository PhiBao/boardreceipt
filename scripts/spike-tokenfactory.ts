export {};

try {
  process.loadEnvFile();
} catch {
  // Process environment is used when no .env file exists.
}

const { mkdir, writeFile } = await import("node:fs/promises");
const path = await import("node:path");
const { extractDocumentFactsWithReceipt } = await import("../src/ai/extract.ts");

const invoiceText = [
  "Vendor: Green Landscaping",
  "Invoice No: INV-1042",
  "Issued: November 1, 2026",
  "Monthly landscaping $200.00",
  "Emergency tree removal $800.00",
  "Total: $1,000.00",
].join("\n");
const contractText = [
  "Landscaping agreement effective January 1, 2026.",
  "Monthly landscaping is included in the scope.",
  "Emergency tree removal requires prior board approval.",
  "Competitive bids are required above the statutory threshold.",
  "Annual value: $2,400.00.",
].join("\n");

const invoice = await extractDocumentFactsWithReceipt({ documentId: "doc-invoice-1042", text: invoiceText, documentType: "invoice" });
const contract = await extractDocumentFactsWithReceipt({ documentId: "doc-contract-2026", text: contractText, documentType: "contract" });

if (!invoice.facts.some((fact) => fact.payload.invoiceNumber === "INV-1042")) {
  throw new Error("Live invoice extraction did not return the expected invoice number.");
}
if (!invoice.facts.some((fact) => fact.type === "invoice_line" && fact.payload.amountCents === 80_000)) {
  throw new Error("Live invoice extraction did not return the emergency line amount.");
}
if (!contract.facts.some((fact) => fact.type === "contract_clause" && fact.payload.clauseKind === "approval")) {
  throw new Error("Live contract extraction did not return the approval clause.");
}
if (![...invoice.facts, ...contract.facts].every((fact) => fact.anchors.length > 0)) {
  throw new Error("Live extraction returned a fact without a source anchor.");
}

const report = {
  verifiedAt: new Date().toISOString(),
  provider: "tokenfactory",
  baseUrl: process.env.TOKENFACTORY_BASE_URL ?? "https://api.tokenfactory.nebius.com/v1",
  configuredModel: process.env.TOKENFACTORY_MODEL ?? "openai/gpt-oss-120b",
  results: [invoice, contract].map((result) => ({
    receipt: result.receipt,
    facts: result.facts.map((fact) => ({ type: fact.type, payload: fact.payload, anchors: fact.anchors, confidence: fact.confidence })),
  })),
};

const directory = path.join(process.cwd(), "docs", "spikes");
await mkdir(directory, { recursive: true });
await writeFile(path.join(directory, "tokenfactory.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({
  verified: true,
  requests: report.results.map((result) => ({ model: result.receipt.model, requestId: result.receipt.requestId, usage: result.receipt.usage, facts: result.facts.length })),
}, null, 2));
