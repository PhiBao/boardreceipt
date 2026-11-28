export function SourceExcerpt({ label, quote, url }: { label: string; quote: string; url?: string }) {
  const safeUrl = url && /^https?:\/\//i.test(url) ? url : undefined;
  return (
    <figure className="border-l-2 border-[var(--evidence)] bg-[var(--evidence-bg)] p-4">
      <figcaption className="font-mono text-[11px] uppercase tracking-wide text-[var(--evidence)]">
        {safeUrl ? <a href={safeUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">{label}</a> : label}
      </figcaption>
      <blockquote className="mt-3 font-[family-name:var(--font-newsreader)] text-lg leading-7">“{quote}”</blockquote>
    </figure>
  );
}
