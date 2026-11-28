import { listWorkspaceRuns } from "@/workspace/actions";
import { demoDocuments, demoFacts, demoLinks, demoMissingEvidence } from "@fixtures/demo/evidence";
import { EvidenceReader } from "@/ui/evidence-reader";

export default async function EvidenceDemoPage({ searchParams }: { searchParams: Promise<{ document?: string }> }) {
  const { document } = await searchParams;
  await listWorkspaceRuns();
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <p className="text-xs tracking-[0.18em] text-[var(--ink-soft)]">CASE FILE · BR-DEMO-001</p>
      <h1 className="mt-3 text-2xl font-semibold">Evidence behind the hold</h1>
      <p className="mt-2 text-sm text-[var(--ink-soft)]">Every decision line connects to a source a judge can open.</p>
      <div className="mt-6"><EvidenceReader key={document ?? "default"} initialDocumentId={document} documents={demoDocuments} facts={demoFacts} links={demoLinks} missingEvidence={demoMissingEvidence} /></div>
    </main>
  );
}
