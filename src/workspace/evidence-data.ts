import { database } from "@/db/client";
import { workspaceContext } from "./context";

export interface EvidenceDocumentView {
  id: string;
  label: string;
  kind: string;
  text: string;
  url?: string;
}

export interface EvidenceFactView {
  id: string;
  label: string;
  value: string;
  documentId: string;
}

export interface EvidenceLinkView {
  id: string;
  relation: string;
  note: string;
  source: string;
  factId?: string;
}

function money(cents: unknown): string {
  return typeof cents === "number" ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100) : "Unknown amount";
}

export async function loadEvidenceLibrary() {
  const context = await workspaceContext();
  const documents = await database.query(
    "SELECT id,kind,file_name,text,source_url FROM documents WHERE association_id=$1 ORDER BY received_at,id",
    [context.associationId],
  );
  const facts = await database.query(
    `SELECT f.id,f.document_id,f.type,f.payload FROM facts f
     JOIN documents d ON d.id=f.document_id WHERE d.association_id=$1 ORDER BY f.created_at,f.id`,
    [context.associationId],
  );
  const decision = await database.query(
    `SELECT evidence_links,missing_artifacts FROM decisions
     WHERE run_id IN (SELECT id FROM runs WHERE association_id=$1)
       AND outcome='hold' AND jsonb_array_length(missing_artifacts) > 0
     ORDER BY created_at DESC LIMIT 1`,
    [context.associationId],
  );
  const documentViews: EvidenceDocumentView[] = documents.rows.map((row) => ({
    id: row.id,
    label: `${row.kind} · ${row.file_name}`,
    kind: row.kind,
    text: row.text ?? "",
    url: row.source_url ?? undefined,
  }));
  const factViews: EvidenceFactView[] = facts.rows.map((row) => {
    const payload = row.payload as Record<string, unknown>;
    let label = String(row.type).replaceAll("_", " ");
    let value = JSON.stringify(payload);
    if (row.type === "invoice_line") { label = String(payload.description ?? "Invoice line"); value = money(payload.amountCents); }
    else if (row.type === "invoice_header") { label = `Invoice ${String(payload.invoiceNumber ?? "unknown")}`; value = money(payload.totalCents); }
    else if (row.type === "contract_clause") { label = String(payload.clauseKind ?? "Contract clause"); value = String(payload.text ?? ""); }
    else if (row.type === "approval") { label = "Board approval"; value = String(payload.text ?? payload.outcome ?? ""); }
    else if (row.type === "budget") { label = String(payload.category ?? "Budget"); value = money(payload.annualValueCents); }
    return { id: row.id, label, value, documentId: row.document_id };
  });
  const links: EvidenceLinkView[] = (decision.rows[0]?.evidence_links ?? []).map((link: Record<string, unknown>, index: number) => ({
    id: String(link.id ?? `evidence-${index}`),
    relation: String(link.relation ?? "supports").toUpperCase(),
    note: String(link.note ?? ""),
    source: String((link.source as Record<string, unknown> | undefined)?.documentId ?? ""),
    factId: factViews.find((fact) => fact.documentId === String((link.source as Record<string, unknown> | undefined)?.documentId))?.id,
  }));
  return {
    documents: documentViews,
    facts: factViews,
    links,
    missingEvidence: (decision.rows[0]?.missing_artifacts ?? []).map(String),
  };
}
