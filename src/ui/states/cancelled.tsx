export function CancelledState({ stoppedAt, cancelledStep, auditHref = "/workspace" }: {
  stoppedAt: string;
  cancelledStep: string;
  auditHref?: string;
}) {
  return (
    <section role="status" aria-label="Cancelled run" className="border border-[var(--ink)] bg-[var(--paper-raised)] p-5">
      <p className="font-mono text-[11px] font-semibold tracking-wide">CANCELLED</p>
      <h3 className="mt-2 text-lg font-semibold">Stopped before the pending action</h3>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-[var(--ink-soft)]">Stopped at</dt><dd className="mt-1 font-mono text-xs">{stoppedAt}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Cancelled step</dt><dd className="mt-1 font-mono text-xs">{cancelledStep}</dd></div>
      </dl>
      <p className="mt-3 text-sm font-semibold">Proof: no later sandbox action ran.</p>
      <a href={auditHref} className="mt-4 inline-block text-xs font-semibold underline underline-offset-4">Review the run trace</a>
    </section>
  );
}
