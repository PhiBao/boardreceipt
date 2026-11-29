import { randomUUID } from "node:crypto";
import { appendAuditEvent } from "./log";

export type ToolMode = "live" | "replay" | "demo";
export type ToolCostStatus = "known" | "unknown" | "not-applicable";

export interface ToolUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ToolAuditResult {
  receiptId?: string;
  costMicro?: number;
  costStatus?: ToolCostStatus;
  summary: string;
  mode?: ToolMode;
  model?: string;
  usage?: ToolUsage;
}

const safeArgumentKeys = new Set([
  "decisionId",
  "documentId",
  "documentType",
  "domain",
  "invoiceId",
  "endpoint",
  "jurisdiction",
  "mode",
  "provider",
  "ruleIds",
  "vendorId",
]);

function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    if (value.length <= 160) return value;
    return value.slice(0, 157) + "…";
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 12).map(redactValue);
  return "[redacted]";
}

/** Only allowlisted scalar arguments are recorded. Prompts, document text,
 * bytes, queries, names, credentials, and arbitrary objects are never logged. */
export function redactToolArgs(args: Record<string, unknown>): Record<string, unknown> {
  const redacted: Record<string, unknown> = {};
  for (const key of Object.keys(args).sort()) {
    redacted[key] = safeArgumentKeys.has(key) ? redactValue(args[key]) : "[redacted]";
  }
  return redacted;
}

export async function withToolAudit<T extends ToolAuditResult>(input: {
  associationId: string;
  runId: string;
  tool: string;
  args: Record<string, unknown>;
  signal?: AbortSignal;
  mode?: ToolMode;
  work: () => Promise<T>;
}): Promise<T> {
  const callId = randomUUID();
  const startedAt = Date.now();
  await appendAuditEvent({
    associationId: input.associationId,
    runId: input.runId,
    actorType: "agent",
    actorId: "boardreceipt",
    type: "tool.called",
    inputRefs: [callId],
    tool: input.tool,
    metadata: {
      callId,
      tool: input.tool,
      args: redactToolArgs(input.args),
      startedAt: new Date(startedAt).toISOString(),
      mode: input.mode,
    },
    costMicro: 0,
  });

  try {
    input.signal?.throwIfAborted();
    const result = await input.work();
    const costStatus = result.costStatus ?? (result.costMicro === undefined ? "unknown" : "known");
    await appendAuditEvent({
      associationId: input.associationId,
      runId: input.runId,
      actorType: "agent",
      actorId: "boardreceipt",
      type: "tool.returned",
      inputRefs: [callId],
      tool: input.tool,
      outputRef: result.receiptId ?? callId,
      costMicro: result.costMicro ?? 0,
      metadata: {
        callId,
        tool: input.tool,
        status: "success",
        durationMs: Date.now() - startedAt,
        receiptId: result.receiptId,
        costMicro: result.costMicro,
        costStatus,
        summary: result.summary,
        mode: result.mode ?? input.mode,
        model: result.model,
        usage: result.usage,
      },
    });
    return result;
  } catch (error) {
    const cancelled = input.signal?.aborted === true;
    await appendAuditEvent({
      associationId: input.associationId,
      runId: input.runId,
      actorType: "agent",
      actorId: "boardreceipt",
      type: "tool.returned",
      inputRefs: [callId],
      tool: input.tool,
      outputRef: callId,
      costMicro: 0,
      metadata: {
        callId,
        tool: input.tool,
        status: cancelled ? "cancelled" : "failure",
        durationMs: Date.now() - startedAt,
        costStatus: "unknown",
        summary: cancelled ? "Tool call cancelled by run stop." : "Tool call failed; see run error state.",
        mode: input.mode,
      },
    }).catch(() => undefined);
    throw error;
  }
}
