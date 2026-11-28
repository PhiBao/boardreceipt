import { database } from "@/db/client";
import { decisionReceiptSchema } from "@/core/contracts";
import type { BoardPacketInput } from "@/core/packets/export";
import type { WorkspaceContext } from "./context";

export async function listPacketDecisions(context: WorkspaceContext) {
  const result = await database.query(
    `SELECT d.id, d.run_id, d.outcome, d.reason, i.invoice_number, v.legal_name, i.total_cents, d.created_at
     FROM decisions d
     JOIN runs r ON r.id=d.run_id
     JOIN invoices i ON i.id=d.invoice_id
     JOIN vendors v ON v.id=i.vendor_id
     WHERE r.association_id=$1
     ORDER BY d.created_at DESC LIMIT 20`,
    [context.associationId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    runId: row.run_id,
    outcome: row.outcome,
    reason: row.reason,
    invoiceNumber: row.invoice_number,
    vendorName: row.legal_name,
    totalCents: Number(row.total_cents),
    createdAt: new Date(row.created_at).toISOString(),
  }));
}

export async function loadPacketInput(decisionId: string, context: WorkspaceContext): Promise<BoardPacketInput> {
  const result = await database.query(
    `SELECT d.id, d.run_id, d.invoice_id, d.outcome, d.reason, d.evidence_links,
            d.rule_versions, d.missing_artifacts, d.permitted_next_action, d.created_at,
            i.invoice_number, i.total_cents, i.issued_at, i.due_at, v.legal_name,
            a.name AS association_name
     FROM decisions d
     JOIN runs r ON r.id=d.run_id
     JOIN invoices i ON i.id=d.invoice_id
     JOIN vendors v ON v.id=i.vendor_id
     JOIN associations a ON a.id=r.association_id
     WHERE d.id=$1 AND r.association_id=$2`,
    [decisionId, context.associationId],
  );
  const row = result.rows[0];
  if (!row) throw new Error("Decision not found.");

  const receipt = decisionReceiptSchema.parse({
    id: row.id,
    runId: row.run_id,
    invoiceId: row.invoice_id,
    outcome: row.outcome,
    reason: row.reason,
    evidenceLinks: row.evidence_links,
    ruleVersions: row.rule_versions,
    missingArtifacts: row.missing_artifacts,
    permittedNextAction: row.permitted_next_action,
    createdAt: new Date(row.created_at).toISOString(),
  });
  const documentIds = [...new Set(receipt.evidenceLinks.map((link) => link.source.documentId))];
  const [lines, documents] = await Promise.all([
    database.query(
      "SELECT description, amount_cents FROM invoice_lines WHERE invoice_id=$1 ORDER BY id",
      [receipt.invoiceId],
    ),
    documentIds.length > 0
      ? database.query(
          `SELECT id, file_name, kind, sha256, source_url, text FROM documents
           WHERE id=ANY($1::text[]) AND association_id=$2`,
          [documentIds, context.associationId],
        )
      : Promise.resolve({ rows: [] }),
  ]);

  return {
    associationName: row.association_name,
    invoice: {
      id: receipt.invoiceId,
      number: row.invoice_number,
      vendorName: row.legal_name,
      totalCents: Number(row.total_cents),
      issuedAt: new Date(row.issued_at).toISOString(),
      dueAt: new Date(row.due_at).toISOString(),
      lines: lines.rows.map((line) => ({
        description: line.description,
        amountCents: Number(line.amount_cents),
      })),
    },
    receipt,
    sources: documents.rows.map((document) => ({
      id: document.id,
      label: document.file_name,
      kind: document.kind,
      sha256: document.sha256,
      sourceUrl: document.source_url ?? undefined,
      text: document.text ?? "",
      privileged: /\b(?:attorney[- ]client|privileged|work product)\b/i.test(document.text ?? ""),
    })),
  };
}
