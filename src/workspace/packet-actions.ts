"use server";

import { z } from "zod";
import { assertRole } from "@/auth/permissions";
import { renderBoardPacket } from "@/core/packets/export";
import { workspaceContext } from "./context";
import { loadPacketInput } from "./packet-data";

const decisionIdSchema = z.string().min(1).max(128);

export async function exportBoardPacket(decisionId: string): Promise<{ filename: string; markdown: string }> {
  const parsed = decisionIdSchema.safeParse(decisionId);
  if (!parsed.success) throw new Error("Invalid decision ID.");
  const context = await workspaceContext();
  assertRole(context.role, "board_member");
  return renderBoardPacket(await loadPacketInput(parsed.data, context));
}
