import { describe, expect, it } from "vitest";
import type { RunSnapshot } from "@/core/runs/monitor";
import { pollRun } from "@/core/runs/monitor";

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
  };
}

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
