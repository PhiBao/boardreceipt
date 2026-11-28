import { createHash, randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import {
  connectorReceiptSchema,
  type ConnectorReceipt,
  type EvidenceLink,
} from "@/core/contracts";
import { enrichVendorDomain, searchVendorEvidence } from "@/connectors/treg/vendor";
import { captureFloridaPublicRecord } from "@/connectors/solari/public-record";
import type { TregReceipt } from "@/connectors/treg/client";
import type { SolariCapture } from "@/connectors/solari/client";

export interface VendorVerificationResult {
  status: "complete" | "incomplete";
  identity: "matched" | "not_found" | "unknown";
  licenseStatus: "unknown";
  sources: EvidenceLink[];
  receipts: ConnectorReceipt[];
  missingArtifacts: string[];
  notes: string[];
}

export interface VendorVerificationDependencies {
  enrich?: typeof enrichVendorDomain;
  search?: typeof searchVendorEvidence;
  browse?: typeof captureFloridaPublicRecord;
}

function sourceId(associationId: string, url: string, contentHash: string): string {
  return `vendor-source-${createHash("sha256").update(`${associationId}:${url}:${contentHash}`).digest("hex").slice(0, 40)}`;
}

async function storeSource(input: {
  associationId: string;
  url: string;
  label: string;
  text: string;
  storageKey: string;
}): Promise<EvidenceLink> {
  const contentHash = createHash("sha256").update(input.text).digest("hex");
  const id = sourceId(input.associationId, input.url, contentHash);
  await database.query(
    `INSERT INTO documents (id, association_id, kind, file_name, mime_type, sha256, storage_key, source_url, text)
     VALUES ($1,$2,'vendor',$3,'text/plain',$4,$5,$6,$7)
     ON CONFLICT (id) DO NOTHING`,
    [id, input.associationId, input.label.slice(0, 160), contentHash, input.storageKey, input.url, input.text],
  );
  return {
    id: `vendor-evidence:${id}`,
    source: {
      documentId: id,
      kind: "section",
      locator: input.url,
      quote: input.text.slice(0, 240),
    },
    relation: "supports",
    note: "Public evidence supports vendor identity only; it is not license verification.",
  };
}

async function storeReceipt(input: Omit<ConnectorReceipt, "id" | "occurredAt">): Promise<ConnectorReceipt> {
  const receipt = connectorReceiptSchema.parse({
    ...input,
    id: randomUUID(),
    occurredAt: new Date().toISOString(),
  });
  await database.query(
    `INSERT INTO connector_receipts (id, association_id, provider, call_id, cost_micro, status, occurred_at, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [receipt.id, receipt.associationId, receipt.provider, receipt.callId ?? null,
      receipt.costMicro ?? null, receipt.status, receipt.occurredAt, JSON.stringify(receipt.metadata)],
  );
  return receipt;
}

function tregReceiptMetadata(receipt: TregReceipt | undefined, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    endpoint: receipt?.endpoint,
    httpStatus: receipt?.status,
    servedBy: receipt?.servedBy,
    replayed: receipt?.replayed,
    ...extra,
  };
}

export async function verifyVendor(input: {
  associationId: string;
  vendorId: string;
  legalName: string;
  domain: string;
  checkRegistry?: boolean;
  dependencies?: VendorVerificationDependencies;
}): Promise<VendorVerificationResult> {
  if (!input.legalName.trim() || !input.domain.trim()) throw new Error("Vendor name and domain are required.");
  const enrich = input.dependencies?.enrich ?? enrichVendorDomain;
  const search = input.dependencies?.search ?? searchVendorEvidence;
  const browse = input.dependencies?.browse ?? captureFloridaPublicRecord;
  const sources: EvidenceLink[] = [];
  const receipts: ConnectorReceipt[] = [];
  const missingArtifacts: string[] = [];
  const notes: string[] = [];
  let identity: VendorVerificationResult["identity"] = "unknown";
  let tregAvailable = true;
  let publicResults = 0;
  let registryReleased = false;

  try {
    const enrichment = await enrich(input.domain);
    identity = enrichment.found ? "matched" : "not_found";
    receipts.push(await storeReceipt({
      associationId: input.associationId,
      provider: "treg",
      callId: enrichment.receipt?.callId,
      costMicro: enrichment.receipt?.costMicro,
      status: enrichment.found ? "success" : "failure",
      metadata: tregReceiptMetadata(enrichment.receipt, { outcome: enrichment.found ? "matched" : "not_found", domain: input.domain }),
    }));
    if (!enrichment.found) missingArtifacts.push("Verified vendor domain/company match");
  } catch (error) {
    tregAvailable = false;
    identity = "unknown";
    notes.push("Treg enrichment was unavailable; vendor identity was not verified.");
    missingArtifacts.push("Treg company enrichment receipt");
    const receipt = error instanceof Error && "receipt" in error ? error.receipt as TregReceipt | undefined : undefined;
    receipts.push(await storeReceipt({
      associationId: input.associationId,
      provider: "treg",
      callId: receipt?.callId,
      costMicro: receipt?.costMicro,
      status: "failure",
      metadata: tregReceiptMetadata(receipt, { outcome: "outage" }),
    }));
  }

  if (tregAvailable) {
    try {
      const evidence = await search(`"${input.legalName}" ${input.domain}`);
      publicResults = evidence.results.filter((result) => {
        try { return new URL(result.url ?? "").protocol === "https:"; } catch { return false; }
      }).length;
      receipts.push(await storeReceipt({
        associationId: input.associationId,
        provider: "treg",
        callId: evidence.receipt?.callId,
        costMicro: evidence.receipt?.costMicro,
        status: publicResults > 0 ? "success" : "failure",
        metadata: tregReceiptMetadata(evidence.receipt, { outcome: "public_search", resultCount: publicResults }),
      }));
      for (const [index, result] of evidence.results.slice(0, 5).entries()) {
        if (!result.url) continue;
        try {
          if (new URL(result.url).protocol !== "https:") continue;
        } catch { continue; }
        const text = [result.title, result.snippet].filter(Boolean).join("\n") || result.url;
        sources.push(await storeSource({
          associationId: input.associationId,
          url: result.url,
          label: result.title ?? `Public vendor evidence ${index + 1}`,
          text,
          storageKey: `treg:${evidence.receipt?.callId ?? "missing-call-id"}:${index}`,
        }));
      }
      if (publicResults === 0) missingArtifacts.push("Public vendor evidence");
    } catch {
      notes.push("Treg public search was unavailable; no search evidence was recorded.");
      missingArtifacts.push("Treg public-search receipt");
      receipts.push(await storeReceipt({
        associationId: input.associationId,
        provider: "treg",
        status: "failure",
        metadata: { outcome: "public_search_outage" },
      }));
    }
  }

  if (input.checkRegistry !== false && tregAvailable) {
    try {
      const capture: SolariCapture = await browse(input.legalName);
      registryReleased = capture.released;
      receipts.push(await storeReceipt({
        associationId: input.associationId,
        provider: "solari",
        callId: capture.sessionId,
        status: capture.released ? "success" : "failure",
        metadata: {
          released: capture.released,
          replayAvailable: capture.replay.available,
          contentHash: capture.contentHash,
          querySubmitted: false,
        },
      }));
      sources.push(await storeSource({
        associationId: input.associationId,
        url: capture.url,
        label: capture.title,
        text: capture.text,
        storageKey: `solari:${capture.sessionId}`,
      }));
      if (!capture.released) missingArtifacts.push("Released public-record browser session");
    } catch {
      registryReleased = false;
      notes.push("Solari public-record check was unavailable; no browser evidence was recorded.");
      missingArtifacts.push("Solari public-record browser receipt");
      receipts.push(await storeReceipt({
        associationId: input.associationId,
        provider: "solari",
        status: "failure",
        metadata: { outcome: "browser_outage", querySubmitted: false },
      }));
    }
  } else if (input.checkRegistry !== false) {
    missingArtifacts.push("Solari public-record browser receipt");
  }

  const complete = identity === "matched" && publicResults > 0 && registryReleased;
  if (!complete && missingArtifacts.length === 0) missingArtifacts.push("Complete sourced identity verification");
  const sourceIds = sources.map((source) => source.source.documentId);
  await database.query(
    `UPDATE vendors SET domain=$2, license_status='unknown', source_evidence_ids=$3 WHERE id=$1 AND association_id=$4`,
    [input.vendorId, input.domain, JSON.stringify(sourceIds), input.associationId],
  );
  const totalCostMicro = receipts.reduce((sum, receipt) => sum + (receipt.costMicro ?? 0), 0);
  await appendAuditEvent({
    associationId: input.associationId,
    actorType: "agent",
    actorId: "boardreceipt",
    type: "vendor.verification.completed",
    inputRefs: [input.vendorId, ...receipts.map((receipt) => receipt.id)],
    outputRef: input.vendorId,
    tool: "treg+solari",
    costMicro: totalCostMicro,
  });

  return {
    status: complete ? "complete" : "incomplete",
    identity,
    licenseStatus: "unknown",
    sources,
    receipts,
    missingArtifacts,
    notes: [...notes, "Company enrichment and public pages do not verify a contractor license."],
  };
}
