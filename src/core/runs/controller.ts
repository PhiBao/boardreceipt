import { database } from "@/db/client";
import { runContextSchema, type RunContext } from "@/core/contracts";
import { appendAuditEvent } from "@/core/audit/log";
import { assertTransition, isTerminal, type RunState } from "./machine";

export class RunCancelledError extends Error {
  constructor() {
    super("Run cancelled");
    this.name = "RunCancelledError";
  }
}

export class RunLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RunLimitError";
  }
}

export interface RunStep {
  name: string;
  state: RunState;
  next: RunState;
  handler: (signal: AbortSignal) => Promise<unknown>;
  retries?: number;
  costMicro?: number;
}

export interface RunControllerOptions {
  maxCostMicro?: number;
  persist?: (context: RunContext) => Promise<void>;
  audit?: typeof appendAuditEvent;
  completedSteps?: string[];
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new RunCancelledError());

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new RunCancelledError());
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export class RunController {
  readonly context: RunContext;
  private readonly abortController = new AbortController();
  private readonly completed: Set<string>;
  private readonly maxCostMicro: number;
  private readonly persist?: (context: RunContext) => Promise<void>;
  private readonly audit: typeof appendAuditEvent;
  private cancellation?: Promise<void>;

  constructor(context: RunContext, options: RunControllerOptions = {}) {
    this.context = runContextSchema.parse(context);
    this.completed = new Set(options.completedSteps ?? []);
    this.maxCostMicro = options.maxCostMicro ?? 1_000_000;
    this.persist = options.persist;
    this.audit = options.audit ?? appendAuditEvent;
  }

  get state(): RunState {
    return this.context.state;
  }

  get signal(): AbortSignal {
    return this.abortController.signal;
  }

  async transition(next: RunState): Promise<void> {
    if (this.abortController.signal.aborted && next !== "cancelled") {
      throw new RunCancelledError();
    }
    assertTransition(this.context.state, next);
    this.context.state = next;
    this.context.updatedAt = new Date().toISOString();
    await this.save();
  }

  async run(steps: RunStep[], options: { complete?: boolean } = {}): Promise<RunContext> {
    for (const step of steps) {
      if (this.completed.has(step.name)) continue;
      if (this.abortController.signal.aborted) throw new RunCancelledError();

      if (this.context.state !== step.state) {
        await this.transition(step.state);
      }
      await this.executeStep(step);
      this.completed.add(step.name);
      await this.audit({
        associationId: this.context.associationId,
        runId: this.context.id,
        actorType: "agent",
        actorId: "boardreceipt",
        type: "step.completed",
        inputRefs: [step.name],
        outputRef: step.name,
        costMicro: step.costMicro ?? 0,
      });
      await this.transition(step.next);
    }

    if (options.complete !== false && !isTerminal(this.context.state)) {
      await this.transition("completed");
    }
    return this.context;
  }

  async executeStep(step: RunStep): Promise<unknown> {
    if (this.abortController.signal.aborted) throw new RunCancelledError();
    if (this.context.steps + 1 > this.context.maxSteps) {
      throw new RunLimitError("Maximum step count reached");
    }

    const estimatedCost = step.costMicro ?? 0;
    if (this.context.costMicro + estimatedCost > this.maxCostMicro) {
      throw new RunLimitError("Maximum run cost reached");
    }

    this.context.steps += 1;
    await this.save();

    const retries = step.retries ?? 0;
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      if (this.abortController.signal.aborted) throw new RunCancelledError();

      let timeout: NodeJS.Timeout | undefined;
      try {
        const operation = abortable(step.handler(this.abortController.signal), this.abortController.signal);
        const deadline = new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new RunLimitError(`Step timed out: ${step.name}`)), this.context.timeoutMs);
        });
        const result = await Promise.race([operation, deadline]);
        this.context.costMicro += estimatedCost;
        this.context.updatedAt = new Date().toISOString();
        await this.save();
        return result;
      } catch (error) {
        lastError = error;
        if (error instanceof RunCancelledError) throw error;
        if (attempt >= retries) break;
      } finally {
        if (timeout) clearTimeout(timeout);
      }
    }

    await this.transition("failed").catch(() => undefined);
    throw lastError;
  }

  requestCancel(options: { actorId?: string; reason?: string; audit?: boolean } = {}): Promise<void> {
    if (isTerminal(this.context.state)) return Promise.resolve();
    if (this.cancellation) return this.cancellation;
    this.context.cancellationRequested = true;
    this.abortController.abort();
    this.cancellation = (async () => {
      await this.transition("cancelled");
      if (options.audit !== false) {
        await this.audit({
          associationId: this.context.associationId,
          runId: this.context.id,
          actorType: "user",
          actorId: options.actorId ?? "operator",
          type: "run.cancelled",
          inputRefs: [],
          outputRef: options.reason ?? "operator stop",
          costMicro: 0,
        });
      }
    })();
    return this.cancellation;
  }

  private async save(): Promise<void> {
    this.context.updatedAt = new Date().toISOString();
    await this.persist?.(this.context);
  }
}

export async function loadRunController(runId: string): Promise<RunController> {
  const result = await database.query(
    `SELECT id, association_id, trigger, state, cost_micro, steps, max_steps,
            timeout_ms, cancellation_requested, created_at, updated_at
     FROM runs WHERE id = $1`,
    [runId],
  );
  const row = result.rows[0];
  if (!row) throw new Error(`Run not found: ${runId}`);

  const completed = await database.query(
    `SELECT output_ref FROM audit_events
     WHERE run_id = $1 AND type = 'step.completed'
     ORDER BY occurred_at ASC, id ASC`,
    [runId],
  );

  const controller = new RunController({
    id: row.id,
    associationId: row.association_id,
    trigger: row.trigger,
    state: row.state,
    costMicro: Number(row.cost_micro),
    steps: Number(row.steps),
    maxSteps: Number(row.max_steps),
    timeoutMs: Number(row.timeout_ms),
    cancellationRequested: row.cancellation_requested,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  }, {
    completedSteps: completed.rows.map((event) => event.output_ref).filter(Boolean),
    persist: async (context) => {
      await database.query(
        `UPDATE runs SET state=$2, cost_micro=$3, steps=$4, cancellation_requested=$5, updated_at=$6
         WHERE id=$1`,
        [context.id, context.state, context.costMicro, context.steps, context.cancellationRequested, context.updatedAt],
      );
    },
  });
  if (row.cancellation_requested) void controller.requestCancel({ audit: false }).catch(() => undefined);
  return controller;
}
