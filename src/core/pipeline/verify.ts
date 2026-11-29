import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { withToolAudit } from "@/core/audit/tools";
import { floridaRules, section720303, section7203055 } from "@/core/rules";
import { isSection720303SnapshotCurrent } from "@/core/rules/florida-720-303";
import { isSection7203055SnapshotCurrent } from "@/core/rules/florida-720-3055";
import { verifyVendor } from "@/core/vendors/verify";
import { enrichVendorDomain, searchVendorEvidence } from "@/connectors/treg/vendor";
import { captureFloridaPublicRecord } from "@/connectors/solari/public-record";

export interface PipelineVerificationResult {
  ok: boolean;
  mode: "live" | "replay" | "fresh";
  missing: string[];
}

async function replayReceipt(input: {
  associationId: string;
  runId: string;
  provider: "treg" | "solari";
  callId: string;
  metadata: Record<string, unknown>;
}): Promise<string> {
  await database.query(
    `INSERT INTO connector_receipts (id,association_id,run_id,provider,call_id,cost_micro,status,occurred_at,metadata)
     VALUES ($1,$2,$3,$4,$5,0,'failure',now(),$6)`,
    [randomUUID(), input.associationId, input.runId, input.provider, input.callId, JSON.stringify({
      mode: "replay",
      historical: true,
      vendorMatched: false,
      newCostMicro: 0,
      ...input.metadata,
    })],
  );
  return input.callId;
}

async function replayVendorVerification(input: {
  associationId: string;
  runId: string;
  vendorId: string;
  legalName: string;
  required: boolean;
  signal?: AbortSignal;
}): Promise<PipelineVerificationResult> {
  const root = process.cwd();
  const treg = JSON.parse(await readFile(path.join(root, "docs", "spikes", "treg.json"), "utf8"));
  const solari = JSON.parse(await readFile(path.join(root, "docs", "spikes", "solari.json"), "utf8"));
  await withToolAudit({
    associationId: input.associationId,
    runId: input.runId,
    tool: "replay.treg",
    args: { provider: "treg" },
    signal: input.signal,
    mode: "replay",
    work: async () => {
      const receiptId = await replayReceipt({
        associationId: input.associationId,
        runId: input.runId,
        provider: "treg",
        callId: treg.company.receipt.callId,
        metadata: { source: "docs/spikes/treg.json", originalVerifiedAt: treg.verifiedAt, originalDomain: treg.company.summary.domain },
      });
      return { receiptId, costMicro: 0, costStatus: "not-applicable" as const, summary: "Historical Treg receipt replayed; no new call or vendor match claimed.", mode: "replay" as const };
    },
  });
  await withToolAudit({
    associationId: input.associationId,
    runId: input.runId,
    tool: "replay.solari",
    args: { provider: "solari" },
    signal: input.signal,
    mode: "replay",
    work: async () => {
      const receiptId = await replayReceipt({
        associationId: input.associationId,
        runId: input.runId,
        provider: "solari",
        callId: solari.capture.sessionId,
        metadata: { source: "docs/spikes/solari.json", originalVerifiedAt: solari.verifiedAt, originalUrl: solari.capture.url },
      });
      return { receiptId, costMicro: 0, costStatus: "not-applicable" as const, summary: "Historical Solari receipt replayed; no new browser session claimed.", mode: "replay" as const };
    },
  });
  await database.query(
    `UPDATE vendors SET verification_mode='replay',verification_status='incomplete',license_status='unknown'
     WHERE id=$1 AND association_id=$2`,
    [input.vendorId, input.associationId],
  );
  await appendAuditEvent({
    associationId: input.associationId,
    runId: input.runId,
    actorType: "agent",
    actorId: "boardreceipt",
    type: "vendor.verification.replayed",
    inputRefs: [input.vendorId],
    tool: "replay.treg+solari",
    outputRef: "unmatched-historical-receipts",
    costMicro: 0,
  });
  return {
    ok: !input.required,
    mode: "replay",
    missing: input.required ? ["Vendor-matched live verification receipt"] : [],
  };
}

async function statuteCurrentness(input: {
  associationId: string;
  runId: string;
  replay?: boolean;
}): Promise<{ ok: boolean; missing: string[] }> {
  const missing: string[] = [];
  for (const rule of floridaRules) {
    const snapshotHash = rule.id.startsWith("florida.720.303") ? section720303.snapshotHash : section7203055.snapshotHash;
    const current = rule.id.startsWith("florida.720.303")
      ? isSection720303SnapshotCurrent(snapshotHash)
      : isSection7203055SnapshotCurrent(snapshotHash);
    if (input.replay) continue;
    const rows = await database.query(
      "SELECT active,source_snapshot_hash FROM rules WHERE id=$1 AND version=$2",
      [rule.id, rule.version],
    );
    const active = rows.rows.some((row) => row.active === true && row.source_snapshot_hash === snapshotHash);
    const review = await database.query(
      "SELECT id FROM review_tasks WHERE association_id=$1 AND rule_id=$2 AND rule_version=$3 AND status='open' LIMIT 1",
      [input.associationId, rule.id, rule.version],
    );
    if (!current || !active) missing.push(`Current active rule snapshot: ${rule.id}`);
    if (review.rows[0]) missing.push(`Resolve law-monitor review task: ${rule.id}`);
  }
  await appendAuditEvent({
    associationId: input.associationId,
    runId: input.runId,
    actorType: "agent",
    actorId: "boardreceipt",
    type: "statute.checked",
    inputRefs: floridaRules.map((rule) => rule.id),
    tool: "rule-snapshot",
    outputRef: missing.length === 0 ? input.replay ? "current-replay" : "current" : "stale",
    costMicro: 0,
  });
  return { ok: missing.length === 0, missing };
}

export async function verifyPipelineEvidence(input: {
  associationId: string;
  runId: string;
  vendorId: string;
  legalName: string;
  domain?: string;
  signal?: AbortSignal;
}): Promise<PipelineVerificationResult> {
  input.signal?.throwIfAborted();
  const demo = process.env.DEMO_MODE === "1";
  if (demo) {
    const delayMs = Math.max(0, Number(process.env.DEMO_VERIFY_DELAY_MS ?? "1200"));
    if (delayMs > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, delayMs);
        input.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(input.signal?.reason ?? new Error("Verification aborted."));
        }, { once: true });
      });
    }
  }
  input.signal?.throwIfAborted();
  const statute = await withToolAudit({
    associationId: input.associationId,
    runId: input.runId,
    tool: "rule-snapshot",
    mode: demo ? "demo" : "live",
    args: { jurisdiction: "FL" },
    signal: input.signal,
    work: async () => {
      const result = await statuteCurrentness({ ...input, replay: demo });
      return {
        ...result,
        costMicro: 0,
        costStatus: "not-applicable" as const,
        summary: result.ok
          ? demo ? "Florida rule snapshots are current in labeled demo replay." : "Florida rule snapshots are current."
          : "Florida rule snapshots require review.",
        mode: demo ? "demo" as const : "live" as const,
      };
    },
  });
  const vendor = await database.query(
    "SELECT last_verified_at,verification_status FROM vendors WHERE id=$1 AND association_id=$2",
    [input.vendorId, input.associationId],
  );
  const row = vendor.rows[0];
  if (!row) return { ok: false, mode: "live", missing: [...statute.missing, "Vendor record"] };
  const fresh = row.last_verified_at && Date.now() - new Date(row.last_verified_at).getTime() < 30 * 24 * 60 * 60 * 1000;
  if (fresh && row.verification_status === "complete") {
    return { ok: statute.ok, mode: "fresh", missing: statute.missing };
  }

  const liveKeys = Boolean(process.env.TREG_API_KEY ?? process.env.TREG_TOKEN) && Boolean(process.env.SOLARI_API_KEY);
  if (demo || !liveKeys) {
    const replay = await replayVendorVerification({
      associationId: input.associationId,
      runId: input.runId,
      vendorId: input.vendorId,
      legalName: input.legalName,
      required: !demo,
      signal: input.signal,
    });
    return { ok: replay.ok && statute.ok, mode: "replay", missing: [...replay.missing, ...statute.missing] };
  }
  if (!input.domain) {
    return { ok: false, mode: "live", missing: [...statute.missing, "Vendor domain for live verification"] };
  }
  const verified = await verifyVendor({
    associationId: input.associationId,
    runId: input.runId,
    vendorId: input.vendorId,
    legalName: input.legalName,
    domain: input.domain,
    signal: input.signal,
    dependencies: {
      enrich: async (domain, options) => withToolAudit({
        associationId: input.associationId,
        runId: input.runId,
        tool: "treg.companyenrich",
        args: { domain, endpoint: "companyenrich.companies.enrich" },
        signal: options?.signal ?? input.signal,
        mode: "live",
        work: async () => {
          const result = await enrichVendorDomain(domain, options);
          return {
            ...result,
            receiptId: result.receipt?.callId,
            costMicro: result.receipt?.costMicro,
            costStatus: result.receipt?.costMicro === undefined ? "unknown" as const : "known" as const,
            summary: result.found ? "Treg company enrichment matched the vendor domain." : "Treg company enrichment did not match the vendor domain.",
            mode: "live" as const,
          };
        },
      }),
      search: async (query, options) => withToolAudit({
        associationId: input.associationId,
        runId: input.runId,
        tool: "treg.web.search",
        args: { endpoint: "treg.web.search" },
        signal: options?.signal ?? input.signal,
        mode: "live",
        work: async () => {
          const result = await searchVendorEvidence(query, options);
          return {
            ...result,
            receiptId: result.receipt?.callId,
            costMicro: result.receipt?.costMicro,
            costStatus: result.receipt?.costMicro === undefined ? "unknown" as const : "known" as const,
            summary: `Treg public search returned ${result.results.length} results.`,
            mode: "live" as const,
          };
        },
      }),
      browse: async (_vendorName, signal) => withToolAudit({
        associationId: input.associationId,
        runId: input.runId,
        tool: "solari.public-record",
        args: { provider: "solari" },
        signal: signal ?? input.signal,
        mode: "live",
        work: async () => {
          const result = await captureFloridaPublicRecord(_vendorName, signal ?? input.signal);
          return {
            ...result,
            receiptId: result.sessionId,
            costStatus: "unknown" as const,
            summary: result.released ? "Solari public-record session captured and released." : "Solari public-record session did not release.",
            mode: "live" as const,
          };
        },
      }),
    },
  });
  return {
    ok: verified.status === "complete" && statute.ok,
    mode: "live",
    missing: [...verified.missingArtifacts, ...statute.missing],
  };
}
