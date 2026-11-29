import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type { DecisionReceipt, RunContext } from "@/core/contracts";
import { decide } from "@/core/decisions/decide";
import { matchInvoice } from "@/core/matching/match-invoice";
import { RunCancelledError, RunController } from "@/core/runs/controller";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { enqueueInboxDocument } from "@/core/inbox/store";
import { loadAssociationRecords } from "@/core/pipeline/records";
import { runInboxCycle } from "../../../worker/src/inbox";

export interface DemoRunResult {
  associationId: string;
  mainRunId: string;
  runIds: string[];
  killRunId: string;
  durationMs: number;
  decisions: { invoiceId: string; outcome: DecisionReceipt["outcome"]; action: string }[];
  kill: { state: string; completedActions: number; cancelledActions: number };
}

export interface DemoRunInput {
  associationId?: string;
}

const demoFiles = ["contract.pdf", "bids.pdf", "minutes.pdf", "budget.csv", "invoice-a.pdf", "invoice-b.pdf", "invoice-c.pdf"] as const;

async function resetDemoInbox(associationId: string): Promise<void> {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM inbox_items WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM actions WHERE run_id IN (SELECT id FROM runs WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM decisions WHERE run_id IN (SELECT id FROM runs WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM runs WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM invoice_lines WHERE invoice_id IN (SELECT id FROM invoices WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM invoices WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM contract_clauses WHERE contract_id IN (SELECT id FROM contracts WHERE association_id=$1)", [associationId]);
    await client.query("DELETE FROM contracts WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM bids WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM approvals WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM evidence_links WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM connector_receipts WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM review_tasks WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM vendors WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM facts WHERE association_id=$1", [associationId]);
    await client.query("DELETE FROM documents WHERE association_id=$1", [associationId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function waitForDemoRuns(runIds: string[], timeoutMs = 90_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await runInboxCycle({ signal: new AbortController().signal, limit: 10 });
    const result = await database.query(
      `SELECT count(*)::int AS count FROM inbox_items
       WHERE run_id=ANY($1::text[]) AND status IN ('pending','claimed')`,
      [runIds],
    );
    if (Number(result.rows[0].count) === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("Demo inbox runs did not finish within 90 seconds.");
}

async function runKillProof(associationId: string, invoiceNumber: string, runId: string): Promise<DemoRunResult["kill"]> {
  const records = await loadAssociationRecords(associationId);
  const invoice = records.invoices.find((item) => item.invoiceNumber === invoiceNumber);
  if (!invoice) throw new Error("Kill-switch invoice is missing.");
  const createdAt = new Date().toISOString();
  await database.query(
    `INSERT INTO runs (id,association_id,trigger,state,cost_micro,steps,max_steps,timeout_ms,cancellation_requested)
     VALUES ($1,$2,'demo-kill','act',0,0,50,10000,false)`,
    [runId, associationId],
  );
  const match = matchInvoice({
    association: records.association,
    invoice,
    vendors: records.vendors,
    contracts: records.contracts,
    bids: records.bids,
    approvals: records.approvals,
    existingInvoices: [],
  });
  const receipt = decide({ decisionId: randomUUID(), runId, match, createdAt });
  await database.query(
    `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,missing_artifacts,permitted_next_action,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [receipt.id, runId, receipt.invoiceId, receipt.outcome, receipt.reason, JSON.stringify(receipt.evidenceLinks),
      JSON.stringify(receipt.ruleVersions), JSON.stringify(receipt.missingArtifacts), receipt.permittedNextAction, receipt.createdAt],
  );
  const context: RunContext = {
    id: runId,
    associationId,
    trigger: "demo-kill",
    state: "act",
    costMicro: 0,
    steps: 0,
    maxSteps: 50,
    timeoutMs: 10_000,
    cancellationRequested: false,
    createdAt,
    updatedAt: createdAt,
  };
  const controller = new RunController(context, {
    audit: appendAuditEvent,
    persist: async (value) => {
      await database.query(
        "UPDATE runs SET state=$2,cost_micro=$3,steps=$4,cancellation_requested=$5,updated_at=$6 WHERE id=$1",
        [value.id, value.state, value.costMicro, value.steps, value.cancellationRequested, value.updatedAt],
      );
    },
  });
  const pending = controller.run([{
    name: "act", state: "act", next: "record",
    handler: (signal) => executeSandboxAction(runId, receipt, signal, { delayMs: 1_000 }),
  }]);
  await new Promise((resolve) => setTimeout(resolve, 50));
  controller.requestCancel();
  await pending.catch((error) => {
    if (!(error instanceof RunCancelledError)) throw error;
  });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const state = await database.query("SELECT state,cancellation_requested FROM runs WHERE id=$1", [runId]);
    const actions = await database.query("SELECT status FROM actions WHERE run_id=$1", [runId]);
    if (state.rows[0]?.state === "cancelled" && state.rows[0]?.cancellation_requested &&
      actions.rows.length > 0 && actions.rows.every((action) => action.status === "cancelled")) break;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  const state = (await database.query("SELECT state FROM runs WHERE id=$1", [runId])).rows[0];
  const actions = await database.query("SELECT status FROM actions WHERE run_id=$1", [runId]);
  return {
    state: String(state.state),
    completedActions: actions.rows.filter((action) => action.status === "completed").length,
    cancelledActions: actions.rows.filter((action) => action.status === "cancelled").length,
  };
}

async function enqueueDemoInboxUnlocked(associationId: string): Promise<string[]> {
  const association = await database.query("SELECT id FROM associations WHERE id=$1", [associationId]);
  if (!association.rows[0]) throw new Error("Demo association is missing. Run pnpm demo:seed first.");
  await resetDemoInbox(associationId);
  const directory = path.join(process.cwd(), "fixtures", "demo");
  const runIds: string[] = [];
  for (const fileName of demoFiles) {
    const bytes = await readFile(path.join(directory, fileName));
    const enqueued = await enqueueInboxDocument({
      associationId,
      fileName,
      mimeType: fileName.endsWith(".pdf") ? "application/pdf" : "text/csv",
      bytes: new Uint8Array(bytes),
      sourceKey: `${associationId}/inbox/demo/${fileName}`,
    });
    runIds.push(enqueued.item.runId);
  }
  return runIds;
}

async function runDemoUnlocked(input: DemoRunInput): Promise<DemoRunResult> {
  process.env.DEMO_MODE = "1";
  const startedAt = Date.now();
  const associationId = input.associationId ?? "cedar-trace-hoa";
  const runIds = await enqueueDemoInboxUnlocked(associationId);
  await waitForDemoRuns(runIds);

  const invoiceRunIds = runIds.slice(-3);
  const inboxStates = await database.query(
    "SELECT file_name,status,error FROM inbox_items WHERE run_id=ANY($1::text[]) ORDER BY sequence",
    [invoiceRunIds],
  );
  const unsuccessful = inboxStates.rows.filter((item) => item.status !== "completed");
  if (unsuccessful.length > 0) {
    throw new Error(`Demo inbox runs did not all complete: ${JSON.stringify(unsuccessful)}`);
  }
  const decisions: DemoRunResult["decisions"] = [];
  for (const runId of invoiceRunIds) {
    const result = await database.query(
      `SELECT d.invoice_id,d.outcome,a.type FROM decisions d
       LEFT JOIN actions a ON a.decision_id=d.id WHERE d.run_id=$1`,
      [runId],
    );
    const row = result.rows[0];
    if (!row) throw new Error(`Demo decision is missing for run ${runId}.`);
    decisions.push({ invoiceId: String(row.invoice_id), outcome: row.outcome, action: row.type ? String(row.type) : "none" });
  }
  const killRunId = `demo-kill-${randomUUID()}`;
  const kill = await runKillProof(associationId, "INV-1042", killRunId);
  return {
    associationId,
    mainRunId: invoiceRunIds[0],
    runIds,
    killRunId,
    durationMs: Date.now() - startedAt,
    decisions,
    kill,
  };
}

async function withDemoLock<T>(associationId: string, operation: () => Promise<T>): Promise<T> {
  const lockKey = `boardreceipt-demo:${associationId}`;
  for (;;) {
    const client = await database.connect();
    let acquired = false;
    try {
      const result = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS acquired", [lockKey]);
      acquired = result.rows[0]?.acquired === true;
      if (acquired) return await operation();
    } finally {
      if (acquired) await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]).catch(() => undefined);
      client.release();
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

export async function enqueueDemoInbox(associationId = "cedar-trace-hoa"): Promise<string[]> {
  return withDemoLock(associationId, () => enqueueDemoInboxUnlocked(associationId));
}

export async function runDemo(input: DemoRunInput = {}): Promise<DemoRunResult> {
  const associationId = input.associationId ?? "cedar-trace-hoa";
  return withDemoLock(associationId, () => runDemoUnlocked({ associationId }));
}
