import { randomUUID } from "node:crypto";
import { extractedFactSchema, type ExtractedFact, type SourceAnchor } from "@/core/contracts";

function cents(value: string): number {
  return Math.round(Number(value.replace(/[$,\s]/g, "")) * 100);
}

function isoDate(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(`${value.trim()} UTC`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function exactAnchor(documentId: string, text: string, quote: string | undefined): SourceAnchor | undefined {
  if (!quote || !text.includes(quote)) return undefined;
  return { documentId, kind: "line", locator: "text", quote };
}

export function demoExtract(documentId: string, text: string, documentType: string): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  const add = (
    type: ExtractedFact["type"],
    payload: Record<string, unknown>,
    quotes: (string | undefined)[],
    confidence = 1,
  ) => {
    const anchors = quotes
      .map((quote) => exactAnchor(documentId, text, quote))
      .filter((anchor): anchor is SourceAnchor => Boolean(anchor));
    if (anchors.length === 0) return;
    facts.push(extractedFactSchema.parse({
      id: randomUUID(),
      documentId,
      type,
      payload,
      anchors,
      confidence,
      extractorVersion: "demo-deterministic-v2",
    }));
  };

  if (documentType === "invoice") {
    const invoiceNumberMatch = text.match(/Invoice\s*(?:No|#|Number)?[:#]?\s*([A-Z0-9-]+)/i);
    const vendorMatch = text.match(/Vendor[:\s]+(.+?)(?:\s+\(|\s+Invoice\s*(?:No|#|Number)?[:#]?)/i);
    const totalMatch = text.match(/Total[:\s$]*([\d,]+(?:\.\d{2})?)/i);
    const issuedMatch = text.match(/Issued[:\s]+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
    const dueMatch = text.match(/Due[:\s]+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
    add("invoice_header", {
      invoiceNumber: invoiceNumberMatch?.[1] ?? null,
      vendorName: vendorMatch?.[1]?.trim() ?? null,
      vendorDomain: null,
      issuedAt: isoDate(issuedMatch?.[1]) ?? null,
      dueAt: isoDate(dueMatch?.[1]) ?? null,
      totalCents: totalMatch?.[1] ? cents(totalMatch[1]) : null,
    }, [invoiceNumberMatch?.[0], vendorMatch?.[0], totalMatch?.[0], issuedMatch?.[0], dueMatch?.[0]], 0.98);

    for (const match of text.matchAll(/([A-Za-z][A-Za-z ]+?)\s+\$([\d,]+(?:\.\d{2})?)/g)) {
      const description = match[1].trim();
      if (/^(total|annual value|accepted bid)/i.test(description)) continue;
      add("invoice_line", {
        description,
        amountCents: cents(match[2]),
      }, [match[0].trim()]);
    }
  }

  if (documentType === "contract") {
    const normalized = text.replace(/\bE ff ective\b/gi, "Effective").replace(/\bfi ctional\b/gi, "fictional");
    const titleMatch = text.match(/Landscaping Agreement\s+\d{4}/i);
    const vendorMatch = text.match(/Cedar Trace HOA and\s+(.+?)(?:\s+\(|\s+Effective)/i);
    const effectiveMatch = normalized.match(/Effective[:\s]+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
    const exemptSentence = text.match(/[^.]*Competitive bids are exempt[^.]*\./i)?.[0]?.trim();
    const requiredSentence = text.match(/[^.]*Competitive bids (?:are )?required[^.]*\./i)?.[0]?.trim();
    add("contract_header", {
      title: titleMatch?.[0] ?? null,
      vendorName: vendorMatch?.[1]?.trim() ?? null,
      effectiveAt: isoDate(effectiveMatch?.[1]) ?? null,
      expiresAt: null,
      bidRequirement: exemptSentence ? "exempt" : requiredSentence ? "required" : "unknown",
      bidExceptionReason: exemptSentence ?? requiredSentence ?? null,
    }, [titleMatch?.[0], vendorMatch?.[0], effectiveMatch?.[0], exemptSentence, requiredSentence], 0.98);

    const clausePatterns: [RegExp, "scope" | "approval" | "bid_threshold"][] = [
      [/[^.]*Monthly landscaping is included[^.]*\./i, "scope"],
      [/[^.]*Emergency (?:tree removal|work) requires prior board approval[^.]*\./i, "approval"],
      [/[^.]*Competitive bids (?:are exempt|are required|required)[^.]*\./i, "bid_threshold"],
    ];
    for (const [pattern, clauseKind] of clausePatterns) {
      const sentence = text.match(pattern)?.[0]?.trim();
      add("contract_clause", { clauseKind, text: sentence ?? null, annualValueCents: null }, [sentence]);
    }
    const annualValue = text.match(/Annual value[:\s$]*([\d,]+(?:\.\d{2})?)/i);
    add("contract_clause", {
      clauseKind: "term",
      text: annualValue?.[0] ?? null,
      annualValueCents: annualValue?.[1] ? cents(annualValue[1]) : null,
    }, [annualValue?.[0]]);
  }

  if (documentType === "bid") {
    const projectMatch = text.match(/Project[:\s]+(.+?)(?:\s+Vendor[:\s]|$)/i);
    const vendorMatch = text.match(/Vendor[:\s]+(.+?)(?:\s+\(|\s+Accepted bid|$)/i);
    const amountMatch = text.match(/Accepted bid[:\s$]*([\d,]+(?:\.\d{2})?)/i);
    const receivedMatch = text.match(/Received[:\s]+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
    const statusMatch = text.match(/Status[:\s]+(accepted|submitted|rejected)/i);
    add("bid_total", {
      project: projectMatch?.[1]?.trim() ?? null,
      vendorName: vendorMatch?.[1]?.trim() ?? null,
      amountCents: amountMatch?.[1] ? cents(amountMatch[1]) : null,
      receivedAt: isoDate(receivedMatch?.[1]) ?? null,
      status: statusMatch?.[1]?.toLowerCase() ?? null,
    }, [projectMatch?.[0], vendorMatch?.[0], amountMatch?.[0], receivedMatch?.[0], statusMatch?.[0]], 0.98);
  }

  if (documentType === "minutes" || documentType === "approval") {
    const meetingMatch = text.match(/Meeting date[:\s]+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
    const motion = text.match(/The board approved invoice [\s\S]*?amount of\s+\$[\d,]+(?:\.\d{2})?\./i)?.[0]?.trim();
    const invoiceNumber = motion?.match(/invoice\s+([A-Z0-9-]+)/i)?.[1];
    const amount = motion?.match(/amount of\s+\$([\d,]+(?:\.\d{2})?)/i)?.[1];
    add("approval", {
      outcome: motion ? "approved" : "not_found",
      text: motion ?? null,
      meetingAt: isoDate(meetingMatch?.[1]) ?? null,
      invoiceNumber: invoiceNumber ?? null,
      approvedAmountCents: amount ? cents(amount) : null,
    }, [meetingMatch?.[0], motion], 0.98);
  }

  if (documentType === "budget") {
    for (const line of text.split("\n")) {
      const match = line.match(/^([^,]+),([\d,]+)$/);
      if (!match || /^category$/i.test(match[1].trim())) continue;
      add("budget", {
        category: match[1].trim(),
        annualValueCents: Number(match[2].replace(/,/g, "")),
        totalCents: null,
      }, [line.trim()]);
    }
  }

  if (documentType === "vendor") {
    const vendor = text.match(/Vendor[:\s]+(.+?)(?:\s+\(|\n|$)/i);
    const domain = text.match(/([a-z0-9.-]+\.(?:example|com|org|net))/i);
    add("vendor", { vendorName: vendor?.[1]?.trim() ?? null, domain: domain?.[1] ?? null }, [vendor?.[0], domain?.[0]]);
  }

  return facts;
}
