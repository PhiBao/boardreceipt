export function EvidenceLink({ relation, note, source, factId }: { relation: string; note: string; source: string; factId?: string }) {
  return (
    <a href={factId ? `#${factId}` : undefined} className="evidence-thread group block border-l-2 border-[var(--hold)] pl-4">
      <span className="font-mono text-[11px] font-semibold text-[var(--hold)]">{relation}</span>
      <span className="mt-1 block text-sm">{note}</span>
      <span className="mt-1 block font-mono text-[10px] text-[var(--ink-soft)]">{source}</span>
    </a>
  );
}
