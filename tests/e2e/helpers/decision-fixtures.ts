import { createHash, randomUUID } from "node:crypto";
import { auth } from "@/auth/config";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import type { DecisionReceipt } from "@/core/contracts";

const password = "DecisionReceiptE2E!2026";

function hash(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export async function seedDecisionFixtures() {
  const suffix = `${process.pid}-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const email = `decision-e2e-${suffix}@example.test`;
  const associationId = `decision-e2e-${suffix}`;
  const existing = await database.query('SELECT id FROM "user" WHERE email=$1', [email]);
  const userId = existing.rows[0]?.id ?? (await auth.api.signUpEmail({
    body: { name: "Decision E2E", email, password },
  })).user.id;

  await database.query(
    `INSERT INTO associations (id, name, jurisdiction, parcel_count, annual_budget_cents, status)
     VALUES ($1,'Decision E2E HOA','FL',120,24000000,'active')`,
    [associationId],
  );
  await database.query(
    `INSERT INTO memberships (id, association_id, user_id, role)
     VALUES ($1,$2,$3,'treasurer')`,
    [`membership-${suffix}`, associationId, userId],
  );

  const texts = {
    invoice: "Monthly landscaping $200.00\nEmergency tree removal $800.00\nTotal: $1,000.00",
    contract: "Monthly landscaping is included. Emergency tree removal requires prior board approval. Annual value: $2,400.00.",
    minutes: "The board approved monthly landscaping. No emergency tree removal motion was recorded.",
  };
  const documents = {
    invoice: `doc-invoice-${suffix}`,
    contract: `doc-contract-${suffix}`,
    minutes: `doc-minutes-${suffix}`,
  };
  for (const [kind, text] of Object.entries(texts)) {
    await database.query(
      `INSERT INTO documents (id, association_id, kind, file_name, mime_type, sha256, storage_key, text)
       VALUES ($1,$2,$3,$4,'text/plain',$5,$6,$7)`,
      [documents[kind as keyof typeof documents], associationId, kind, `${kind}.txt`, hash(text), `e2e/${kind}-${suffix}`, text],
    );
  }

  const vendorId = `vendor-${suffix}`;
  await database.query(
    `INSERT INTO vendors (id, association_id, legal_name, license_status, source_evidence_ids)
     VALUES ($1,$2,'Green Landscaping','verified','[]')`,
    [vendorId, associationId],
  );

  const runs: Record<DecisionReceipt["outcome"], string> = { release: "", hold: "", review: "" };
  const definitions: {
    outcome: DecisionReceipt["outcome"];
    state: string;
    reason: string;
    next: DecisionReceipt["permittedNextAction"];
    missing: string[];
    relation: "supports" | "excludes" | "requires";
    source: keyof typeof documents;
    quote: string;
  }[] = [
    {
      outcome: "release",
      state: "completed",
      reason: "The invoice matches the written contract and all required checks passed.",
      next: "approve_for_payment",
      missing: [],
      relation: "supports",
      source: "contract",
      quote: "Monthly landscaping is included.",
    },
    {
      outcome: "hold",
      state: "held",
      reason: "Emergency tree removal is outside the signed scope and lacks board approval.",
      next: "request_documents",
      missing: ["Board approval for emergency tree removal"],
      relation: "excludes",
      source: "contract",
      quote: "Emergency tree removal requires prior board approval.",
    },
    {
      outcome: "review",
      state: "review",
      reason: "The contract value is missing, so the bid threshold cannot be evaluated.",
      next: "review",
      missing: ["Contract annual value"],
      relation: "requires",
      source: "minutes",
      quote: "No emergency tree removal motion was recorded.",
    },
  ];

  for (const definition of definitions) {
    const runId = `run-${definition.outcome}-${suffix}`;
    const invoiceId = `invoice-${definition.outcome}-${suffix}`;
    const decisionId = `decision-${definition.outcome}-${suffix}`;
    runs[definition.outcome] = runId;
    await database.query(
      `INSERT INTO runs (id, association_id, trigger, state, steps, max_steps)
       VALUES ($1,$2,'e2e-decision',$3,8,50)`,
      [runId, associationId, definition.state],
    );
    await database.query(
      `INSERT INTO invoices (id, association_id, vendor_id, invoice_number, issued_at, due_at,
                             total_cents, source_document_id, duplicate_key)
       VALUES ($1,$2,$3,$4,now(),now()+interval '30 days',100000,$5,$6)`,
      [invoiceId, associationId, vendorId, `INV-${definition.outcome}`, documents.invoice, `dup-${definition.outcome}-${suffix}`],
    );
    await database.query(
      `INSERT INTO invoice_lines (id, invoice_id, description, amount_cents, source_anchor)
       VALUES ($1,$2,'Monthly landscaping',20000,$3)`,
      [`line-${definition.outcome}-${suffix}`, invoiceId, JSON.stringify({
        documentId: documents.invoice,
        kind: "line",
        locator: "1",
        quote: "Monthly landscaping $200.00",
      })],
    );
    const receipt: DecisionReceipt = {
      id: decisionId,
      runId,
      invoiceId,
      outcome: definition.outcome,
      reason: definition.reason,
      evidenceLinks: [{
        id: `evidence-${definition.outcome}-${suffix}`,
        source: {
          documentId: documents[definition.source],
          kind: "line",
          locator: "1",
          quote: definition.quote,
        },
        relation: definition.relation,
        ruleId: "florida.720.3055.written_contract",
        ruleVersion: "2026-720.3055",
        note: definition.reason,
      }],
      ruleVersions: ["2026-720.3055", "2026-720.303"],
      missingArtifacts: definition.missing,
      permittedNextAction: definition.next,
      createdAt: new Date().toISOString(),
    };
    await database.query(
      `INSERT INTO decisions (id, run_id, invoice_id, outcome, reason, evidence_links,
                              rule_versions, missing_artifacts, permitted_next_action)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [decisionId, runId, invoiceId, receipt.outcome, receipt.reason, JSON.stringify(receipt.evidenceLinks),
        JSON.stringify(receipt.ruleVersions), JSON.stringify(receipt.missingArtifacts), receipt.permittedNextAction],
    );

    if (definition.outcome !== "review") {
      const type = definition.outcome === "release" ? "approve_for_payment" : "draft_request";
      await database.query(
        `INSERT INTO actions (id, run_id, decision_id, type, idempotency_key, status, before_state, after_state)
         VALUES ($1,$2,$3,$4,$5,'completed',$6,$7)`,
        [`action-${definition.outcome}-${suffix}`, runId, decisionId, type, `${runId}:${decisionId}:${type}`,
          JSON.stringify({ status: "pending" }),
          JSON.stringify(type === "approve_for_payment" ? { status: "approved_for_payment" } : { subject: "Documents needed" })],
      );
    }
    await appendAuditEvent({
      associationId,
      runId,
      actorType: "agent",
      actorId: "boardreceipt-e2e",
      type: "decision.recorded",
      inputRefs: [invoiceId],
      decisionId,
      costMicro: 0,
    });
  }

  return { email, password, associationId, runs };
}

export async function closeDecisionFixtures() {
  // Audit events are append-only. The isolated E2E association is retained so
  // cleanup never weakens or rewrites the hash chain. The Playwright process
  // owns the shared pool lifetime; individual specs must not close it.
}
