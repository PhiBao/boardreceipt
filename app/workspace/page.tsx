import { listWorkspaceRuns } from "@/workspace/actions";
import { RunList } from "@/ui/run-list";
import { RunLauncher } from "@/ui/run-launcher";
import { WorkspaceLive } from "@/ui/workspace-live";
import { StopEverythingButton } from "@/ui/stop-everything";
import { workspaceContext } from "@/workspace/context";
import { isAssociationInboxPaused } from "@/core/runs/cancel";

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { run } = await searchParams;
  const runs = await listWorkspaceRuns();
  const ctx = await workspaceContext();
  const paused = await isAssociationInboxPaused(ctx.associationId);

  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[240px_minmax(0,1fr)_360px]">
      <aside>
        <h1 className="text-xl font-semibold">Today’s paper</h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">Evidence and decisions for {ctx.associationName}.</p>
        <div className="mt-6"><RunList runs={runs} selectedId={run} /></div>
      </aside>

      <section className="min-w-0 border border-[var(--rule)] bg-[var(--paper-raised)] p-5">
        <p className="text-xs tracking-[0.18em] text-[var(--ink-soft)]">CASE FILE</p>
        <h2 className="mt-3 text-2xl font-semibold">Incoming invoices</h2>
        <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
          Add a document to the association inbox. The worker reads, extracts, verifies, decides, and records the result without further clicks.
        </p>
        <div className="mt-6"><RunLauncher /></div>
        <div className="mt-4"><StopEverythingButton paused={paused} /></div>
      </section>

      <aside className="min-w-0">
        {run ? <WorkspaceLive runId={run} /> : <p className="text-sm text-[var(--ink-soft)]">Select or start a run to see live status.</p>}
      </aside>
    </main>
  );
}
