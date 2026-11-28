import { randomUUID } from "node:crypto";
import { extractedFactSchema, type ExtractedFact } from "@/core/contracts";

function anchor(documentId: string, quote: string, locator = "fixture") {
  return { documentId, kind: "line" as const, locator, quote };
}

function cents(value: string): number {
  return Math.round(Number(value.replace(/[$,\s]/g, "")) * 100);
}

export function demoExtract(documentId: string, text: string, documentType: string): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  const add = (fact: Omit<ExtractedFact, "id" | "documentId" | "extractorVersion">) => {
    facts.push(extractedFactSchema.parse({
      ...fact,
      id: randomUUID(),
      documentId,
      extractorVersion: "demo-deterministic-v1",
    }));
  };

  if (documentType === "invoice") {
    const invoiceNumber = text.match(/Invoice\s*(?:No|#|Number)?[:#]?\s*([A-Z0-9-]+)/i)?.[1];
    const vendor = text.match(/Vendor[:\s]+([^\n]+)/i)?.[1]?.trim();
    const total = text.match(/Total[:\s$]*([\d,]+(?:\.\d{2})?)/i)?.[1];
    if (invoiceNumber && total) {
      add({
        type: "invoice_header",
        payload: { invoiceNumber, vendorName: vendor, totalCents: cents(total) },
        anchors: [anchor(documentId, `Invoice ${invoiceNumber} Total $${total}`)],
        confidence: 1,
      });
    }

    for (const line of text.split("\n")) {
      const match = line.match(/^(.+?)\s+\$?([\d,]+(?:\.\d{2})?)$/);
      if (match && !/total/i.test(match[1])) {
        add({
          type: "invoice_line",
          payload: { description: match[1].trim(), amountCents: cents(match[2]) },
          anchors: [anchor(documentId, line.trim())],
          confidence: 1,
        });
      }
    }
  }

  if (documentType === "contract") {
    const clauses = [
      ["Competitive bids required", "bid_threshold"],
      ["Emergency work requires prior board approval", "approval"],
      ["Monthly landscaping", "scope"],
    ] as const;
    for (const [phrase, kind] of clauses) {
      if (text.toLowerCase().includes(phrase.toLowerCase())) {
        add({
          type: "contract_clause",
          payload: { clauseKind: kind, text: phrase },
          anchors: [anchor(documentId, phrase)],
          confidence: 1,
        });
      }
    }
    const annualValue = text.match(/Annual value[:\s$]*([\d,]+(?:\.\d{2})?)/i)?.[1];
    if (annualValue) {
      add({
        type: "contract_clause",
        payload: { clauseKind: "term", text: `Annual value $${annualValue}`, annualValueCents: cents(annualValue) },
        anchors: [anchor(documentId, `Annual value $${annualValue}`)],
        confidence: 1,
      });
    }
  }

  if (documentType === "bid") {
    const total = text.match(/Bid total[:\s$]*([\d,]+(?:\.\d{2})?)/i)?.[1];
    if (total) {
      add({
        type: "bid_total",
        payload: { project: "Landscaping", amountCents: cents(total) },
        anchors: [anchor(documentId, `Bid total $${total}`)],
        confidence: 1,
      });
    }
  }

  if (documentType === "approval" && /approved/i.test(text)) {
    add({
      type: "approval",
      payload: { outcome: "approved", text: text.slice(0, 240) },
      anchors: [anchor(documentId, text.split("\n").find((line) => /approved/i.test(line)) ?? text.slice(0, 120))],
      confidence: 1,
    });
  }

  return facts;
}
