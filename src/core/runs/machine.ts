import type { RunContext } from "@/core/contracts";

export type RunState = RunContext["state"];

const transitions: Record<RunState, RunState[]> = {
  observe: ["normalize", "held", "review", "cancelled", "failed"],
  normalize: ["match", "completed", "held", "review", "cancelled", "failed"],
  match: ["verify", "completed", "held", "review", "cancelled", "failed"],
  verify: ["decide", "held", "review", "cancelled", "failed"],
  decide: ["act", "held", "review", "cancelled", "failed"],
  act: ["record", "held", "review", "cancelled", "failed"],
  record: ["completed", "held", "review", "cancelled", "failed"],
  completed: [],
  held: [],
  review: [],
  cancelled: [],
  failed: [],
};

export function assertTransition(from: RunState, to: RunState): void {
  if (!transitions[from].includes(to)) {
    throw new Error(`Invalid run transition: ${from} -> ${to}`);
  }
}

export function isTerminal(state: RunState): boolean {
  return transitions[state].length === 0;
}
