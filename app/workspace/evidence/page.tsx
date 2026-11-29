import { loadEvidenceLibrary } from "@/workspace/evidence-data";
import { EvidenceReader } from "@/ui/evidence-reader";

export default async function EvidencePage({ searchParams }: { searchParams: Promise<{ document?: string }> }) {
  const { document } = await searchParams;
  const evidence = await loadEvidenceLibrary();
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <p className="text-xs tracking-[0.18em] text-[var(--ink-soft)]">CASE FILE · ASSOCIATION EVIDENCE</p>
      <h1 className="mt-3 text-2xl font-semibold">Evidence library</h1>
      <p className="mt-2 text-sm text-[var(--ink-soft)]">Every decision line connects to a stored source a judge can open.</p>
      <div className="mt-6">
        {evidence.documents.length > 0
          ? <EvidenceReader key={document ?? "default"} initialDocumentId={document} {...evidence} />
          : <p className="border border-dashed border-[var(--rule)] p-6 text-sm text-[var(--ink-soft)]">No evidence documents have been ingested yet. Add an invoice or association record to the inbox.</p>}
      </div>
    </main>
  );
}
