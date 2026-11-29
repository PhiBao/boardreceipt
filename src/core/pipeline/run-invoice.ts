import { randomUUID } from "node:crypto";
import { database } from "@/db/client";
import type { InboxItem } from "@/core/inbox/store";
import type { DecisionReceipt, RunContext } from "@/core/contracts";
import { decide } from "@/core/decisions/decide";
import { matchInvoice, type InvoiceMatch } from "@/core/matching/match-invoice";
import { RunCancelledError } from "@/core/runs/controller";
import { watchRunCancellation } from "@/core/runs/cancel";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { appendAuditEvent } from "@/core/audit/log";
import { withToolAudit } from "@/core/audit/tools";
import { createPipelineController } from "./controller";
import { normalizeDocument, observeInboxDocument, type NormalizedDocument } from "./normalize";
import { loadAssociationRecords } from "./records";
import { verifyPipelineEvidence } from "./verify";

export interface InvoicePipelineResult {
  runId: string;
  documentId: string;
  outcome: DecisionReceipt["outcome"] | "recorded";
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
  inboxItem: InboxItem;
  signal?: AbortSignal;
  verify?: typeof verifyPipelineEvidence;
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
  const stopWatchingCancellation = watchRunCancellation(controller);
  const onAbort = () => { void controller.requestCancel().catch(() => undefined); };
  if (input.signal?.aborted) onAbort();
  else input.signal?.addEventListener("abort", onAbort, { once: true });

  try {
    let normalized: NormalizedDocument | undefined;
    await controller.run([{
      name: "observe", state: "observe", next: "normalize",
      handler: async (signal) => {
        normalized = await observeInboxDocument({
          associationId: input.associationId,
          runId: input.runId,
          inboxItem: input.inboxItem,
          signal,
        });
      },
    }], { complete: false });
    if (!normalized) throw new Error("Document observation did not produce a record.");
    const observed = normalized;
    const documentKind = observed.document.kind;
    if (observed.quarantined) {
      await controller.transition("review");
      return { runId: input.runId, documentId: observed.document.id, outcome: "review", action: null };
    }
    if (observed.hoaRelevant && observed.confidence < 0.7) {
      await controller.transition("review");
      return { runId: input.runId, documentId: observed.document.id, outcome: "review", action: null };
    }

    let missing: string[] = [];
    await controller.run([{
      name: "normalize", state: "normalize", next: "match",
      handler: async (signal) => {
        if (documentKind === "other") return;
        const result = await normalizeDocument({
          associationId: input.associationId,
          runId: input.runId,
          document: observed.document,
          signal,
        });
        if (!result.ok) missing = result.missing;
      },
    }], { complete: false });

    if (missing.length > 0) {
      await controller.transition("review");
      return { runId: input.runId, documentId: observed.document.id, outcome: "review", action: null };
    }
    if (documentKind !== "invoice") {
      await controller.transition("completed");
      return { runId: input.runId, documentId: observed.document.id, outcome: "recorded", action: null };
    }

    const records = await loadAssociationRecords(input.associationId);
    const orderedInvoices = [...records.invoices].sort((left, right) => left.issuedAt.localeCompare(right.issuedAt));
    const invoiceIndex = orderedInvoices.findIndex((invoice) => invoice.sourceDocumentId === normalized?.document.id);
    const invoice = orderedInvoices[invoiceIndex];
    if (!invoice) {
      await controller.transition("review");
      return { runId: input.runId, documentId: normalized.document.id, outcome: "review", action: null };
    }
    let match: InvoiceMatch | undefined;
    let receipt: DecisionReceipt | undefined;
    let verificationMissing: string[] = [];
    await controller.run([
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
        handler: async (signal) => {
          const vendorRow = await database.query(
            "SELECT legal_name,domain FROM vendors WHERE id=$1 AND association_id=$2",
            [invoice.vendorId, input.associationId],
          );
          if (!vendorRow.rows[0]) throw new Error("Vendor record is missing.");
          const verified = await withToolAudit({
            associationId: input.associationId,
            runId: input.runId,
            tool: "pipeline.verify",
            args: { vendorId: invoice.vendorId },
            signal,
            work: async () => {
              const result = await (input.verify ?? verifyPipelineEvidence)({
                associationId: input.associationId,
                runId: input.runId,
                vendorId: invoice.vendorId,
                legalName: String(vendorRow.rows[0].legal_name),
                domain: vendorRow.rows[0].domain ? String(vendorRow.rows[0].domain) : undefined,
                signal,
              });
              return {
                ...result,
                costStatus: "unknown" as const,
                summary: `Verification finished in ${result.mode} mode; ok=${result.ok}.`,
                mode: process.env.DEMO_MODE === "1" ? "demo" as const : result.mode === "replay" ? "replay" as const : "live" as const,
              };
            },
          });
          if (!verified.ok) verificationMissing = verified.missing;
        },
      },
    ], { complete: false });
    if (verificationMissing.length > 0) {
      await controller.transition("review");
      return { runId: input.runId, documentId: observed.document.id, outcome: "review", action: null };
    }
    await controller.run([{
      name: "decide", state: "decide", next: "act",
      handler: async () => {
        if (!match) throw new Error("Match result is missing.");
        receipt = decide({ decisionId: randomUUID(), runId: input.runId, match, createdAt: new Date().toISOString() });
        await persistDecision(receipt);
        await appendAuditEvent({
          associationId: input.associationId,
          runId: input.runId,
          actorType: "agent",
          actorId: "boardreceipt",
          type: "decision.recorded",
          inputRefs: [receipt.invoiceId],
          decisionId: receipt.id,
          outputRef: receipt.id,
          costMicro: 0,
          metadata: {
            outcome: receipt.outcome,
            reason: receipt.reason,
            ruleVersions: receipt.ruleVersions,
            missingArtifacts: receipt.missingArtifacts,
            permittedNextAction: receipt.permittedNextAction,
          },
        });
      },
    }], { complete: false });
    if (!receipt) throw new Error("Decision receipt was not produced.");
    if (receipt.outcome === "review") {
      await controller.transition("review");
      return { runId: input.runId, documentId: normalized.document.id, outcome: "review", action: null };
    }
    await controller.run([
      {
        name: "act", state: "act", next: "record",
        handler: async (signal) => {
          if (!receipt) throw new Error("Decision receipt is missing.");
          const decision = receipt;
          await withToolAudit({
            associationId: input.associationId,
            runId: input.runId,
            tool: "sandbox.action",
            args: { decisionId: decision.id, invoiceId: decision.invoiceId },
            signal,
            mode: "live",
            work: async () => {
              const action = await executeSandboxAction(input.runId, decision, signal);
              return {
                receiptId: action.id,
                costMicro: 0,
                costStatus: "not-applicable" as const,
                summary: `Sandbox action ${action.type} finished with status ${action.status}.`,
                mode: "live" as const,
              };
            },
          });
        },
      },
      { name: "record", state: "record", next: "completed", handler: async () => undefined },
    ]);
    const action = await database.query("SELECT type FROM actions WHERE decision_id=$1", [receipt.id]);
    return { runId: input.runId, documentId: normalized.document.id, outcome: receipt.outcome, action: action.rows[0]?.type ?? null };
  } catch (error) {
    if (error instanceof RunCancelledError) throw error;
    throw error;
  } finally {
    stopWatchingCancellation();
    input.signal?.removeEventListener("abort", onAbort);
  }
}
