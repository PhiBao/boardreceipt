import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "@/db/client";
import { migrateDatabase } from "@/db/migrate";
import { section720303, section7203055 } from "@/core/rules";
import type { OfficialSourceSnapshot } from "@/connectors/keenable/client";
import { runLawMonitorCycle } from "../../worker/src/law-monitor";
import { recoverInterruptedRuns } from "../../worker/src/recover-runs";
import { runWorker } from "../../worker/src/index";

const suffix = `${Date.now()}`;
const associationId = `worker-test-${suffix}`;
const vendorId = `worker-vendor-${suffix}`;
const invoiceId = `worker-invoice-${suffix}`;
const documentId = `worker-doc-${suffix}`;
const changedContent = "Changed official statute fixture.";
const changedHash = createHash("sha256").update(changedContent).digest("hex");
const ruleId = `test.law.change.${suffix}`;
const ruleUrl = `https://example.test/statute/${suffix}`;

function snapshot(url: string): OfficialSourceSnapshot {
  const contentHash = url.includes("720.303")
    ? section720303.snapshotHash
    : url.includes("720.3055")
      ? section7203055.snapshotHash
      : changedHash;
  return {
    url,
    title: "Fixture statute",
    content: contentHash === changedHash ? changedContent : "Unchanged fixture.",
    contentHash,
    fetchedAt: "2026-11-28T00:00:00Z",
    keyless: true,
    usage: null,
  };
}

beforeAll(async () => {
  await migrateDatabase();
  await database.query(
    `INSERT INTO associations (id, name, parcel_count, annual_budget_cents) VALUES ($1,'Worker Test',10,100000)`,
    [associationId],
  );
  await database.query(
    `INSERT INTO vendors (id, association_id, legal_name) VALUES ($1,$2,'Worker Vendor')`,
    [vendorId, associationId],
  );
  await database.query(
    `INSERT INTO documents (id, association_id, kind, file_name, mime_type, sha256, storage_key, text)
     VALUES ($1,$2,'invoice','invoice.txt','text/plain',$3,'test','Monthly service $10.00')`,
    [documentId, associationId, "c".repeat(64)],
  );
  await database.query(
    `INSERT INTO invoices (id, association_id, vendor_id, invoice_number, issued_at, due_at, total_cents, source_document_id, duplicate_key)
     VALUES ($1,$2,$3,'WORKER-1',now(),now(),1000,$4,$5)`,
    [invoiceId, associationId, vendorId, documentId, `worker-dup-${suffix}`],
  );
  await database.query(
    `INSERT INTO rules (id, jurisdiction, source_url, source_snapshot_hash, version, description, parameters, active)
     VALUES ($1,'FL',$2,$3,'test:v1','Worker fixture',$4,true)`,
    [ruleId, ruleUrl, "d".repeat(64), {}],
  );
});

afterAll(async () => {
  await database.end();
});

describe("law monitor worker", () => {
  it("invalidates a changed rule, snapshots the source, and creates a review task", async () => {
    const pastRun = `worker-past-${suffix}`;
    const pastDecision = `worker-past-decision-${suffix}`;
    await database.query(`INSERT INTO runs (id, association_id, trigger, state) VALUES ($1,$2,'worker-past','completed')`, [pastRun, associationId]);
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions, permitted_next_action)
       VALUES ($1,$2,$3,'hold','Past receipt remains unchanged',$4,'["test:v1"]','request_documents')`,
      [pastDecision, pastRun, invoiceId, JSON.stringify([{
        id: "past-evidence",
        source: { documentId, kind: "line", locator: "1", quote: "Monthly service $10.00" },
        relation: "requires",
      }])],
    );

    const result = await runLawMonitorCycle({ signal: new AbortController().signal, fetchSnapshot: async (url) => snapshot(url) });
    expect(result.errors).toEqual([]);
    expect(result.changedRules).toBeGreaterThanOrEqual(1);
    const rule = await database.query("SELECT active FROM rules WHERE id=$1 AND version='test:v1'", [ruleId]);
    expect(rule.rows[0].active).toBe(false);
    const task = await database.query(
      `SELECT status, observed_hash FROM review_tasks
       WHERE association_id=$1 AND rule_id=$2 AND rule_version='test:v1'`,
      [associationId, ruleId],
    );
    expect(task.rows[0]).toMatchObject({ status: "open", observed_hash: changedHash });
    const source = await database.query(
      "SELECT sha256, text FROM documents WHERE association_id=$1 AND kind='statute' AND sha256=$2",
      [associationId, changedHash],
    );
    expect(source.rows[0].text).toBe(changedContent);
    const past = await database.query("SELECT reason, rule_versions FROM decisions WHERE id=$1", [pastDecision]);
    expect(past.rows[0].reason).toBe("Past receipt remains unchanged");
    expect(past.rows[0].rule_versions).toEqual(["test:v1"]);
    const audit = await database.query(
      `SELECT count(*)::int AS count FROM audit_events
       WHERE association_id=$1 AND type='law.source.changed' AND input_refs @> $2::jsonb`,
      [associationId, JSON.stringify([ruleId])],
    );
    expect(audit.rows[0].count).toBe(1);

    const repeated = await runLawMonitorCycle({ signal: new AbortController().signal, fetchSnapshot: async (url) => snapshot(url) });
    const tasks = await database.query("SELECT count(*)::int AS count FROM review_tasks WHERE association_id=$1 AND rule_id=$2", [associationId, ruleId]);
    expect(tasks.rows[0].count).toBe(1);
    expect(repeated.reviewTasks).toBe(0);
  });

  it("resumes an interrupted action idempotently and sends early runs to review", async () => {
    const actionRun = `worker-action-${suffix}`;
    const reviewRun = `worker-review-${suffix}`;
    const decisionId = `worker-decision-${suffix}`;
    const evidenceLinks = [{
      id: "worker-evidence",
      source: { documentId, kind: "line", locator: "1", quote: "Monthly service $10.00" },
      relation: "supports" as const,
    }];
    for (const [runId, state] of [[actionRun, "act"], [reviewRun, "normalize"]] as const) {
      await database.query(
        `INSERT INTO runs (id, association_id, trigger, state, updated_at)
         VALUES ($1,$2,'worker-recovery',$3,now()-interval '20 minutes')`,
        [runId, associationId, state],
      );
    }
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links, rule_versions, permitted_next_action)
       VALUES ($1,$2,$3,'release','Supported invoice',$4,'["test:v1"]','approve_for_payment')`,
      [decisionId, actionRun, invoiceId, JSON.stringify(evidenceLinks)],
    );

    const first = await recoverInterruptedRuns({ signal: new AbortController().signal, olderThanMs: 1_000, associationId });
    expect(first.failed).toEqual([]);
    expect(first.recovered).toEqual(expect.arrayContaining([actionRun, reviewRun]));
    const states = await database.query("SELECT id, state FROM runs WHERE id=ANY($1::text[])", [[actionRun, reviewRun]]);
    expect(states.rows.find((row) => row.id === actionRun).state).toBe("completed");
    expect(states.rows.find((row) => row.id === reviewRun).state).toBe("review");
    const actions = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1", [actionRun]);
    expect(actions.rows[0].count).toBe(1);

    const second = await recoverInterruptedRuns({ signal: new AbortController().signal, olderThanMs: 1_000, associationId });
    expect(second.recovered).toEqual([]);
    const repeatedActions = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1", [actionRun]);
    expect(repeatedActions.rows[0].count).toBe(1);
  });

  it("exits cleanly when stopped", async () => {
    const controller = new AbortController();
    controller.abort();
    const errors: string[] = [];
    await expect(runWorker({ signal: controller.signal, onError: (message) => errors.push(message) })).resolves.toBeUndefined();
    expect(errors).toEqual([]);
  });
});
