import { randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type { DecisionReceipt, RunContext } from "@/core/contracts";
import { decide } from "@/core/decisions/decide";
import { matchInvoice, type InvoiceMatch } from "@/core/matching/match-invoice";
import { RunCancelledError } from "@/core/runs/controller";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { createPipelineController } from "./controller";
import { loadAssociationRecords } from "./records";

export interface InvoicePipelineResult {
  runId: string;
  documentId: string;
  outcome: DecisionReceipt["outcome"];
  action: string | null;
}

async function persistDecision(receipt: DecisionReceipt): Promise<void> {
  await database.query(
    `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,missing_artifacts,permitted_next_action,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [receipt.id, receipt.runId, receipt.invoiceId, receipt.outcome, receipt.reason, JSON.stringify(receipt.evidenceLinks),
      JSON.stringify(receipt.ruleVersions), JSON.stringify(receipt.missingArtifacts), receipt.permittedNextAction, receipt.createdAt],
  );
}

export async function runInvoicePipeline(input: {
  associationId: string;
  runId: string;
  documentId: string;
  signal?: AbortSignal;
}): Promise<InvoicePipelineResult> {
  const run = await database.query("SELECT * FROM runs WHERE id=$1 AND association_id=$2", [input.runId, input.associationId]);
  const row = run.rows[0];
  if (!row) throw new Error("Inbox run was not found.");
  const context: RunContext = {
    id: row.id,
    associationId: row.association_id,
    trigger: row.trigger,
    state: row.state,
    costMicro: Number(row.cost_micro),
    steps: Number(row.steps),
    maxSteps: Number(row.max_steps),
    timeoutMs: Number(row.timeout_ms),
    cancellationRequested: row.cancellation_requested,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
  const controller = createPipelineController(context);
  const onAbort = () => controller.requestCancel();
  if (input.signal?.aborted) onAbort();
  else input.signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const records = await loadAssociationRecords(input.associationId);
    const orderedInvoices = [...records.invoices].sort((left, right) =>
      left.issuedAt.localeCompare(right.issuedAt) || left.id.localeCompare(right.id));
    const invoiceIndex = orderedInvoices.findIndex((invoice) => invoice.sourceDocumentId === input.documentId);
    const invoice = orderedInvoices[invoiceIndex];
    if (!invoice) {
      await controller.transition("review");
      await appendAuditEvent({
        associationId: input.associationId,
        runId: input.runId,
        actorType: "agent",
        actorId: "boardreceipt",
        type: "pipeline.review",
        inputRefs: [input.documentId],
        outputRef: "invoice record not available",
        costMicro: 0,
      });
      return { runId: input.runId, documentId: input.documentId, outcome: "review", action: null };
    }

    let match: InvoiceMatch | undefined;
    let receipt: DecisionReceipt | undefined;
    await controller.run([
      {
        name: "observe", state: "observe", next: "normalize",
        handler: async () => {
          const result = await database.query("SELECT id FROM documents WHERE id=$1 AND association_id=$2", [input.documentId, input.associationId]);
          if (!result.rows[0]) throw new Error("Inbox document is missing.");
        },
      },
      {
        name: "normalize", state: "normalize", next: "match",
        handler: async () => {
          const result = await database.query("SELECT count(*)::int AS count FROM facts WHERE document_id=$1", [input.documentId]);
          if (Number(result.rows[0].count) === 0) throw new Error("No extracted facts are available.");
        },
      },
      {
        name: "match", state: "match", next: "verify",
        handler: async () => {
          match = matchInvoice({
            association: records.association,
            invoice,
            vendors: records.vendors,
            contracts: records.contracts,
            bids: records.bids,
            approvals: records.approvals,
            existingInvoices: orderedInvoices.slice(0, invoiceIndex),
          });
        },
      },
      {
        name: "verify", state: "verify", next: "decide",
        handler: async () => {
          const result = await database.query("SELECT id FROM vendors WHERE id=$1 AND association_id=$2", [invoice.vendorId, input.associationId]);
          if (!result.rows[0]) throw new Error("Vendor record is missing.");
        },
      },
      {
        name: "decide", state: "decide", next: "act",
        handler: async () => {
          if (!match) throw new Error("Match result is missing.");
          receipt = decide({ decisionId: randomUUID(), runId: input.runId, match, createdAt: new Date().toISOString() });
          await persistDecision(receipt);
        },
      },
    ], { complete: false });
    if (!receipt) throw new Error("Decision receipt was not produced.");
    if (receipt.outcome === "review") {
      await controller.transition("review");
      return { runId: input.runId, documentId: input.documentId, outcome: "review", action: null };
    }
    await controller.run([
      {
        name: "act", state: "act", next: "record",
        handler: async (signal) => {
          if (!receipt) throw new Error("Decision receipt is missing.");
          await executeSandboxAction(input.runId, receipt, signal);
        },
      },
      { name: "record", state: "record", next: "completed", handler: async () => undefined },
    ]);
    const action = await database.query("SELECT type FROM actions WHERE decision_id=$1", [receipt.id]);
    return { runId: input.runId, documentId: input.documentId, outcome: receipt.outcome, action: action.rows[0]?.type ?? null };
  } catch (error) {
    if (error instanceof RunCancelledError) throw error;
    throw error;
  } finally {
    input.signal?.removeEventListener("abort", onAbort);
  }
}
