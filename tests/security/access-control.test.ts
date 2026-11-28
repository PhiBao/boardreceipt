import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { assertAssociationAccess, assertRole, can } from "@/auth/permissions";
import type { DecisionReceipt } from "@/core/contracts";
import { executeSandboxAction } from "@/connectors/sandbox/gateway";
import { RunController, RunLimitError } from "@/core/runs/controller";

const suffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
const associationA = `security-a-${suffix}`;
const associationB = `security-b-${suffix}`;
const runA = `security-run-a-${suffix}`;
const runB = `security-run-b-${suffix}`;
const decisionA = `security-decision-a-${suffix}`;
const decisionB = `security-decision-b-${suffix}`;

function receipt(id: string, runId: string, invoiceId: string): DecisionReceipt {
  return {
    id,
    runId,
    invoiceId,
    outcome: "release",
    reason: "Security fixture.",
    evidenceLinks: [{
      id: `evidence-${id}`,
      source: { documentId: "security-doc", kind: "line", locator: "1", quote: "Fixture" },
      relation: "supports",
    }],
    ruleVersions: ["security:v1"],
    missingArtifacts: [],
    permittedNextAction: "approve_for_payment",
    createdAt: new Date().toISOString(),
  };
}

beforeAll(async () => {
  await migrateDatabase();
  for (const associationId of [associationA, associationB]) {
    await database.query(
      `INSERT INTO associations (id, name, parcel_count, annual_budget_cents) VALUES ($1,$2,10,100000)`,
      [associationId, associationId],
    );
    const vendorId = `vendor-${associationId}`;
    const documentId = `doc-${associationId}`;
    const invoiceId = `invoice-${associationId}`;
    const runId = associationId === associationA ? runA : runB;
    const decisionId = associationId === associationA ? decisionA : decisionB;
    await database.query(`INSERT INTO vendors (id, association_id, legal_name) VALUES ($1,$2,'Security Vendor')`, [vendorId, associationId]);
    await database.query(
      `INSERT INTO documents (id, association_id, kind, file_name, mime_type, sha256, storage_key)
       VALUES ($1,$2,'invoice','invoice.txt','text/plain',$3,'security')`,
      [documentId, associationId, "a".repeat(64)],
    );
    await database.query(
      `INSERT INTO invoices (id, association_id, vendor_id, invoice_number, issued_at, due_at, total_cents, source_document_id, duplicate_key)
       VALUES ($1,$2,$3,'SEC-1',now(),now(),100,$4,$5)`,
      [invoiceId, associationId, vendorId, documentId, `dup-${associationId}`],
    );
    await database.query(`INSERT INTO runs (id, association_id, trigger, state) VALUES ($1,$2,'security','act')`, [runId, associationId]);
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions, permitted_next_action)
       VALUES ($1,$2,$3,'release','Security fixture','[]','["security:v1"]','approve_for_payment')`,
      [decisionId, runId, invoiceId],
    );
  }
});

afterAll(async () => {
  await database.end();
});

describe("security access controls", () => {
  it("denies cross-association access and viewer escalation", () => {
    expect(() => assertAssociationAccess(associationA, associationB)).toThrow("Association access denied");
    expect(can("viewer", "treasurer")).toBe(false);
    expect(() => assertRole("viewer", "treasurer")).toThrow("cannot perform");
  });

  it("rejects a decision from another association before any sandbox mutation", async () => {
    const foreign = receipt(decisionB, runB, `invoice-${associationB}`);
    await expect(executeSandboxAction(runA, foreign, new AbortController().signal)).rejects.toThrow(/not found|does not belong/);
    const actions = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1 OR decision_id=$2", [runA, decisionB]);
    expect(actions.rows[0].count).toBe(0);
  });

  it("blocks a release action when the receipt outcome is hold", async () => {
    const held = { ...receipt(decisionA, runA, `invoice-${associationA}`), outcome: "hold" as const };
    await expect(executeSandboxAction(runA, held, new AbortController().signal)).rejects.toThrow("Only a release");
    const actions = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1", [runA]);
    expect(actions.rows[0].count).toBe(0);
  });

  it("enforces cost and step caps before invoking a step handler", async () => {
    let called = false;
    const controller = new RunController({
      id: "security-run",
      associationId: associationA,
      trigger: "security",
      state: "observe",
      costMicro: 0,
      steps: 0,
      maxSteps: 1,
      timeoutMs: 1_000,
      cancellationRequested: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { maxCostMicro: 100, audit: async () => { throw new Error("Audit must not run before the cost cap."); } });
    await expect(controller.executeStep({
      name: "expensive",
      state: "observe",
      next: "normalize",
      costMicro: 101,
      handler: async () => { called = true; },
    })).rejects.toBeInstanceOf(RunLimitError);
    expect(called).toBe(false);
  });
});
