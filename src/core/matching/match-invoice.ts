import type {
  ApprovalRecord,
  AssociationProfile,
  BidRecord,
  ContractRecord,
  EvidenceLink,
  InvoiceRecord,
  VendorRecord,
} from "@/core/contracts";
import { findDuplicateInvoice } from "./duplicates";
import { matchConfidence } from "./confidence";

export interface InvoiceMatch {
  association: AssociationProfile;
  invoice: InvoiceRecord;
  vendor?: VendorRecord;
  contract?: ContractRecord;
  bid?: BidRecord;
  approval?: ApprovalRecord;
  duplicate?: InvoiceRecord;
  requiresApproval: boolean;
  unsupportedLines: InvoiceRecord["lines"];
  ambiguous: boolean;
  confidence: number;
  evidenceLinks: EvidenceLink[];
}

function tokens(value: string): Set<string> {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2),
  );
}

function overlapScore(left: string, right: string): number {
  const a = tokens(left);
  const b = tokens(right);
  if (a.size === 0 || b.size === 0) return 0;
  const intersection = [...a].filter((token) => b.has(token)).length;
  return intersection / Math.min(a.size, b.size);
}

function link(
  id: string,
  source: EvidenceLink["source"],
  relation: EvidenceLink["relation"],
  note: string,
): EvidenceLink {
  return { id, source, relation, note };
}

export function matchInvoice(input: {
  association: AssociationProfile;
  invoice: InvoiceRecord;
  vendors: VendorRecord[];
  contracts: ContractRecord[];
  bids: BidRecord[];
  approvals: ApprovalRecord[];
  existingInvoices: InvoiceRecord[];
}): InvoiceMatch {
  const vendor = input.vendors.find((candidate) => candidate.id === input.invoice.vendorId);
  const contractCandidates = input.contracts.filter((contract) =>
    contract.vendorId === input.invoice.vendorId &&
    contract.effectiveAt <= input.invoice.issuedAt &&
    (!contract.expiresAt || contract.expiresAt >= input.invoice.issuedAt),
  );
  const ambiguous = contractCandidates.length > 1;
  const contract = contractCandidates.sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt))[0];

  const scopeClauses = contract?.clauses.filter((clause) => clause.kind === "scope") ?? [];
  const unsupportedLines = input.invoice.lines.filter((line) =>
    scopeClauses.length > 0 && !scopeClauses.some((clause) => overlapScore(line.description, clause.text) >= 0.5),
  );

  const acceptedBids = input.bids.filter((bid) =>
    bid.vendorId === input.invoice.vendorId &&
    bid.status === "accepted" &&
    (!contract || overlapScore(bid.project, contract.title) >= 0.5),
  );
  const bid = acceptedBids.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];

  const requiresApproval = Boolean(contract?.clauses.some((clause) => clause.kind === "approval"));
  const approval = requiresApproval
    ? input.approvals.find((record) =>
        record.associationId === input.invoice.associationId &&
        record.outcome === "approved" &&
        record.meetingAt <= input.invoice.issuedAt &&
        (!record.invoiceNumber || record.invoiceNumber.toLowerCase() === input.invoice.invoiceNumber.toLowerCase()) &&
        (record.approvedAmountCents === undefined || record.approvedAmountCents >= input.invoice.totalCents) &&
        (record.motion.toLowerCase().includes(input.invoice.invoiceNumber.toLowerCase()) ||
          record.motion.toLowerCase().includes(input.invoice.vendorId.toLowerCase()) ||
          record.motion.toLowerCase().includes(contract?.title.toLowerCase() ?? "")),
      )
    : undefined;

  const duplicate = findDuplicateInvoice(input.invoice, input.existingInvoices);
  const evidenceLinks: EvidenceLink[] = [];

  if (contract) {
    for (const clause of contract.clauses) {
      evidenceLinks.push(link(
        `contract:${clause.id}`,
        clause.sourceAnchor,
        clause.kind === "exclusion" ? "excludes" : "supports",
        `Contract clause: ${clause.text}`,
      ));
    }
  }
  if (bid) {
    evidenceLinks.push(link(`bid:${bid.id}`, bid.sourceAnchor, "supports", `Accepted bid: ${bid.project}`));
  }
  if (approval) {
    evidenceLinks.push(link(`approval:${approval.id}`, approval.sourceAnchor, "approves", approval.motion));
  }
  if (duplicate) {
    evidenceLinks.push(link(
      `duplicate:${duplicate.id}`,
      duplicate.lines[0]?.sourceAnchor ?? input.invoice.lines[0].sourceAnchor,
      "duplicates",
      `Duplicate of ${duplicate.invoiceNumber}`,
    ));
  }

  return {
    association: input.association,
    invoice: input.invoice,
    vendor,
    contract,
    bid,
    approval,
    duplicate,
    requiresApproval,
    unsupportedLines,
    ambiguous,
    confidence: matchConfidence({
      vendorMatched: Boolean(vendor),
      contractMatched: Boolean(contract),
      bidMatched: Boolean(bid),
      approvalMatched: Boolean(approval),
      ambiguous,
    }),
    evidenceLinks,
  };
}
