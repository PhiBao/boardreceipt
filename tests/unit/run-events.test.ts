import { describe, expect, it } from "vitest";
import type { RunSnapshot } from "@/core/runs/monitor";
import { countUnknownCostCalls, pollRun } from "@/core/runs/monitor";
import { redactToolArgs } from "@/core/audit/tools";

function snapshot(state: RunSnapshot["run"]["state"]): RunSnapshot {
  return {
    run: {
      id: "run",
      associationId: "assoc",
      trigger: "test",
      state,
      costMicro: 0,
      steps: 1,
      maxSteps: 10,
      timeoutMs: 1_000,
      cancellationRequested: false,
      createdAt: "2026-11-28T00:00:00Z",
      updatedAt: "2026-11-28T00:00:00Z",
    },
    recentEvents: [],
    unknownCostCalls: 0,
  };
}

describe("tool trace safety", () => {
  it("records allowlisted arguments and redacts prompts, text, names, and queries", () => {
    const redacted = redactToolArgs({
      documentId: "doc-1",
      domain: "vendor.example",
      prompt: "secret prompt",
      text: "document body",
      legalName: "Fictional Vendor",
      query: "private search",
      nested: { token: "secret" },
    });
    expect(redacted).toEqual({
      documentId: "doc-1",
      domain: "vendor.example",
      prompt: "[redacted]",
      text: "[redacted]",
      legalName: "[redacted]",
      query: "[redacted]",
      nested: "[redacted]",
    });
  });

  it("counts only returned tool calls whose provider cost is unknown", () => {
    const base: RunSnapshot["recentEvents"][number] = {
      id: "event",
      type: "tool.returned",
      occurredAt: "2026-11-29T00:00:00Z",
      actorType: "agent",
      actorId: "boardreceipt",
      costMicro: 0,
    };
    expect(countUnknownCostCalls([
      { ...base, metadata: { costStatus: "unknown" } },
      { ...base, id: "known", metadata: { costStatus: "known" } },
      { ...base, id: "called", type: "tool.called", metadata: { costStatus: "unknown" } },
    ])).toBe(1);
  });
});

describe("run monitoring", () => {
  it("polls until a terminal state", async () => {
    const states: string[] = [];
    let calls = 0;
    await pollRun({
      runId: "run",
      signal: new AbortController().signal,
      intervalMs: 1,
      load: async () => snapshot(++calls === 2 ? "completed" : "observe"),
      onUpdate: (value) => states.push(value.run.state),
    });
    expect(states).toEqual(["observe", "completed"]);
  });

  it("retries transient polling failures without losing the live run", async () => {
    const states: string[] = [];
    let calls = 0;
    await pollRun({
      runId: "run",
      signal: new AbortController().signal,
      intervalMs: 1,
      load: async () => {
        calls += 1;
        if (calls < 3) throw new TypeError("Failed to fetch");
        return snapshot("completed");
      },
      onUpdate: (value) => states.push(value.run.state),
    });
    expect(calls).toBe(3);
    expect(states).toEqual(["completed"]);
  });

  it("stops when aborted", async () => {
    const controller = new AbortController();
    let calls = 0;
    const pending = pollRun({
      runId: "run",
      signal: controller.signal,
      intervalMs: 5,
      load: async () => { calls += 1; return snapshot("observe"); },
      onUpdate: () => undefined,
    });
    controller.abort();
    await pending;
    expect(calls).toBeLessThanOrEqual(1);
  });
});
