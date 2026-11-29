import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth/config";
import { database } from "@/db/client";
import type { Role } from "@/auth/permissions";

export type WorkspaceContext = Awaited<ReturnType<typeof workspaceContext>>;

export async function workspaceContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const membership = await database.query(
    `SELECT m.association_id, m.role, a.name AS association_name
     FROM memberships m JOIN associations a ON a.id=m.association_id
     WHERE user_id = $1 LIMIT 1`,
    [session.user.id],
  );
  if (!membership.rows[0]) throw new Error("No association membership.");
  return {
    userId: session.user.id,
    associationId: String(membership.rows[0].association_id),
    associationName: String(membership.rows[0].association_name),
    role: membership.rows[0].role as Role,
  };
}
