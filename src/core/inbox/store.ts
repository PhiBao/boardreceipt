import { createHash, randomUUID } from "node:crypto";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { validateDocument } from "@/documents/validate";
import { getStorageObject, putStorageObject } from "@/storage";

export interface InboxItem {
  id: string;
  sequence: number;
  associationId: string;
  runId: string;
  documentId: string | null;
  fileName: string;
  mimeType: string;
  sha256: string;
  storageKey: string;
  sourceKey: string | null;
  status: string;
  claimedAt: string | null;
  completedAt: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

function safeFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() || "document";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document";
}

function mapItem(row: Record<string, unknown>): InboxItem {
  return {
    id: String(row.id),
    sequence: Number(row.sequence),
    associationId: String(row.association_id),
    runId: String(row.run_id),
    documentId: row.document_id ? String(row.document_id) : null,
    fileName: String(row.file_name),
    mimeType: String(row.mime_type),
    sha256: String(row.sha256),
    storageKey: String(row.storage_key),
    sourceKey: row.source_key ? String(row.source_key) : null,
    status: String(row.status),
    claimedAt: row.claimed_at ? new Date(String(row.claimed_at)).toISOString() : null,
    completedAt: row.completed_at ? new Date(String(row.completed_at)).toISOString() : null,
    error: row.error ? String(row.error) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function enqueueInboxDocument(input: {
  associationId: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  sourceUrl?: string;
  documentId?: string;
  sourceKey?: string;
  runId?: string;
}): Promise<{ item: InboxItem; duplicate: boolean }> {
  const validation = validateDocument(input.fileName, input.mimeType, input.bytes);
  if (!validation.ok) throw new Error(validation.error);
  if (input.sourceUrl && !/^https?:\/\//i.test(input.sourceUrl)) {
    throw new Error("Source URL must use HTTP or HTTPS.");
  }

  const sha256 = createHash("sha256").update(input.bytes).digest("hex");
  const fileName = safeFileName(input.fileName);
  const storageKey = `${input.associationId}/documents/inbox/${sha256}/${fileName}`;
  await putStorageObject(storageKey, input.bytes);

  const runId = input.runId ?? randomUUID();
  const itemId = randomUUID();
  const client = await database.connect();
  let outcome: { item: InboxItem; duplicate: boolean };
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO runs (id,association_id,trigger,state) VALUES ($1,$2,'inbox','observe')`,
      [runId, input.associationId],
    );
    const result = await client.query(
      `INSERT INTO inbox_items (id,association_id,run_id,document_id,file_name,mime_type,sha256,storage_key,source_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT DO NOTHING RETURNING *`,
      [itemId, input.associationId, runId, input.documentId ?? null, fileName, input.mimeType, sha256, storageKey, input.sourceKey ?? null],
    );
    if (result.rows[0]) {
      outcome = { item: mapItem(result.rows[0]), duplicate: false };
    } else {
      const existing = await client.query(
        `SELECT * FROM inbox_items
         WHERE (association_id=$1 AND sha256=$2) OR source_key=$3
         ORDER BY CASE WHEN association_id=$1 AND sha256=$2 THEN 0 ELSE 1 END
         LIMIT 1`,
        [input.associationId, sha256, input.sourceKey ?? ""],
      );
      if (!existing.rows[0]) throw new Error("Inbox item disappeared during idempotent enqueue.");
      await client.query("DELETE FROM runs WHERE id=$1", [runId]);
      outcome = { item: mapItem(existing.rows[0]), duplicate: true };
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  if (!outcome.duplicate) {
    await appendAuditEvent({
      associationId: input.associationId,
      runId,
      actorType: "user",
      actorId: "inbox",
      type: "inbox.received",
      inputRefs: [itemId],
      outputRef: sha256,
      costMicro: 0,
    });
  }
  return outcome;
}

export async function enqueueStoredDocument(input: {
  associationId: string;
  documentId: string;
  runId?: string;
}): Promise<{ item: InboxItem; duplicate: boolean }> {
  const result = await database.query("SELECT * FROM documents WHERE id=$1 AND association_id=$2", [input.documentId, input.associationId]);
  const row = result.rows[0];
  if (!row) throw new Error("Stored inbox document was not found.");
  const bytes = await getStorageObject(String(row.storage_key));
  return enqueueInboxDocument({
    associationId: input.associationId,
    documentId: input.documentId,
    fileName: String(row.file_name),
    mimeType: String(row.mime_type),
    sourceUrl: row.source_url ? String(row.source_url) : undefined,
    bytes,
    runId: input.runId,
  });
}

export async function claimInboxBatch(limit = 5): Promise<InboxItem[]> {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE inbox_items SET status='claimed', claimed_at=now(), updated_at=now()
       WHERE id IN (
         SELECT id FROM inbox_items
         WHERE status='pending'
           AND association_id NOT IN (SELECT association_id FROM association_controls WHERE inbox_paused=true)
         ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT $1
       ) RETURNING *`,
      [limit],
    );
    await client.query("COMMIT");
    return result.rows.map(mapItem);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function finishInboxItem(input: {
  id: string;
  status: "completed" | "failed" | "quarantined" | "cancelled";
  error?: string;
}): Promise<void> {
  await database.query(
    `UPDATE inbox_items SET status=$2,completed_at=now(),updated_at=now(),error=$3 WHERE id=$1`,
    [input.id, input.status, input.error ?? null],
  );
}

export async function recoverStaleInboxItems(): Promise<number> {
  const result = await database.query(
    `UPDATE inbox_items SET status='pending',claimed_at=NULL,updated_at=now()
     WHERE status='claimed' AND claimed_at < now() - interval '2 minutes'
       AND run_id IN (SELECT id FROM runs WHERE state='observe') RETURNING id`,
  );
  return result.rows.length;
}
