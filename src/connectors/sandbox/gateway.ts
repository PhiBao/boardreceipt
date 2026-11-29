import { randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type { DecisionReceipt, SandboxAction } from "@/core/contracts";
import { RunCancelledError } from "@/core/runs/controller";
import { getInvoiceState } from "./ledger";

export interface SandboxGatewayOptions {
  delayMs?: number;
}

function mapAction(row: Record<string, unknown>): SandboxAction {
  return {
    id: String(row.id),
    runId: String(row.run_id),
    decisionId: String(row.decision_id),
    type: row.type as SandboxAction["type"],
    idempotencyKey: String(row.idempotency_key),
    status: row.status as SandboxAction["status"],
    beforeState: row.before_state as Record<string, unknown> | undefined,
    afterState: row.after_state as Record<string, unknown> | undefined,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function actionType(decision: DecisionReceipt): SandboxAction["type"] {
  switch (decision.permittedNextAction) {
    case "approve_for_payment":
      if (decision.outcome !== "release") throw new Error("Only a release decision can approve payment.");
      return "approve_for_payment";
    case "hold": return "hold";
    case "request_documents": return "draft_request";
    case "none": return "duplicate_block";
    default: throw new Error("Decision does not permit a sandbox action.");
  }
}

function afterState(decision: DecisionReceipt, type: SandboxAction["type"]): Record<string, unknown> {
  if (type === "draft_request") {
    return {
      invoiceId: decision.invoiceId,
      subject: `Documents needed for invoice ${decision.invoiceId}`,
      body: decision.reason,
    };
  }
  return {
    invoiceId: decision.invoiceId,
    status: type === "approve_for_payment" ? "approved_for_payment" : type === "hold" ? "held" : "blocked",
  };
}

export async function executeSandboxAction(
  runId: string,
  decision: DecisionReceipt,
  signal: AbortSignal,
  options: SandboxGatewayOptions = {},
): Promise<SandboxAction> {
  const ownership = await database.query(
    `SELECT r.association_id, d.invoice_id, i.association_id AS invoice_association_id
     FROM runs r
     JOIN decisions d ON d.run_id=r.id
     JOIN invoices i ON i.id=d.invoice_id
     WHERE r.id=$1 AND d.id=$2`,
    [runId, decision.id],
  );
  const owned = ownership.rows[0];
  if (!owned) throw new Error("Run or decision not found.");
  if (owned.invoice_id !== decision.invoiceId || owned.invoice_association_id !== owned.association_id) {
    throw new Error("Decision does not belong to this run and association.");
  }
  const associationId = String(owned.association_id);

  const type = actionType(decision);
  const idempotencyKey = `${runId}:${decision.id}:${type}`;
  const existing = await database.query(
    "SELECT * FROM actions WHERE run_id = $1 AND idempotency_key = $2",
    [runId, idempotencyKey],
  );
  if (existing.rows[0]) return mapAction(existing.rows[0]);

  const beforeState = { invoiceId: decision.invoiceId, status: await getInvoiceState(decision.invoiceId) };
  const id = randomUUID();
  const createdAt = new Date().toISOString();

  await database.query(
    `INSERT INTO actions (id, run_id, decision_id, type, idempotency_key, status, before_state, created_at)
     VALUES ($1,$2,$3,$4,$5,'pending',$6,$7)`,
    [id, runId, decision.id, type, idempotencyKey, JSON.stringify(beforeState), createdAt],
  );

  const state = afterState(decision, type);
  let finalStatus: "completed" | "cancelled" | "failed" | undefined;
  try {
    if (signal.aborted) throw new RunCancelledError();
    if (options.delayMs) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, options.delayMs);
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new RunCancelledError());
        }, { once: true });
      });
    }
    if (signal.aborted) throw new RunCancelledError();

    const client = await database.connect();
    try {
      await client.query("BEGIN");
      const run = await client.query("SELECT state,cancellation_requested FROM runs WHERE id=$1 FOR UPDATE", [runId]);
      const action = await client.query("SELECT status FROM actions WHERE id=$1 FOR UPDATE", [id]);
      if (run.rows[0]?.cancellation_requested || run.rows[0]?.state === "cancelled" || signal.aborted) {
        await client.query("UPDATE actions SET status='cancelled' WHERE id=$1", [id]);
        finalStatus = "cancelled";
        await client.query("COMMIT");
        throw new RunCancelledError();
      }
      if (action.rows[0]?.status !== "pending") throw new Error("Sandbox action is no longer pending.");
      await client.query("UPDATE actions SET status='completed',after_state=$2 WHERE id=$1", [id, JSON.stringify(state)]);
      finalStatus = "completed";
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (!finalStatus) {
      finalStatus = error instanceof RunCancelledError ? "cancelled" : "failed";
      await database.query("UPDATE actions SET status=$2 WHERE id=$1", [id, finalStatus]);
    }
    if (finalStatus === "cancelled") {
      await appendAuditEvent({
        associationId,
        runId,
        actorType: "agent",
        actorId: "boardreceipt",
        type: "sandbox.action.cancelled",
        inputRefs: [decision.id],
        outputRef: id,
        costMicro: 0,
      }).catch(() => undefined);
    }
    throw error;
  }

  await appendAuditEvent({
    associationId,
    runId,
    actorType: "agent",
    actorId: "boardreceipt",
    type: "sandbox.action.completed",
    inputRefs: [decision.id],
    outputRef: id,
    costMicro: 0,
  });
  return {
    id,
    runId,
    decisionId: decision.id,
    type,
    idempotencyKey,
    status: "completed",
    beforeState,
    afterState: state,
    createdAt,
  };
}
