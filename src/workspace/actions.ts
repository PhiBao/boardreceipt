"use server";

import { revalidatePath } from "next/cache";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { getRunSnapshot } from "@/core/runs/events";
import type { RunSnapshot } from "@/core/runs/monitor";
import { enqueueDemoInbox } from "@/core/demo/enqueue";
import { enqueueInboxDocument } from "@/core/inbox/store";
import { assertAssociationAccess, assertRole } from "@/auth/permissions";
import { workspaceContext } from "./context";

export async function listWorkspaceRuns() {
  const ctx = await workspaceContext();
  const result = await database.query(
    `SELECT id, trigger, state, cost_micro, steps, created_at
     FROM runs WHERE association_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [ctx.associationId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    trigger: row.trigger,
    state: row.state,
    costMicro: Number(row.cost_micro),
    steps: Number(row.steps),
    createdAt: new Date(row.created_at).toISOString(),
  }));
}

export async function triggerRun(formData?: FormData): Promise<string> {
  const ctx = await workspaceContext();
  assertRole(ctx.role, "treasurer");
  const file = formData?.get("document");
  const hasFile = file instanceof File && file.size > 0;
  if (process.env.DEMO_MODE === "1" && ctx.associationId === "cedar-trace-hoa" && !hasFile) {
    const runIds = await enqueueDemoInbox(ctx.associationId);
    revalidatePath("/workspace");
    return runIds[runIds.length - 3];
  }
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Choose an invoice document to add to the inbox.");
  }
  const enqueued = await enqueueInboxDocument({
    associationId: ctx.associationId,
    fileName: file.name,
    mimeType: file.type,
    bytes: new Uint8Array(await file.arrayBuffer()),
  });
  revalidatePath("/workspace");
  return enqueued.item.runId;
}

export async function stopRun(runId: string): Promise<void> {
  const ctx = await workspaceContext();
  assertRole(ctx.role, "treasurer");
  const result = await database.query(
    "UPDATE runs SET cancellation_requested=true, state='cancelled', updated_at=now() WHERE id=$1 AND association_id=$2 AND state NOT IN ('completed','held','review','cancelled','failed') RETURNING id",
    [runId, ctx.associationId],
  );
  if (!result.rows[0]) throw new Error("Run cannot be stopped.");
  await appendAuditEvent({
    associationId: ctx.associationId,
    runId,
    actorType: "user",
    actorId: ctx.userId,
    type: "run.cancelled",
    inputRefs: [],
    costMicro: 0,
  });
  revalidatePath("/workspace");
}

export async function getWorkspaceRun(runId: string): Promise<RunSnapshot> {
  const ctx = await workspaceContext();
  const result = await database.query("SELECT association_id FROM runs WHERE id=$1", [runId]);
  if (!result.rows[0]) throw new Error("Run not found.");
  assertAssociationAccess(String(result.rows[0].association_id), ctx.associationId);
  return getRunSnapshot(runId);
}
