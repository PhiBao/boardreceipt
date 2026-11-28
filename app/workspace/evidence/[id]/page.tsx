import Link from "next/link";
import { notFound } from "next/navigation";
import { database } from "@/db/client";
import { workspaceContext } from "@/workspace/context";
import { SourceExcerpt } from "@/ui/source-excerpt";

function displayValue(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value) ?? String(value);
}

export default async function EvidenceDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await workspaceContext();
  const result = await database.query(
    `SELECT id, kind, file_name, text, sha256, source_url, received_at
     FROM documents WHERE id=$1 AND association_id=$2`,
    [id, context.associationId],
  );
  const document = result.rows[0];
  if (!document) notFound();

  const facts = await database.query(
    `SELECT id, type, payload, confidence, extractor_version FROM facts
     WHERE document_id=$1 ORDER BY created_at, id`,
    [id],
  );

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <Link href="/workspace/evidence" className="text-xs underline underline-offset-4">← Evidence library</Link>
      <p className="mt-4 font-mono text-[11px] tracking-wide text-[var(--ink-soft)]">{document.kind.toUpperCase()} · {document.id}</p>
      <h1 className="mt-2 text-2xl font-semibold">{document.file_name}</h1>
      <dl className="mt-4 grid gap-3 border-y border-[var(--rule)] py-4 text-xs sm:grid-cols-2">
        <div><dt className="text-[var(--ink-soft)]">SHA-256</dt><dd className="mt-1 break-all font-mono">{document.sha256}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Received</dt><dd className="mt-1 font-mono">{new Date(document.received_at).toISOString()}</dd></div>
      </dl>

      <div className="mt-6">
        {document.text ? (
          <SourceExcerpt label={document.file_name} quote={document.text} url={document.source_url ?? undefined} />
        ) : (
          <p className="border border-dashed border-[var(--rule)] p-4 text-sm">No text excerpt is stored for this document.</p>
        )}
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Extracted facts</h2>
        {facts.rows.length > 0 ? (
          <ul className="mt-3 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
            {facts.rows.map((fact) => (
              <li key={fact.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{fact.type}</h3>
                  <span className="font-mono text-[10px] text-[var(--ink-soft)]">
                    {Math.round(Number(fact.confidence) * 100)}% · {fact.extractor_version}
                  </span>
                </div>
                <dl className="mt-2 space-y-1 text-sm">
                  {Object.entries(fact.payload as Record<string, unknown>).map(([key, value]) => (
                    <div key={key} className="grid gap-1 sm:grid-cols-[160px_minmax(0,1fr)]">
                      <dt className="text-[var(--ink-soft)]">{key}</dt><dd>{displayValue(value)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-[var(--ink-soft)]">No extracted facts are stored.</p>}
      </section>
    </main>
  );
}
