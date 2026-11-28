import { database } from "@/db/client";

export type SandboxInvoiceState = "pending" | "approved_for_payment" | "held" | "blocked";

export async function getInvoiceState(invoiceId: string): Promise<SandboxInvoiceState> {
  const result = await database.query(
    `SELECT a.type, a.status
     FROM actions a
     JOIN decisions d ON d.id = a.decision_id
     WHERE d.invoice_id = $1 AND a.status = 'completed'
     ORDER BY a.created_at DESC
     LIMIT 1`,
    [invoiceId],
  );
  const type = result.rows[0]?.type;
  if (type === "approve_for_payment") return "approved_for_payment";
  if (type === "hold") return "held";
  if (type === "duplicate_block") return "blocked";
  return "pending";
}
