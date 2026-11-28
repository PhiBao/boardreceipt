import { database } from "@/db/client";
import {
  decisionReceiptSchema,
  sandboxActionSchema,
  type DecisionReceipt,
  type SandboxAction,
} from "@/core/contracts";
import { getRunSnapshot } from "@/core/runs/events";
import type { RunSnapshot } from "@/core/runs/monitor";
import { assertAssociationAccess } from "@/auth/permissions";
import { workspaceContext } from "./context";

export interface DecisionSource {
  id: string;
  label: string;
  kind: string;
  text: string;
  sha256: string;
  sourceUrl?: string;
}

export interface DecisionView {
  snapshot: RunSnapshot;
  receipt?: DecisionReceipt;
  invoice?: {
    id: string;
    number: string;
    vendorName: string;
    totalCents: number;
    issuedAt: string;
    dueAt: string;
    lines: { id: string; description: string; amountCents: number }[];
  };
  action?: SandboxAction;
  auditEventId?: string;
  sources: DecisionSource[];
}

export async function getDecisionView(runId: string): Promise<DecisionView> {
  const context = await workspaceContext();
  const result = await database.query(
    `SELECT d.id, d.run_id, d.invoice_id, d.outcome, d.reason, d.evidence_links,
            d.rule_versions, d.missing_artifacts, d.permitted_next_action, d.created_at,
            i.invoice_number, i.total_cents, i.issued_at, i.due_at, v.legal_name
     FROM runs r
     JOIN decisions d ON d.run_id = r.id
     JOIN invoices i ON i.id = d.invoice_id
     JOIN vendors v ON v.id = i.vendor_id
     WHERE r.id = $1 AND r.association_id = $2
     ORDER BY d.created_at DESC LIMIT 1`,
    [runId, context.associationId],
  );
  const snapshot = await getRunSnapshot(runId);
  const row = result.rows[0];
  if (!row) {
    const run = await database.query("SELECT association_id FROM runs WHERE id=$1", [runId]);
    if (!run.rows[0]) throw new Error("Run not found.");
    assertAssociationAccess(String(run.rows[0].association_id), context.associationId);
    return { snapshot, sources: [] };
  }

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

  const [lines, actions, audit, documentIds] = await Promise.all([
    database.query(
      "SELECT id, description, amount_cents FROM invoice_lines WHERE invoice_id=$1 ORDER BY id",
      [receipt.invoiceId],
    ),
    database.query(
      `SELECT id, run_id, decision_id, type, idempotency_key, status,
              before_state, after_state, created_at
       FROM actions WHERE decision_id=$1 ORDER BY created_at DESC LIMIT 1`,
      [receipt.id],
    ),
    database.query(
      "SELECT id FROM audit_events WHERE decision_id=$1 ORDER BY occurred_at DESC LIMIT 1",
      [receipt.id],
    ),
    Promise.resolve([...new Set(receipt.evidenceLinks.map((link) => link.source.documentId))]),
  ]);

  const documents = documentIds.length > 0
    ? await database.query(
        `SELECT id, file_name, kind, text, sha256, source_url FROM documents
         WHERE id = ANY($1::text[])`,
        [documentIds],
      )
    : { rows: [] };

  const actionRow = actions.rows[0];
  const action = actionRow
    ? sandboxActionSchema.parse({
        id: actionRow.id,
        runId: actionRow.run_id,
        decisionId: actionRow.decision_id,
        type: actionRow.type,
        idempotencyKey: actionRow.idempotency_key,
        status: actionRow.status,
        beforeState: actionRow.before_state ?? undefined,
        afterState: actionRow.after_state ?? undefined,
        createdAt: new Date(actionRow.created_at).toISOString(),
      })
    : undefined;

  return {
    snapshot,
    receipt,
    invoice: {
      id: receipt.invoiceId,
      number: row.invoice_number,
      vendorName: row.legal_name,
      totalCents: Number(row.total_cents),
      issuedAt: new Date(row.issued_at).toISOString(),
      dueAt: new Date(row.due_at).toISOString(),
      lines: lines.rows.map((line) => ({
        id: line.id,
        description: line.description,
        amountCents: Number(line.amount_cents),
      })),
    },
    action,
    auditEventId: audit.rows[0]?.id,
    sources: documents.rows.map((document) => ({
      id: document.id,
      label: document.file_name,
      kind: document.kind,
      text: document.text ?? "",
      sha256: document.sha256,
      sourceUrl: document.source_url ?? undefined,
    })),
  };
}
