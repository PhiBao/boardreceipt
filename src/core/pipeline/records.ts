import { database } from "@/db/client";
import type {
  ApprovalRecord,
  AssociationProfile,
  BidRecord,
  ContractRecord,
  InvoiceRecord,
  VendorRecord,
} from "@/core/contracts";

export interface AssociationRecords {
  association: AssociationProfile;
  vendors: VendorRecord[];
  contracts: ContractRecord[];
  bids: BidRecord[];
  approvals: ApprovalRecord[];
  invoices: InvoiceRecord[];
}

export async function loadAssociationRecords(associationId: string): Promise<AssociationRecords> {
  const associationRow = (await database.query("SELECT * FROM associations WHERE id=$1", [associationId])).rows[0];
  if (!associationRow) throw new Error("Association is missing.");
  const association: AssociationProfile = {
    id: associationRow.id,
    name: associationRow.name,
    jurisdiction: associationRow.jurisdiction ?? "FL",
    parcelCount: Number(associationRow.parcel_count),
    annualBudgetCents: Number(associationRow.annual_budget_cents),
    governingDocumentIds: [],
    status: associationRow.status,
  };
  const vendorRows = await database.query("SELECT * FROM vendors WHERE association_id=$1 ORDER BY id", [associationId]);
  const vendors: VendorRecord[] = vendorRows.rows.map((row) => ({
    id: row.id,
    associationId,
    legalName: row.legal_name,
    domain: row.domain ?? undefined,
    licenseStatus: row.license_status ?? "unknown",
    sourceEvidenceIds: row.source_evidence_ids,
  }));
  const contractRows = await database.query("SELECT * FROM contracts WHERE association_id=$1 ORDER BY id", [associationId]);
  const contracts: ContractRecord[] = [];
  for (const row of contractRows.rows) {
    const clauses = await database.query("SELECT * FROM contract_clauses WHERE contract_id=$1 ORDER BY id", [row.id]);
    contracts.push({
      id: row.id,
      associationId,
      vendorId: row.vendor_id,
      title: row.title,
      effectiveAt: new Date(row.effective_at).toISOString(),
      expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : undefined,
      annualValueCents: row.annual_value_cents === null ? undefined : Number(row.annual_value_cents),
      bidRequirement: row.bid_requirement,
      bidExceptionReason: row.bid_exception_reason ?? undefined,
      clauses: clauses.rows.map((clause) => ({ id: clause.id, kind: clause.kind, text: clause.text, sourceAnchor: clause.source_anchor })),
      sourceDocumentId: row.source_document_id,
    });
  }
  const bidRows = await database.query("SELECT * FROM bids WHERE association_id=$1 ORDER BY id", [associationId]);
  const bids: BidRecord[] = bidRows.rows.map((row) => ({
    id: row.id,
    associationId,
    vendorId: row.vendor_id,
    project: row.project,
    amountCents: Number(row.amount_cents),
    receivedAt: new Date(row.received_at).toISOString(),
    status: row.status,
    sourceDocumentId: row.source_document_id,
    sourceAnchor: row.source_anchor,
  }));
  const approvalRows = await database.query("SELECT * FROM approvals WHERE association_id=$1 ORDER BY id", [associationId]);
  const approvals: ApprovalRecord[] = approvalRows.rows.map((row) => ({
    id: row.id,
    associationId,
    meetingAt: new Date(row.meeting_at).toISOString(),
    motion: row.motion,
    outcome: row.outcome,
    invoiceNumber: row.invoice_number ?? undefined,
    approvedAmountCents: row.approved_amount_cents === null ? undefined : Number(row.approved_amount_cents),
    sourceDocumentId: row.source_document_id,
    sourceAnchor: row.source_anchor,
  }));
  const invoiceRows = await database.query("SELECT * FROM invoices WHERE association_id=$1 ORDER BY created_at,id", [associationId]);
  const invoices: InvoiceRecord[] = [];
  for (const row of invoiceRows.rows) {
    const lines = await database.query("SELECT * FROM invoice_lines WHERE invoice_id=$1 ORDER BY id", [row.id]);
    invoices.push({
      id: row.id,
      associationId,
      vendorId: row.vendor_id,
      invoiceNumber: row.invoice_number,
      issuedAt: new Date(row.issued_at).toISOString(),
      dueAt: new Date(row.due_at).toISOString(),
      totalCents: Number(row.total_cents),
      lines: lines.rows.map((line) => ({ id: line.id, description: line.description, amountCents: Number(line.amount_cents), sourceAnchor: line.source_anchor })),
      sourceDocumentId: row.source_document_id,
      duplicateKey: row.duplicate_key,
    });
  }
  return { association, vendors, contracts, bids, approvals, invoices };
}
