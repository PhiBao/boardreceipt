import { describe, expect, it } from "vitest";
import type { RunContext } from "@/core/contracts";
import { RunController, RunCancelledError, RunLimitError } from "@/core/runs/controller";

function context(overrides: Partial<RunContext> = {}): RunContext {
  return {
    id: "run-test",
    associationId: "assoc-test",
    trigger: "test",
    state: "observe",
    costMicro: 0,
    steps: 0,
    maxSteps: 10,
    timeoutMs: 1_000,
    cancellationRequested: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const noopAudit = async () => ({
  id: "audit",
  associationId: "assoc-test",
  actorType: "system" as const,
  actorId: "test",
  type: "test",
  occurredAt: new Date().toISOString(),
  inputRefs: [],
  costMicro: 0,
  hash: "a".repeat(64),
});

describe("run controller", () => {
  it("cancels a slowed action and prevents later steps", async () => {
    const controller = new RunController(context(), { audit: noopAudit });
    let laterRan = false;

    const run = controller.run([
      {
        name: "slow",
        state: "observe",
        next: "normalize",
        handler: (signal) => new Promise((resolve) => {
          signal.addEventListener("abort", () => resolve("cancelled"), { once: true });
        }),
      },
      {
        name: "later",
        state: "normalize",
        next: "completed",
        handler: async () => { laterRan = true; },
      },
    ]);

    const cancelled = expect(run).rejects.toBeInstanceOf(RunCancelledError);
    await controller.requestCancel();
    await cancelled;
    expect(laterRan).toBe(false);
    expect(controller.context.cancellationRequested).toBe(true);
  });

  it("stops at the cost cap", async () => {
    const controller = new RunController(context(), { maxCostMicro: 10, audit: noopAudit });
    await expect(controller.executeStep({
      name: "expensive",
      state: "observe",
      next: "normalize",
      costMicro: 11,
      handler: async () => "done",
    })).rejects.toBeInstanceOf(RunLimitError);
  });

  it("stops at the step cap", async () => {
    const controller = new RunController(context({ maxSteps: 1 }), { audit: noopAudit });
    await controller.executeStep({ name: "one", state: "observe", next: "normalize", handler: async () => "done" });
    await expect(controller.executeStep({ name: "two", state: "normalize", next: "match", handler: async () => "done" }))
      .rejects.toBeInstanceOf(RunLimitError);
  });

  it("skips completed steps when resuming", async () => {
    const controller = new RunController(context(), { audit: noopAudit, completedSteps: ["observe"] });
    let observed = false;
    await controller.run([
      { name: "observe", state: "observe", next: "normalize", handler: async () => { observed = true; } },
      { name: "normalize", state: "normalize", next: "match", handler: async () => "ok" },
      { name: "match", state: "match", next: "verify", handler: async () => "ok" },
      { name: "verify", state: "verify", next: "decide", handler: async () => "ok" },
      { name: "decide", state: "decide", next: "act", handler: async () => "ok" },
      { name: "act", state: "act", next: "record", handler: async () => "ok" },
      { name: "record", state: "record", next: "completed", handler: async () => "ok" },
    ]);
    expect(observed).toBe(false);
    expect(controller.context.state).toBe("completed");
  });
});
