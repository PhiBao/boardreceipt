import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { withToolAudit } from "@/core/audit/tools";
import type { EvidenceDocument, ExtractedFact, SourceAnchor } from "@/core/contracts";
import { classifyDocument } from "@/ai/classify";
import { demoExtract } from "@/ai/demo-extractor";
import { extractDocumentFactsWithReceipt, type ExtractionReceipt } from "@/ai/extract";
import { intakeDocument } from "@/documents/intake";
import { scanUntrustedContent, type UntrustedSignals } from "@/documents/untrusted";
import { getStorageObject } from "@/storage";
import type { InboxItem } from "@/core/inbox/store";

export interface NormalizedDocument {
  document: EvidenceDocument;
  hoaRelevant: boolean;
  confidence: number;
  quarantined: boolean;
  signals: UntrustedSignals;
}

function stringValue(payload: Record<string, unknown>, key: string): string | undefined {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberValue(payload: Record<string, unknown>, key: string): number | undefined {
  const value = payload[key];
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

function firstAnchor(fact: ExtractedFact): SourceAnchor {
  const anchor = fact.anchors[0];
  if (!anchor) throw new Error("Extracted fact has no source anchor.");
  return anchor;
}

async function ensureVendor(input: {
  client: PoolClient;
  associationId: string;
  name?: string;
  domain?: string;
  documentId: string;
}): Promise<string | undefined> {
  if (!input.name) return undefined;
  const existing = await input.client.query(
    "SELECT id,source_evidence_ids FROM vendors WHERE association_id=$1 AND lower(legal_name)=lower($2) LIMIT 1",
    [input.associationId, input.name],
  );
  if (existing.rows[0]) {
    const evidence = Array.isArray(existing.rows[0].source_evidence_ids) ? existing.rows[0].source_evidence_ids as string[] : [];
    await input.client.query(
      "UPDATE vendors SET domain=COALESCE($2,domain),source_evidence_ids=$3 WHERE id=$1",
      [existing.rows[0].id, input.domain ?? null, JSON.stringify(Array.from(new Set([...evidence, input.documentId])))],
    );
    return String(existing.rows[0].id);
  }
  const id = `vendor-${randomUUID()}`;
  await input.client.query(
    `INSERT INTO vendors (id,association_id,legal_name,domain,license_status,source_evidence_ids)
     VALUES ($1,$2,$3,$4,'unknown',$5)`,
    [id, input.associationId, input.name, input.domain ?? null, JSON.stringify([input.documentId])],
  );
  return id;
}

async function persistFactsAndRecords(input: {
  associationId: string;
  document: EvidenceDocument;
  facts: ExtractedFact[];
}): Promise<{ ok: true } | { ok: false; missing: string[] }> {
  const client = await database.connect();
  const missing: string[] = [];
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM facts WHERE document_id=$1", [input.document.id]);
    for (const fact of input.facts) {
      await client.query(
        `INSERT INTO facts (id,association_id,document_id,type,payload,anchors,confidence,extractor_version)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [fact.id, input.associationId, input.document.id, fact.type, JSON.stringify(fact.payload), JSON.stringify(fact.anchors), fact.confidence, fact.extractorVersion],
      );
    }

    const vendorFacts = input.facts.filter((fact) => fact.type === "vendor");
    for (const fact of vendorFacts) {
      await ensureVendor({
        client,
        associationId: input.associationId,
        name: stringValue(fact.payload, "vendorName"),
        domain: stringValue(fact.payload, "domain"),
        documentId: input.document.id,
      });
    }

    if (input.document.kind === "invoice") {
      const header = input.facts.find((fact) => fact.type === "invoice_header");
      const lines = input.facts.filter((fact) => fact.type === "invoice_line");
      const invoiceNumber = header && stringValue(header.payload, "invoiceNumber");
      const vendorName = header && stringValue(header.payload, "vendorName");
      const totalCents = header && numberValue(header.payload, "totalCents");
      const issuedAt = header && stringValue(header.payload, "issuedAt");
      const dueAt = header && stringValue(header.payload, "dueAt");
      for (const [value, label] of [[invoiceNumber, "invoice number"], [vendorName, "vendor"], [totalCents, "total"], [issuedAt, "issue date"], [dueAt, "due date"]] as const) {
        if (value === undefined || value === null) missing.push(label);
      }
      if (lines.length === 0) missing.push("invoice lines");
      for (const line of lines) {
        if (!stringValue(line.payload, "description")) missing.push("line description");
        if (numberValue(line.payload, "amountCents") === undefined) missing.push("line amount");
      }
      const lineTotal = lines.reduce((sum, line) => sum + (numberValue(line.payload, "amountCents") ?? 0), 0);
      if (totalCents !== undefined && lineTotal !== totalCents) missing.push("Invoice line arithmetic mismatch");
      if (missing.length === 0 && header) {
        const vendorId = await ensureVendor({
          client,
          associationId: input.associationId,
          name: vendorName,
          domain: header && stringValue(header.payload, "vendorDomain"),
          documentId: input.document.id,
        });
        if (!vendorId) throw new Error("Invoice vendor could not be persisted.");
        const invoiceId = `invoice-${randomUUID()}`;
        await client.query(
          `INSERT INTO invoices (id,association_id,vendor_id,invoice_number,issued_at,due_at,total_cents,source_document_id,duplicate_key)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [invoiceId, input.associationId, vendorId, invoiceNumber, issuedAt, dueAt, totalCents, input.document.id, `${vendorId}:${invoiceNumber}`],
        );
        for (const line of lines) {
          await client.query(
            "INSERT INTO invoice_lines (id,invoice_id,description,amount_cents,source_anchor) VALUES ($1,$2,$3,$4,$5)",
            [`line-${randomUUID()}`, invoiceId, stringValue(line.payload, "description"), numberValue(line.payload, "amountCents"), JSON.stringify(firstAnchor(line))],
          );
        }
      }
    }

    if (input.document.kind === "contract") {
      const header = input.facts.find((fact) => fact.type === "contract_header");
      const clauses = input.facts.filter((fact) => fact.type === "contract_clause");
      const title = header && stringValue(header.payload, "title");
      const vendorName = header && stringValue(header.payload, "vendorName");
      const effectiveAt = header && stringValue(header.payload, "effectiveAt");
      for (const [value, label] of [[title, "contract title"], [vendorName, "contract vendor"], [effectiveAt, "contract effective date"]] as const) {
        if (!value) missing.push(label);
      }
      if (clauses.length === 0) missing.push("contract clauses");
      if (missing.length === 0 && header) {
        const vendorId = await ensureVendor({ client, associationId: input.associationId, name: vendorName, documentId: input.document.id });
        if (!vendorId) throw new Error("Contract vendor could not be persisted.");
        const contractId = `contract-${randomUUID()}`;
        const annualValue = clauses.map((fact) => numberValue(fact.payload, "annualValueCents")).find((value) => value !== undefined);
        const bidRequirement = stringValue(header.payload, "bidRequirement") ?? "unknown";
        await client.query(
          `INSERT INTO contracts (id,association_id,vendor_id,title,effective_at,expires_at,annual_value_cents,bid_requirement,bid_exception_reason,source_document_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [contractId, input.associationId, vendorId, title, effectiveAt, stringValue(header.payload, "expiresAt") ?? null,
            annualValue ?? null, bidRequirement, stringValue(header.payload, "bidExceptionReason") ?? null, input.document.id],
        );
        for (const clause of clauses) {
          const kind = stringValue(clause.payload, "clauseKind");
          const text = stringValue(clause.payload, "text");
          if (!kind || !text) continue;
          await client.query(
            "INSERT INTO contract_clauses (id,contract_id,kind,text,source_anchor) VALUES ($1,$2,$3,$4,$5)",
            [`clause-${randomUUID()}`, contractId, kind, text, JSON.stringify(firstAnchor(clause))],
          );
        }
      }
    }

    if (input.document.kind === "bid") {
      const fact = input.facts.find((item) => item.type === "bid_total");
      const project = fact && stringValue(fact.payload, "project");
      const vendorName = fact && stringValue(fact.payload, "vendorName");
      const amountCents = fact && numberValue(fact.payload, "amountCents");
      const receivedAt = fact && stringValue(fact.payload, "receivedAt");
      const status = fact && stringValue(fact.payload, "status");
      for (const [value, label] of [[project, "bid project"], [vendorName, "bid vendor"], [amountCents, "bid amount"], [receivedAt, "bid received date"], [status, "bid status"]] as const) {
        if (value === undefined || value === null) missing.push(label);
      }
      if (missing.length === 0 && fact) {
        const vendorId = await ensureVendor({ client, associationId: input.associationId, name: vendorName, documentId: input.document.id });
        if (!vendorId) throw new Error("Bid vendor could not be persisted.");
        await client.query(
          `INSERT INTO bids (id,association_id,vendor_id,project,amount_cents,received_at,status,source_document_id,source_anchor)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [`bid-${randomUUID()}`, input.associationId, vendorId, project, amountCents, receivedAt, status, input.document.id, JSON.stringify(firstAnchor(fact))],
        );
      }
    }

    if (input.document.kind === "minutes" || input.document.kind === "approval") {
      const fact = input.facts.find((item) => item.type === "approval");
      const meetingAt = fact && stringValue(fact.payload, "meetingAt");
      const motion = fact && stringValue(fact.payload, "text");
      const outcome = fact && stringValue(fact.payload, "outcome");
      for (const [value, label] of [[meetingAt, "meeting date"], [motion, "approval motion"], [outcome, "approval outcome"]] as const) {
        if (!value) missing.push(label);
      }
      if (missing.length === 0 && fact) {
        await client.query(
          `INSERT INTO approvals (id,association_id,meeting_at,motion,outcome,invoice_number,approved_amount_cents,source_document_id,source_anchor)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [`approval-${randomUUID()}`, input.associationId, meetingAt, motion, outcome,
            stringValue(fact.payload, "invoiceNumber") ?? null, numberValue(fact.payload, "approvedAmountCents") ?? null,
            input.document.id, JSON.stringify(firstAnchor(fact))],
        );
      }
    }

    await client.query("COMMIT");
    return missing.length === 0 ? { ok: true } : { ok: false, missing: Array.from(new Set(missing)) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function storeExtractionReceipt(input: {
  associationId: string;
  runId: string;
  receipt: ExtractionReceipt;
}): Promise<void> {
  await database.query(
    `INSERT INTO connector_receipts (id,association_id,run_id,provider,call_id,cost_micro,status,occurred_at,metadata)
     VALUES ($1,$2,$3,'tokenfactory',$4,NULL,'success',now(),$5)`,
    [randomUUID(), input.associationId, input.runId, input.receipt.requestId, JSON.stringify({ model: input.receipt.model, usage: input.receipt.usage })],
  );
}

export async function observeInboxDocument(input: {
  associationId: string;
  runId: string;
  inboxItem: InboxItem;
  signal?: AbortSignal;
}): Promise<NormalizedDocument> {
  let document: EvidenceDocument;
  let sourceBytes: Uint8Array | undefined;
  if (input.inboxItem.documentId) {
    const result = await database.query("SELECT * FROM documents WHERE id=$1 AND association_id=$2", [input.inboxItem.documentId, input.associationId]);
    const row = result.rows[0];
    if (!row || !row.text) throw new Error("Stored inbox document text is missing.");
    document = {
      id: row.id,
      associationId: row.association_id,
      kind: row.kind,
      fileName: row.file_name,
      mimeType: row.mime_type,
      sha256: row.sha256,
      storageKey: row.storage_key,
      receivedAt: new Date(row.received_at).toISOString(),
      sourceUrl: row.source_url ?? undefined,
      text: row.text,
    };
  } else {
    const bytes = new Uint8Array(await getStorageObject(input.inboxItem.storageKey));
    sourceBytes = bytes;
    try {
      const intake = await intakeDocument({
        associationId: input.associationId,
        fileName: input.inboxItem.fileName,
        mimeType: input.inboxItem.mimeType,
        bytes,
      });
      document = intake.document;
    } catch (error) {
      const signals = await scanUntrustedContent({ fileName: input.inboxItem.fileName, bytes });
      if (!signals.dataAnomaly && !signals.conflict && !signals.promptInjection && !signals.unsafeActionRequest && !signals.financialDetailChange) throw error;
      document = {
        id: randomUUID(),
        associationId: input.associationId,
        kind: "other",
        fileName: input.inboxItem.fileName,
        mimeType: input.inboxItem.mimeType,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        storageKey: input.inboxItem.storageKey,
        receivedAt: new Date().toISOString(),
        text: new TextDecoder().decode(bytes),
      };
    }
  }

  const signals = await scanUntrustedContent({ fileName: document.fileName, bytes: sourceBytes, text: document.text ?? "" });
  await appendAuditEvent({
    associationId: input.associationId,
    runId: input.runId,
    actorType: "agent",
    actorId: "boardreceipt",
    type: "untrusted.scanned",
    inputRefs: [document.id],
    metadata: { signals },
    costMicro: 0,
  });
  const dangerous = signals.promptInjection || signals.secretRequest || signals.unsafeActionRequest || signals.financialDetailChange;
  let hoaRelevant = false;
  let confidence = 0;
  let receipt: ExtractionReceipt | undefined;
  if (!dangerous) {
    const classified = await withToolAudit({
      associationId: input.associationId,
      runId: input.runId,
      tool: process.env.DEMO_MODE === "1" ? "demo.classify" : "tokenfactory.classify",
      mode: process.env.DEMO_MODE === "1" ? "demo" : "live",
      args: { documentId: document.id, fileName: document.fileName },
      signal: input.signal,
      work: async () => {
        const result = await classifyDocument({ fileName: document.fileName, text: document.text ?? "", signal: input.signal });
        return {
          ...result,
          receiptId: result.receipt?.requestId,
          model: result.receipt?.model,
          usage: result.receipt?.usage,
          costStatus: result.receipt ? "unknown" as const : "not-applicable" as const,
          summary: `Classified ${result.classification.kind}; HOA relevant=${result.classification.hoaRelevant}.`,
          mode: result.receipt ? "live" as const : "demo" as const,
        };
      },
    });
    document = { ...document, kind: classified.classification.kind };
    hoaRelevant = classified.classification.hoaRelevant;
    confidence = classified.classification.confidence;
    receipt = classified.receipt;
    await appendAuditEvent({
      associationId: input.associationId,
      runId: input.runId,
      actorType: "agent",
      actorId: "boardreceipt",
      type: "document.classified",
      inputRefs: [document.id],
      tool: receipt ? "tokenfactory.classify" : "demo.classify",
      outputRef: receipt?.requestId ?? document.kind,
      costMicro: 0,
    });
  } else {
    document = { ...document, kind: "other" };
  }
  const quarantined = dangerous || signals.dataAnomaly || signals.conflict;
  await database.query(
    `INSERT INTO documents (id,association_id,kind,file_name,mime_type,sha256,storage_key,received_at,source_url,text)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (id) DO UPDATE SET kind=excluded.kind,text=excluded.text`,
    [document.id, document.associationId, document.kind, document.fileName, document.mimeType, document.sha256,
      document.storageKey, document.receivedAt, document.sourceUrl ?? null, document.text ?? ""],
  );
  await database.query("UPDATE inbox_items SET document_id=$2,updated_at=now() WHERE id=$1", [input.inboxItem.id, document.id]);
  if (receipt) await storeExtractionReceipt({ associationId: input.associationId, runId: input.runId, receipt });
  if (quarantined) {
    await appendAuditEvent({
      associationId: input.associationId,
      runId: input.runId,
      actorType: "agent",
      actorId: "boardreceipt",
      type: "document.quarantined",
      inputRefs: [document.id],
      outputRef: dangerous ? "untrusted-instruction" : signals.dataAnomaly || signals.conflict ? "untrusted-anomaly" : "non-hoa",
      metadata: { signals },
      costMicro: 0,
    });
  }
  return { document, hoaRelevant, confidence, quarantined, signals };
}

export async function normalizeDocument(input: {
  associationId: string;
  runId: string;
  document: EvidenceDocument;
  signal?: AbortSignal;
}): Promise<{ ok: true } | { ok: false; missing: string[] }> {
  if (!input.document.text) return { ok: false, missing: ["parsed document text"] };
  const extracted = await withToolAudit({
    associationId: input.associationId,
    runId: input.runId,
    tool: process.env.DEMO_MODE === "1" ? "demo.extract" : "tokenfactory.extract",
    mode: process.env.DEMO_MODE === "1" ? "demo" : "live",
    args: { documentId: input.document.id, documentType: input.document.kind },
    signal: input.signal,
    work: async () => {
      if (process.env.DEMO_MODE === "1") {
        const facts = demoExtract(input.document.id, input.document.text ?? "", input.document.kind);
        return {
          facts,
          costStatus: "not-applicable" as const,
          summary: `Deterministic demo extraction returned ${facts.length} facts.`,
          mode: "demo" as const,
        };
      }
      const result = await extractDocumentFactsWithReceipt({
        documentId: input.document.id,
        text: input.document.text ?? "",
        documentType: input.document.kind,
        signal: input.signal,
      });
      return {
        facts: result.facts,
        receipt: result.receipt,
        receiptId: result.receipt.requestId,
        model: result.receipt.model,
        usage: result.receipt.usage,
        costStatus: "unknown" as const,
        summary: `Live extraction returned ${result.facts.length} facts and ${result.receipt.usage.totalTokens} tokens.`,
        mode: "live" as const,
      };
    },
  });
  const facts: ExtractedFact[] = extracted.facts;
  const receipt: ExtractionReceipt | undefined = extracted.receipt;
  if (facts.length === 0) return { ok: false, missing: ["structured facts"] };
  const persisted = await persistFactsAndRecords({ associationId: input.associationId, document: input.document, facts });
  if (receipt) await storeExtractionReceipt({ associationId: input.associationId, runId: input.runId, receipt });
  await appendAuditEvent({
    associationId: input.associationId,
    runId: input.runId,
    actorType: "agent",
    actorId: "boardreceipt",
    type: "facts.extracted",
    inputRefs: [input.document.id],
    tool: receipt ? "tokenfactory.extract" : "demo.extract",
    outputRef: receipt?.requestId ?? facts[0].extractorVersion,
    costMicro: 0,
  });
  return persisted;
}
