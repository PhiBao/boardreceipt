export function StaleState({ sourceLabel, verifiedAt, reviewHref = "/workspace/evidence" }: {
  sourceLabel: string;
  verifiedAt: string;
  reviewHref?: string;
}) {
  return (
    <section role="status" aria-label="Stale source warning" className="border border-[var(--review)] bg-[var(--review-bg)] p-5">
      <p className="font-mono text-[11px] font-semibold tracking-wide text-[var(--review)]">STALE SOURCE</p>
      <h3 className="mt-2 text-lg font-semibold">The cited snapshot changed</h3>
      <p className="mt-2 text-sm">{sourceLabel} was last verified at {verifiedAt}. The past receipt is preserved; a new review is required.</p>
      <a href={reviewHref} className="mt-4 inline-block border border-[var(--review)] px-3 py-2 text-xs font-semibold text-[var(--review)]">
        Open source and request refresh
      </a>
    </section>
  );
}
