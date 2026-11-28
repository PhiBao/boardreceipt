export function EmptyState({ title = "No evidence yet", missingArtifacts }: { title?: string; missingArtifacts: string[] }) {
  return (
    <section aria-label="Empty state" className="border border-dashed border-[var(--rule-strong)] bg-[var(--paper-raised)] p-5">
      <p className="font-mono text-[11px] font-semibold tracking-wide text-[var(--ink-soft)]">EMPTY</p>
      <h3 className="mt-2 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm">A release decision cannot be made until the required evidence is present.</p>
      <ul className="mt-3 space-y-1 text-sm text-[var(--ink-soft)]">
        {missingArtifacts.map((artifact) => <li key={artifact}>— {artifact}</li>)}
      </ul>
    </section>
  );
}
