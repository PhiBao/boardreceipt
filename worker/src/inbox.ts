import path from "node:path";
import { database } from "@/db/client";
import {
  claimInboxBatch,
  enqueueInboxDocument,
  finishInboxItem,
  recoverStaleInboxItems,
} from "@/core/inbox/store";
import { runInvoicePipeline } from "@/core/pipeline/run-invoice";
import { getStorageObject, listStorageObjects } from "@/storage";
import { ensureRulesSeeded } from "./law-monitor";
import { isAssociationInboxPaused } from "@/core/runs/cancel";

export interface InboxCycleResult {
  discovered: number;
  claimed: number;
  completed: number;
  failed: number;
  recovered: number;
  pausedAssociations: number;
}

function mimeType(fileName: string): string {
  const extension = path.extname(fileName).toLowerCase();
  if (extension === ".pdf") return "application/pdf";
  if (extension === ".eml") return "message/rfc822";
  if (extension === ".csv") return "text/csv";
  if (extension === ".md") return "text/markdown";
  return "text/plain";
}

async function ingestAssociationInbox(associationId: string, signal: AbortSignal): Promise<number> {
  const prefix = `${associationId}/inbox/`;
  const keys = await listStorageObjects(prefix);
  const existing = await database.query(
    "SELECT source_key FROM inbox_items WHERE association_id=$1 AND source_key IS NOT NULL",
    [associationId],
  );
  const seen = new Set(existing.rows.map((row) => String(row.source_key)));
  let discovered = 0;
  for (const key of keys) {
    if (signal.aborted) break;
    if (seen.has(key)) continue;
    const bytes = await getStorageObject(key);
    await enqueueInboxDocument({
      associationId,
      fileName: path.basename(key),
      mimeType: mimeType(key),
      bytes,
      sourceKey: key,
    });
    seen.add(key);
    discovered += 1;
  }
  return discovered;
}

async function runInboxCycleUnlocked(input: { signal: AbortSignal; limit?: number }): Promise<InboxCycleResult> {
  const result: InboxCycleResult = { discovered: 0, claimed: 0, completed: 0, failed: 0, recovered: 0, pausedAssociations: 0 };
  if (input.signal.aborted) return result;
  await ensureRulesSeeded();
  result.recovered = await recoverStaleInboxItems();
  const associations = await database.query("SELECT id FROM associations ORDER BY id");
  for (const association of associations.rows) {
    if (input.signal.aborted) break;
    if (await isAssociationInboxPaused(String(association.id))) {
      result.pausedAssociations += 1;
      continue;
    }
    result.discovered += await ingestAssociationInbox(String(association.id), input.signal);
  }

  const items = (await claimInboxBatch(input.limit ?? 10)).sort((left, right) => left.sequence - right.sequence);
  result.claimed = items.length;
  for (const item of items) {
    if (input.signal.aborted) break;
    if (await isAssociationInboxPaused(item.associationId)) {
      await database.query("UPDATE inbox_items SET status='pending',claimed_at=NULL,updated_at=now() WHERE id=$1", [item.id]);
      continue;
    }
    try {
      const pipeline = await runInvoicePipeline({
        associationId: item.associationId,
        runId: item.runId,
        inboxItem: item,
        signal: input.signal,
      });
      await finishInboxItem({ id: item.id, status: pipeline.outcome === "review" && !pipeline.action ? "quarantined" : "completed" });
      result.completed += 1;
    } catch (error) {
      const run = await database.query("SELECT state FROM runs WHERE id=$1", [item.runId]);
      const cancelled = run.rows[0]?.state === "cancelled";
      await finishInboxItem({
        id: item.id,
        status: cancelled ? "cancelled" : "failed",
        error: error instanceof Error ? error.message : "Inbox run failed.",
      });
      if (!cancelled) result.failed += 1;
    }
  }
  return result;
}

export async function runInboxCycle(input: { signal: AbortSignal; limit?: number }): Promise<InboxCycleResult> {
  const lockKey = "boardreceipt-inbox-cycle";
  for (;;) {
    if (input.signal.aborted) return { discovered: 0, claimed: 0, completed: 0, failed: 0, recovered: 0, pausedAssociations: 0 };
    const client = await database.connect();
    let acquired = false;
    try {
      const result = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS acquired", [lockKey]);
      acquired = result.rows[0]?.acquired === true;
      if (acquired) return await runInboxCycleUnlocked(input);
    } finally {
      if (acquired) await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lockKey]).catch(() => undefined);
      client.release();
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}
