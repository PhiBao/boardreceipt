import type { RunSnapshot } from "@/core/runs/monitor";

export function RunStatus({ snapshot }: { snapshot: RunSnapshot | null }) {
  if (!snapshot) {
    return <p className="text-sm text-[var(--ink-soft)]">Waiting for the first run event…</p>;
  }

  return (
    <section aria-label="Run status" className="border border-[var(--rule)] bg-[var(--paper-raised)] p-4">
      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-xs text-[var(--ink-soft)]">{snapshot.run.id}</p>
        <p className="text-sm font-semibold uppercase tracking-wide">{snapshot.run.state}</p>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-4 text-sm">
        <div><dt className="text-[var(--ink-soft)]">Steps</dt><dd>{snapshot.run.steps}/{snapshot.run.maxSteps}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Cost</dt><dd>${(snapshot.run.costMicro / 1_000_000).toFixed(4)}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Stop</dt><dd>{snapshot.run.cancellationRequested ? "Requested" : "Ready"}</dd></div>
      </dl>
      {snapshot.decision ? (
        <p className="mt-4 border-l-2 border-[var(--evidence)] pl-3 text-sm">{snapshot.decision.reason}</p>
      ) : null}
    </section>
  );
}
