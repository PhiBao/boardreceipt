import { randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type {
  ApprovalRecord,
  AssociationProfile,
  BidRecord,
  ContractRecord,
  DecisionReceipt,
  InvoiceRecord,
  RunContext,
  VendorRecord,
} from "@/core/contracts";
import { decide } from "@/core/decisions/decide";
import { matchInvoice, type InvoiceMatch } from "@/core/matching/match-invoice";
import { RunCancelledError, RunController } from "@/core/runs/controller";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";

export interface DemoRunResult {
  associationId: string;
  mainRunId: string;
  killRunId: string;
  durationMs: number;
  decisions: { invoiceId: string; outcome: DecisionReceipt["outcome"]; action: string }[];
  kill: { state: string; completedActions: number; cancelledActions: number };
}

export interface DemoRunInput {
  associationId?: string;
  mainRunId?: string;
  killRunId?: string;
}

async function resetRun(runId: string, associationId: string, trigger: string): Promise<void> {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "DELETE FROM actions WHERE run_id=$1 OR decision_id IN (SELECT id FROM decisions WHERE run_id=$1)",
      [runId],
    );
    await client.query("DELETE FROM decisions WHERE run_id=$1", [runId]);
    await client.query("DELETE FROM runs WHERE id=$1", [runId]);
    await client.query(
      `INSERT INTO runs (id,association_id,trigger,state,cost_micro,steps,max_steps,timeout_ms,cancellation_requested)
       VALUES ($1,$2,$3,'observe',0,0,50,90000,false)`,
      [runId, associationId, trigger],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

function controllerFor(context: RunContext): RunController {
  return new RunController(context, {
    audit: appendAuditEvent,
    persist: async (value) => {
      await database.query(
        `UPDATE runs SET state=$2,cost_micro=$3,steps=$4,cancellation_requested=$5,updated_at=$6 WHERE id=$1`,
        [value.id, value.state, value.costMicro, value.steps, value.cancellationRequested, value.updatedAt],
      );
    },
  });
}

async function loadRecords(associationId: string) {
  const associationRow = (await database.query("SELECT * FROM associations WHERE id=$1", [associationId])).rows[0];
  if (!associationRow) throw new Error("Demo association is missing. Run pnpm demo:seed first.");
  const association: AssociationProfile = {
    id: associationRow.id,
    name: associationRow.name,
    jurisdiction: "FL",
    parcelCount: Number(associationRow.parcel_count),
    annualBudgetCents: Number(associationRow.annual_budget_cents),
    governingDocumentIds: [],
    status: "active",
  };
  const vendorRows = await database.query("SELECT * FROM vendors WHERE association_id=$1 ORDER BY id", [associationId]);
  const vendors: VendorRecord[] = vendorRows.rows.map((row) => ({
    id: row.id,
    associationId,
    legalName: row.legal_name,
    domain: row.domain ?? undefined,
    licenseStatus: "unknown",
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
    sourceDocumentId: row.source_document_id,
    sourceAnchor: row.source_anchor,
  }));
  const invoiceRows = await database.query("SELECT * FROM invoices WHERE association_id=$1 ORDER BY id", [associationId]);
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

async function runDemoUnlocked(input: DemoRunInput = {}): Promise<DemoRunResult> {
  const startedAt = Date.now();
  const associationId = input.associationId ?? "cedar-trace-hoa";
  const mainRunId = input.mainRunId ?? "BR-DEMO-001";
  const killRunId = input.killRunId ?? "BR-KILL-001";
  const records = await loadRecords(associationId);
  const orderedInvoices = ["demo-invoice-a", "demo-invoice-b", "demo-invoice-c"]
    .map((id) => records.invoices.find((invoice) => invoice.id === id))
    .filter((invoice): invoice is InvoiceRecord => Boolean(invoice));
  if (orderedInvoices.length !== 3) throw new Error("The three demo invoices are missing. Run pnpm demo:seed first.");

  await resetRun(mainRunId, associationId, "demo-main");
  const createdAt = new Date().toISOString();
  const mainController = controllerFor({
    id: mainRunId,
    associationId,
    trigger: "demo-main",
    state: "observe",
    costMicro: 0,
    steps: 0,
    maxSteps: 50,
    timeoutMs: 90_000,
    cancellationRequested: false,
    createdAt,
    updatedAt: createdAt,
  });
  const matches: InvoiceMatch[] = [];
  const receipts: DecisionReceipt[] = [];
  const outcomes: DemoRunResult["decisions"] = [];

  await mainController.run([
    {
      name: "observe", state: "observe", next: "normalize",
      handler: async () => {
        const result = await database.query("SELECT count(*)::int AS count FROM documents WHERE association_id=$1", [associationId]);
        if (Number(result.rows[0].count) === 0) throw new Error("No demo documents are available.");
      },
    },
    {
      name: "normalize", state: "normalize", next: "match",
      handler: async () => {
        const result = await database.query("SELECT count(*)::int AS count FROM facts WHERE association_id=$1", [associationId]);
        if (Number(result.rows[0].count) === 0) throw new Error("No extracted facts are available.");
      },
    },
    {
      name: "match", state: "match", next: "verify",
      handler: async () => {
        for (const [index, invoice] of orderedInvoices.entries()) {
          matches.push(matchInvoice({
            association: records.association,
            invoice,
            vendors: records.vendors,
            contracts: records.contracts,
            bids: records.bids,
            approvals: records.approvals,
            existingInvoices: orderedInvoices.slice(0, index),
          }));
        }
      },
    },
    {
      name: "verify", state: "verify", next: "decide",
      handler: async () => {
        const result = await database.query("SELECT count(*)::int AS count FROM vendors WHERE association_id=$1", [associationId]);
        if (Number(result.rows[0].count) === 0) throw new Error("Vendor record is missing.");
      },
    },
    {
      name: "decide", state: "decide", next: "act",
      handler: async () => {
        for (const match of matches) {
          const receipt = decide({ decisionId: randomUUID(), runId: mainRunId, match, createdAt: new Date().toISOString() });
          await database.query(
            `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,missing_artifacts,permitted_next_action,created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
            [receipt.id, mainRunId, receipt.invoiceId, receipt.outcome, receipt.reason, JSON.stringify(receipt.evidenceLinks),
              JSON.stringify(receipt.ruleVersions), JSON.stringify(receipt.missingArtifacts), receipt.permittedNextAction, receipt.createdAt],
          );
          receipts.push(receipt);
        }
      },
    },
    {
      name: "act", state: "act", next: "record",
      handler: async () => {
        for (const receipt of receipts) {
          const action = await executeSandboxAction(mainRunId, receipt, mainController.signal);
          outcomes.push({ invoiceId: receipt.invoiceId, outcome: receipt.outcome, action: action.type });
        }
      },
    },
    { name: "record", state: "record", next: "completed", handler: async () => undefined },
  ]);

  await resetRun(killRunId, associationId, "demo-kill");
  const killCreatedAt = new Date().toISOString();
  const killMatch = matchInvoice({
    association: records.association,
    invoice: orderedInvoices[0],
    vendors: records.vendors,
    contracts: records.contracts,
    bids: records.bids,
    approvals: records.approvals,
    existingInvoices: [],
  });
  const killReceipt = decide({ decisionId: randomUUID(), runId: killRunId, match: killMatch, createdAt: killCreatedAt });
  await database.query(
    `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,missing_artifacts,permitted_next_action,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [killReceipt.id, killRunId, killReceipt.invoiceId, killReceipt.outcome, killReceipt.reason, JSON.stringify(killReceipt.evidenceLinks),
      JSON.stringify(killReceipt.ruleVersions), JSON.stringify(killReceipt.missingArtifacts), killReceipt.permittedNextAction, killReceipt.createdAt],
  );
  const killController = controllerFor({
    id: killRunId,
    associationId,
    trigger: "demo-kill",
    state: "act",
    costMicro: 0,
    steps: 0,
    maxSteps: 50,
    timeoutMs: 10_000,
    cancellationRequested: false,
    createdAt: killCreatedAt,
    updatedAt: killCreatedAt,
  });
  await database.query("UPDATE runs SET state='act' WHERE id=$1", [killRunId]);
  const pending = killController.run([{
    name: "act", state: "act", next: "record",
    handler: (signal) => executeSandboxAction(killRunId, killReceipt, signal, { delayMs: 1_000 }),
  }]);
  await new Promise((resolve) => setTimeout(resolve, 50));
  killController.requestCancel();
  await pending.catch((error) => {
    if (!(error instanceof RunCancelledError)) throw error;
  });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const state = await database.query("SELECT state,cancellation_requested FROM runs WHERE id=$1", [killRunId]);
    const actions = await database.query("SELECT status FROM actions WHERE run_id=$1", [killRunId]);
    if (state.rows[0]?.state === "cancelled" && state.rows[0]?.cancellation_requested &&
      actions.rows.length > 0 && actions.rows.every((action) => action.status === "cancelled")) break;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  const killRun = (await database.query("SELECT state FROM runs WHERE id=$1", [killRunId])).rows[0];
  const killActions = await database.query("SELECT status FROM actions WHERE run_id=$1", [killRunId]);
  return {
    associationId,
    mainRunId,
    killRunId,
    durationMs: Date.now() - startedAt,
    decisions: outcomes,
    kill: {
      state: killRun.state,
      completedActions: killActions.rows.filter((action) => action.status === "completed").length,
      cancelledActions: killActions.rows.filter((action) => action.status === "cancelled").length,
    },
  };
}

export async function runDemo(input: DemoRunInput = {}): Promise<DemoRunResult> {
  const lockKey = `boardreceipt-demo:${input.associationId ?? "cedar-trace-hoa"}`;
  for (;;) {
    const client = await database.connect();
    let acquired = false;
    try {
      const result = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS acquired", [lockKey]);
      acquired = result.rows[0]?.acquired === true;
      if (acquired) return await runDemoUnlocked(input);
    } finally {
      if (acquired) await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]).catch(() => undefined);
      client.release();
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}
