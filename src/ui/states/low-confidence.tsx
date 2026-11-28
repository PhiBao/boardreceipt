export function LowConfidenceState({ confidence, sources }: {
  confidence: number;
  sources: { label: string; href: string }[];
}) {
  return (
    <section role="status" aria-label="Low confidence review" className="border border-[var(--review)] bg-[var(--review-bg)] p-5">
      <p className="font-mono text-[11px] font-semibold tracking-wide text-[var(--review)]">REVIEW · {Math.round(confidence * 100)}% MATCH</p>
      <h3 className="mt-2 text-lg font-semibold">Compare the sources before deciding</h3>
      <p className="mt-2 text-sm">The match is ambiguous. Confidence never overrides a missing or failed rule.</p>
      <ul className="mt-3 space-y-2 text-sm">
        {sources.map((source) => <li key={source.href}><a href={source.href} className="underline underline-offset-4">{source.label}</a></li>)}
      </ul>
    </section>
  );
}
