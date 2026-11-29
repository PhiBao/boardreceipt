"use client";

import { useCallback } from "react";
import { getWorkspaceRun } from "@/workspace/actions";
import { useRun } from "./use-run";
import { RunStatus } from "./run-status";
import { StopButton } from "./stop-button";

export function WorkspaceLive({ runId }: { runId: string }) {
  const load = useCallback(async (id: string) => getWorkspaceRun(id), []);
  const { snapshot, error } = useRun(runId, load);
  const active = snapshot && !["completed", "held", "review", "cancelled", "failed"].includes(snapshot.run.state);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">Live run</h2>
        {active ? <StopButton runId={runId} /> : null}
      </div>
      {error ? <p role="alert" className="text-sm text-[var(--hold)]">{error}</p> : null}
      <RunStatus snapshot={snapshot} />
      <a href={`/workspace/runs/${runId}/trace`} className="mt-3 inline-block text-xs font-semibold underline underline-offset-4">
        Download full trace
      </a>
    </section>
  );
}
