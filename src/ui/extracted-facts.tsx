export function ExtractedFacts({ facts }: { facts: readonly { id: string; label: string; value: string; documentId: string }[] }) {
  return (
    <ul className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
      {facts.map((fact) => (
        <li key={fact.id} id={fact.id} className="grid gap-1 px-3 py-3 sm:grid-cols-[1fr_1fr]">
          <span className="text-sm font-medium">{fact.label}</span>
          <span className="text-sm text-[var(--ink-soft)]">{fact.value}</span>
          <span className="font-mono text-[10px] text-[var(--ink-soft)] sm:col-span-2">{fact.documentId}</span>
        </li>
      ))}
    </ul>
  );
}
