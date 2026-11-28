"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth/config";
import { database } from "@/db/client";
import { appendAuditEvent } from "@/core/audit/log";
import { getRunSnapshot } from "@/core/runs/events";
import type { RunSnapshot } from "@/core/runs/monitor";
import { assertRole, type Role } from "@/auth/permissions";

async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const membership = await database.query(
    "SELECT association_id, role FROM memberships WHERE user_id = $1 LIMIT 1",
    [session.user.id],
  );
  if (!membership.rows[0]) throw new Error("No association membership.");
  return {
    userId: session.user.id,
    associationId: String(membership.rows[0].association_id),
    role: membership.rows[0].role as Role,
  };
}

export async function listWorkspaceRuns() {
  const ctx = await context();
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

export async function triggerRun(): Promise<string> {
  const ctx = await context();
  assertRole(ctx.role, "treasurer");
  const id = randomUUID();
  await database.query(
    `INSERT INTO runs (id, association_id, trigger, state) VALUES ($1,$2,'incoming-paper','observe')`,
    [id, ctx.associationId],
  );
  await appendAuditEvent({
    associationId: ctx.associationId,
    runId: id,
    actorType: "user",
    actorId: ctx.userId,
    type: "run.started",
    inputRefs: [],
    costMicro: 0,
  });
  revalidatePath("/workspace");
  return id;
}

export async function stopRun(runId: string): Promise<void> {
  const ctx = await context();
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
  const ctx = await context();
  const result = await database.query("SELECT association_id FROM runs WHERE id=$1", [runId]);
  if (!result.rows[0] || result.rows[0].association_id !== ctx.associationId) {
    throw new Error("Run not found.");
  }
  return getRunSnapshot(runId);
}
