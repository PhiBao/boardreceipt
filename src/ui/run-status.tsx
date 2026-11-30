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
        <div><dt className="text-[var(--ink-soft)]">Cost</dt><dd>${(snapshot.run.costMicro / 1_000_000).toFixed(4)}{snapshot.unknownCostCalls > 0 ? ` + ${snapshot.unknownCostCalls} unknown` : ""}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Stop</dt><dd>{snapshot.run.cancellationRequested ? "Requested" : "Ready"}</dd></div>
      </dl>
      {snapshot.decision ? (
        <p className="mt-4 border-l-2 border-[var(--evidence)] pl-3 text-sm">{snapshot.decision.reason}</p>
      ) : null}
      {snapshot.recentEvents.length > 0 ? (
        <div className="mt-5 border-t border-[var(--rule)] pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Run timeline</h3>
          <ol aria-label="Run timeline" aria-live="polite" className="mt-3 space-y-3">
            {snapshot.recentEvents.map((event) => {
              const summary = typeof event.metadata?.summary === "string" ? event.metadata.summary : event.outputRef;
              const status = typeof event.metadata?.status === "string" ? event.metadata.status : undefined;
              const duration = typeof event.metadata?.durationMs === "number" ? `${event.metadata.durationMs}ms` : undefined;
              const rules = Array.isArray(event.metadata?.ruleVersions) ? event.metadata.ruleVersions.map(String).join(", ") : undefined;
              return (
                <li key={event.id} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 text-xs">
                  <span className="font-mono text-[var(--ink-soft)]">{new Date(event.occurredAt).toLocaleTimeString([], { hour12: false })}</span>
                  <span>
                    <span className="font-mono">{event.type}</span>
                    {event.tool ? <span className="text-[var(--ink-soft)]"> · {event.tool}</span> : null}
                    {summary ? <span className="mt-1 block break-all text-[var(--ink-soft)]">{summary}</span> : null}
                    {status || duration ? <span className="mt-1 block font-mono text-[var(--ink-soft)]">{[status, duration].filter(Boolean).join(" · ")}</span> : null}
                    {rules ? <span className="mt-1 block font-mono text-[var(--ink-soft)]">Rules: {rules}</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </section>
  );
}
