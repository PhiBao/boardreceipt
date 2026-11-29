import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { floridaRules, section720303, section7203055 } from "@/core/rules";
import { isSection720303SnapshotCurrent } from "@/core/rules/florida-720-303";
import { isSection7203055SnapshotCurrent } from "@/core/rules/florida-720-3055";
import { verifyVendor } from "@/core/vendors/verify";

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
}): Promise<void> {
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
}

async function replayVendorVerification(input: {
  associationId: string;
  runId: string;
  vendorId: string;
  legalName: string;
  required: boolean;
}): Promise<PipelineVerificationResult> {
  const root = process.cwd();
  const treg = JSON.parse(await readFile(path.join(root, "docs", "spikes", "treg.json"), "utf8"));
  const solari = JSON.parse(await readFile(path.join(root, "docs", "spikes", "solari.json"), "utf8"));
  await replayReceipt({
    associationId: input.associationId,
    runId: input.runId,
    provider: "treg",
    callId: treg.company.receipt.callId,
    metadata: { source: "docs/spikes/treg.json", originalVerifiedAt: treg.verifiedAt, originalDomain: treg.company.summary.domain },
  });
  await replayReceipt({
    associationId: input.associationId,
    runId: input.runId,
    provider: "solari",
    callId: solari.capture.sessionId,
    metadata: { source: "docs/spikes/solari.json", originalVerifiedAt: solari.verifiedAt, originalUrl: solari.capture.url },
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
}): Promise<{ ok: boolean; missing: string[] }> {
  const missing: string[] = [];
  for (const rule of floridaRules) {
    const snapshotHash = rule.id.startsWith("florida.720.303") ? section720303.snapshotHash : section7203055.snapshotHash;
    const current = rule.id.startsWith("florida.720.303")
      ? isSection720303SnapshotCurrent(snapshotHash)
      : isSection7203055SnapshotCurrent(snapshotHash);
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
    outputRef: missing.length === 0 ? "current" : "stale",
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
  if (process.env.DEMO_MODE === "1") {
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
  const statute = await statuteCurrentness(input);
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

  const demo = process.env.DEMO_MODE === "1";
  const liveKeys = Boolean(process.env.TREG_API_KEY ?? process.env.TREG_TOKEN) && Boolean(process.env.SOLARI_API_KEY);
  if (demo || !liveKeys) {
    const replay = await replayVendorVerification({
      associationId: input.associationId,
      runId: input.runId,
      vendorId: input.vendorId,
      legalName: input.legalName,
      required: !demo,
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
  });
  return {
    ok: verified.status === "complete" && statute.ok,
    mode: "live",
    missing: [...verified.missingArtifacts, ...statute.missing],
  };
}
