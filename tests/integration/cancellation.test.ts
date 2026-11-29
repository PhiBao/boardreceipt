import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { claimInboxBatch, enqueueInboxDocument, finishInboxItem } from "@/core/inbox/store";
import { createPipelineController } from "@/core/pipeline/controller";
import {
  requestAssociationStop,
  requestRunCancellation,
  resumeAssociationInbox,
  watchRunCancellation,
} from "@/core/runs/cancel";
import { RunCancelledError } from "@/core/runs/controller";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { runInvoicePipeline } from "@/core/pipeline/run-invoice";
import type { DecisionReceipt, RunContext } from "@/core/contracts";

const associationId = `cancellation-test-${randomUUID().slice(0, 8)}`;
const vendorId = `cancellation-vendor-${randomUUID().slice(0, 8)}`;
const documentId = `cancellation-document-${randomUUID().slice(0, 8)}`;
const invoiceId = `cancellation-invoice-${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  process.env.DEMO_MODE = "1";
  await migrateDatabase();
  await database.query(
    "INSERT INTO associations (id,name,parcel_count,annual_budget_cents) VALUES ($1,'Cancellation Test HOA',100,1000000)",
    [associationId],
  );
  await database.query("INSERT INTO vendors (id,association_id,legal_name) VALUES ($1,$2,'Cancel Vendor')", [vendorId, associationId]);
  await database.query(
    `INSERT INTO documents (id,association_id,kind,file_name,mime_type,sha256,storage_key,text)
     VALUES ($1,$2,'invoice','invoice.txt','text/plain',$3,'cancel','Monthly service $10.00')`,
    [documentId, associationId, "c".repeat(64)],
  );
  await database.query(
    `INSERT INTO invoices (id,association_id,vendor_id,invoice_number,issued_at,due_at,total_cents,source_document_id,duplicate_key)
     VALUES ($1,$2,$3,'CANCEL-1',now(),now(),1000,$4,$5)`,
    [invoiceId, associationId, vendorId, documentId, `cancel-${invoiceId}`],
  );
});

afterAll(async () => {
  // Audit rows are append-only, so the isolated association is retained.
  await database.end();
});

describe("cross-process cancellation", () => {
  it("aborts a slowed controller within one second from a database STOP", async () => {
    const runId = `cancel-controller-${randomUUID()}`;
    const now = new Date().toISOString();
    await database.query("INSERT INTO runs (id,association_id,trigger,state) VALUES ($1,$2,'cancel-test','observe')", [runId, associationId]);
    const context: RunContext = {
      id: runId, associationId, trigger: "cancel-test", state: "observe", costMicro: 0, steps: 0,
      maxSteps: 10, timeoutMs: 10_000, cancellationRequested: false, createdAt: now, updatedAt: now,
    };
    const controller = createPipelineController(context);
    const stopWatching = watchRunCancellation(controller);
    let laterStep = false;
    const pending = controller.run([
      { name: "verify", state: "observe", next: "normalize", handler: async () => new Promise((resolve) => setTimeout(resolve, 5_000)) },
      { name: "act", state: "normalize", next: "completed", handler: async () => { laterStep = true; } },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 50));
    const started = Date.now();
    const cancelled = expect(pending).rejects.toBeInstanceOf(RunCancelledError);
    await requestRunCancellation({ associationId, runId, actorId: "treasurer-test", reason: "integration STOP" });
    await cancelled;
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(laterStep).toBe(false);
    const run = await database.query("SELECT state,cancellation_actor FROM runs WHERE id=$1", [runId]);
    expect(run.rows[0]).toMatchObject({ state: "cancelled", cancellation_actor: "treasurer-test" });
    stopWatching();
  });

  it("cancels the real pipeline during a slowed VERIFY", async () => {
    const enqueued = await enqueueInboxDocument({
      associationId,
      fileName: "slow-verify.txt",
      mimeType: "text/plain",
      bytes: new TextEncoder().encode([
        "Vendor: Cancel Vendor",
        "Invoice No: SLOW-VERIFY",
        "Issued: November 5, 2026",
        "Due: December 5, 2026",
        "Monthly service $10.00",
        "Total: $10.00",
      ].join("\n")),
    });
    const pending = runInvoicePipeline({
      associationId,
      runId: enqueued.item.runId,
      inboxItem: enqueued.item,
      verify: async () => new Promise(() => undefined),
    });
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const run = await database.query("SELECT state FROM runs WHERE id=$1", [enqueued.item.runId]);
      if (run.rows[0]?.state === "verify") break;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    const started = Date.now();
    const cancelled = expect(pending).rejects.toBeInstanceOf(RunCancelledError);
    await requestRunCancellation({ associationId, runId: enqueued.item.runId, actorId: "treasurer-test" });
    await cancelled;
    expect(Date.now() - started).toBeLessThan(1_000);
    const actions = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1", [enqueued.item.runId]);
    expect(actions.rows[0].count).toBe(0);
  });

  it("cancels a pending sandbox action without completing it", async () => {
    const runId = `cancel-action-${randomUUID()}`;
    const decisionId = `cancel-decision-${randomUUID()}`;
    await database.query("INSERT INTO runs (id,association_id,trigger,state) VALUES ($1,$2,'cancel-test','act')", [runId, associationId]);
    const receipt: DecisionReceipt = {
      id: decisionId, runId, invoiceId, outcome: "release", reason: "Cancellation fixture",
      evidenceLinks: [{ id: "evidence", source: { documentId, kind: "line", locator: "1", quote: "Monthly service $10.00" }, relation: "supports" }],
      ruleVersions: ["fixture"], missingArtifacts: [], permittedNextAction: "approve_for_payment", createdAt: new Date().toISOString(),
    };
    await database.query(
      `INSERT INTO decisions (id,run_id,invoice_id,outcome,reason,evidence_links,rule_versions,permitted_next_action)
       VALUES ($1,$2,$3,'release','Cancellation fixture',$4,'["fixture"]','approve_for_payment')`,
      [decisionId, runId, invoiceId, JSON.stringify(receipt.evidenceLinks)],
    );
    const controller = new AbortController();
    const pending = executeSandboxAction(runId, receipt, controller.signal, { delayMs: 1_000 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const cancelled = expect(pending).rejects.toBeInstanceOf(RunCancelledError);
    await requestRunCancellation({ associationId, runId, actorId: "treasurer-test" });
    controller.abort();
    await cancelled;
    const actions = await database.query("SELECT status FROM actions WHERE run_id=$1", [runId]);
    expect(actions.rows).toEqual([{ status: "cancelled" }]);
  });

  it("pauses intake with Stop everything and resumes it explicitly", async () => {
    const enqueued = await enqueueInboxDocument({
      associationId,
      fileName: "pause.txt",
      mimeType: "text/plain",
      bytes: new TextEncoder().encode("Out of scope pause fixture."),
    });
    const stopped = await requestAssociationStop({ associationId, actorId: "treasurer-test" });
    expect(stopped.some((summary) => summary.runId === enqueued.item.runId)).toBe(true);
    const pausedClaim = await claimInboxBatch(20);
    expect(pausedClaim.some((item) => item.id === enqueued.item.id)).toBe(false);
    await resumeAssociationInbox({ associationId, actorId: "treasurer-test" });
    const resumedClaim = await claimInboxBatch(20);
    const claimed = resumedClaim.find((item) => item.id === enqueued.item.id);
    expect(claimed).toBeTruthy();
    if (claimed) await finishInboxItem({ id: claimed.id, status: "completed" });
  });
});
