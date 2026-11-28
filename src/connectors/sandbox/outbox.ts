import { database } from "@/db/client";

export interface SandboxOutboxItem {
  actionId: string;
  invoiceId: string;
  subject: string;
  body: string;
  createdAt: string;
}

export async function listOutbox(associationId: string): Promise<SandboxOutboxItem[]> {
  const result = await database.query(
    `SELECT a.id, d.invoice_id, a.after_state->>'subject' AS subject,
            a.after_state->>'body' AS body, a.created_at
     FROM actions a
     JOIN decisions d ON d.id = a.decision_id
     JOIN runs r ON r.id = a.run_id
     WHERE r.association_id = $1 AND a.type = 'draft_request' AND a.status = 'completed'
     ORDER BY a.created_at DESC`,
    [associationId],
  );

  return result.rows.map((row) => ({
    actionId: row.id,
    invoiceId: row.invoice_id,
    subject: row.subject,
    body: row.body,
    createdAt: new Date(row.created_at).toISOString(),
  }));
}
