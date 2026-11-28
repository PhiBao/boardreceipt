import { can, type Role } from "@/auth/permissions";
import type { DecisionReceipt } from "@/core/contracts";
import { renderDecisionReceipt } from "@/core/decisions/receipt";
import { redactText } from "./redact";

export interface PacketSource {
  id: string;
  label: string;
  kind: string;
  sha256: string;
  sourceUrl?: string;
  text: string;
  privileged?: boolean;
}

export interface BoardPacketInput {
  associationName: string;
  agendaItem?: string;
  invoice: {
    id: string;
    number: string;
    vendorName: string;
    totalCents: number;
    issuedAt: string;
    dueAt: string;
    lines: { description: string; amountCents: number }[];
  };
  receipt: DecisionReceipt;
  sources: PacketSource[];
}

export function canExportBoardPacket(role: Role): boolean {
  return can(role, "board_member");
}

function money(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function renderBoardPacket(input: BoardPacketInput): { markdown: string; filename: string } {
  const agendaItem = input.agendaItem ?? `Invoice ${input.invoice.number} — ${input.invoice.vendorName}`;
  const includedSources = input.sources.filter((source) => !source.privileged);
  const omittedCount = input.sources.length - includedSources.length;
  const sourceAppendix = includedSources.length > 0
    ? includedSources.map((source, index) => [
        `### ${index + 1}. ${source.label}`,
        "",
        `- Document: ${source.id}`,
        `- Kind: ${source.kind}`,
        `- SHA-256: ${source.sha256}`,
        ...(source.sourceUrl ? [`- Source: ${source.sourceUrl}`] : []),
        "",
        source.text || "No text excerpt stored.",
      ].join("\n")).join("\n\n")
    : "No source documents attached.";

  const raw = [
    `# Board packet: ${input.invoice.number}`,
    "",
    "**Status: DRAFT — not a payment authorization.**",
    "",
    `Association: ${input.associationName}`,
    `Agenda item: ${agendaItem}`,
    "",
    "## Invoice summary",
    "",
    `- Invoice: ${input.invoice.number} (${input.invoice.id})`,
    `- Vendor: ${input.invoice.vendorName}`,
    `- Total: ${money(input.invoice.totalCents)}`,
    `- Issued: ${input.invoice.issuedAt}`,
    `- Due: ${input.invoice.dueAt}`,
    ...input.invoice.lines.map((line) => `- Line: ${line.description} — ${money(line.amountCents)}`),
    "",
    "## Decision receipt",
    "",
    renderDecisionReceipt(input.receipt),
    "",
    "## Source appendix",
    "",
    sourceAppendix,
    "",
    omittedCount > 0 ? `${omittedCount} restricted source record(s) omitted from this packet.` : "No restricted source records were omitted.",
    "",
    "## Redaction notice",
    "",
    "Protected email addresses, phone numbers, payment details, and government identifiers are redacted. Review the packet before distribution. Redaction is not a substitute for records-retention or legal review.",
    "",
  ].join("\n");

  const redacted = redactText(raw);
  const notice = `Redactions applied: ${redacted.counts.emails} email, ${redacted.counts.phones} phone, ${redacted.counts.paymentDetails} payment, ${redacted.counts.governmentIds} government ID.`;
  const markdown = redacted.text.replace("## Redaction notice\n\n", `## Redaction notice\n\n${notice}\n\n`);
  const safeNumber = input.invoice.number.replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 80) || "invoice";
  return { markdown, filename: `board-packet-${safeNumber}.md` };
}
