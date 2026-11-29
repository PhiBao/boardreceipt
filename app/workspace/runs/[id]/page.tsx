import Link from "next/link";
import { getDecisionView } from "@/workspace/decision-view";
import { decisionReceiptDigest } from "@/core/decisions/receipt";
import { DecisionPanel } from "@/ui/decision-panel";
import { DecisionReceiptView } from "@/ui/decision-receipt";
import { WorkspaceLive } from "@/ui/workspace-live";
import { RunStatus } from "@/ui/run-status";

function money(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const view = await getDecisionView(id);

  if (!view.receipt || !view.invoice) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Link href="/workspace" className="text-xs underline underline-offset-4">← Today’s paper</Link>
        <h1 className="mt-4 text-2xl font-semibold">Run {id}</h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">No decision receipt is available yet.</p>
        <div className="mt-6"><WorkspaceLive runId={id} /></div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Link href="/workspace" className="text-xs underline underline-offset-4">← Today’s paper</Link>
      <header className="mt-4 border-b border-[var(--rule)] pb-5">
        <p className="font-mono text-[11px] tracking-wide text-[var(--ink-soft)]">CASE FILE · {view.invoice.number}</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{view.invoice.vendorName}</h1>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">
              {money(view.invoice.totalCents)} · issued {view.invoice.issuedAt.slice(0, 10)} · due {view.invoice.dueAt.slice(0, 10)}
            </p>
          </div>
          <p className="font-mono text-xs text-[var(--ink-soft)]">
            {view.snapshot.run.state} · {view.snapshot.run.steps}/{view.snapshot.run.maxSteps} steps · ${(view.snapshot.run.costMicro / 1_000_000).toFixed(4)}
          </p>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <section aria-label="Invoice lines" className="border border-[var(--rule)] bg-[var(--paper-raised)] p-5">
            <h2 className="text-sm font-semibold">Invoice lines</h2>
            <ul className="mt-3 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
              {view.invoice.lines.length > 0 ? view.invoice.lines.map((line) => (
                <li key={line.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <span>{line.description}</span><span className="font-mono text-xs">{money(line.amountCents)}</span>
                </li>
              )) : <li className="py-3 text-sm text-[var(--ink-soft)]">No extracted line items.</li>}
            </ul>
          </section>
          <DecisionReceiptView
            receipt={view.receipt}
            digest={decisionReceiptDigest(view.receipt)}
            action={view.action}
            auditEventId={view.auditEventId}
            sources={view.sources}
          />
        </div>
        <div className="space-y-6">
          <RunStatus snapshot={view.snapshot} />
          <a href={`/workspace/runs/${id}/trace`} className="inline-block text-xs font-semibold underline underline-offset-4">Download full trace</a>
          <DecisionPanel receipt={view.receipt} action={view.action} />
        </div>
      </div>
    </main>
  );
}
