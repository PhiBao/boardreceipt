import { database } from "@/db/client";
import { verifyAuditChain } from "@/core/audit/verify";

export async function exportRunTrace(input: { associationId: string; runId: string }) {
  const run = await database.query("SELECT * FROM runs WHERE id=$1 AND association_id=$2", [input.runId, input.associationId]);
  const row = run.rows[0];
  if (!row) throw new Error("Run not found.");
  const [documents, facts, receipts, decisions, actions, audit] = await Promise.all([
    database.query(
      `SELECT d.id,d.kind,d.file_name,d.mime_type,d.sha256,d.received_at,d.source_url
       FROM documents d JOIN inbox_items i ON i.document_id=d.id WHERE i.run_id=$1 ORDER BY d.received_at,d.id`,
      [input.runId],
    ),
    database.query(
      `SELECT f.id,f.document_id,f.type,f.payload,f.anchors,f.confidence,f.extractor_version
       FROM facts f JOIN inbox_items i ON i.document_id=f.document_id WHERE i.run_id=$1 ORDER BY f.created_at,f.id`,
      [input.runId],
    ),
    database.query(
      `SELECT id,provider,call_id,cost_micro,status,occurred_at,metadata FROM connector_receipts
       WHERE run_id=$1 ORDER BY occurred_at,id`,
      [input.runId],
    ),
    database.query("SELECT * FROM decisions WHERE run_id=$1 ORDER BY created_at,id", [input.runId]),
    database.query("SELECT * FROM actions WHERE run_id=$1 ORDER BY created_at,id", [input.runId]),
    database.query(
      `SELECT id,type,occurred_at,actor_type,actor_id,input_refs,decision_id,tool,output_ref,cost_micro,metadata,previous_hash,hash
       FROM audit_events WHERE run_id=$1 ORDER BY occurred_at,id`,
      [input.runId],
    ),
  ]);
  const knownToolCostMicro = receipts.rows.reduce((sum, receipt) => sum + Number(receipt.cost_micro ?? 0), 0);
  const unknownCostCalls = audit.rows.filter((event) =>
    event.type === "tool.returned" && event.metadata?.costStatus === "unknown"
  ).length;
  const auditChain = await verifyAuditChain(input.associationId);

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    run: {
      id: row.id,
      associationId: row.association_id,
      trigger: row.trigger,
      state: row.state,
      costMicro: Number(row.cost_micro),
      steps: Number(row.steps),
      maxSteps: Number(row.max_steps),
      timeoutMs: Number(row.timeout_ms),
      cancellationRequested: row.cancellation_requested,
      cancellationActor: row.cancellation_actor ?? undefined,
      cancellationReason: row.cancellation_reason ?? undefined,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    },
    documents: documents.rows,
    extractedFacts: facts.rows,
    toolReceipts: receipts.rows,
    decisions: decisions.rows,
    sandboxActions: actions.rows,
    auditEvents: audit.rows,
    costSummary: {
      runCostMicro: Number(row.cost_micro),
      knownToolCostMicro,
      totalKnownCostMicro: Number(row.cost_micro) + knownToolCostMicro,
      unknownCostCalls,
      note: "Provider usage without an approved rate card is exported as unknown cost, never fabricated zero.",
    },
    auditChain: {
      scope: "association",
      verification: auditChain,
    },
  };
}
