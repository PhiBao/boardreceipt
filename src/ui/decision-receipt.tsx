import type { DecisionReceipt, SandboxAction } from "@/core/contracts";
import type { DecisionSource } from "@/workspace/decision-view";
import { OutcomeStamp } from "./outcome-stamp";

export function DecisionReceiptView({
  receipt,
  digest,
  action,
  auditEventId,
  sources,
}: {
  receipt: DecisionReceipt;
  digest: string;
  action?: SandboxAction;
  auditEventId?: string;
  sources: DecisionSource[];
}) {
  const sourceIds = new Set(sources.map((source) => source.id));

  return (
    <article aria-label="Decision receipt" className="border border-[var(--rule)] bg-[var(--paper-raised)]">
      <header className="border-b border-[var(--rule)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] tracking-wide text-[var(--ink-soft)]">DECISION RECEIPT</p>
            <h2 className="mt-2 text-xl font-semibold">{receipt.id}</h2>
          </div>
          <OutcomeStamp outcome={receipt.outcome} />
        </div>
        <p className="mt-4 text-sm leading-6">{receipt.reason}</p>
      </header>

      <dl className="grid gap-4 border-b border-[var(--rule)] p-5 text-sm sm:grid-cols-2">
        <div><dt className="text-[var(--ink-soft)]">Invoice</dt><dd className="mt-1 font-mono text-xs">{receipt.invoiceId}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Run</dt><dd className="mt-1 font-mono text-xs">{receipt.runId}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Created</dt><dd className="mt-1">{new Date(receipt.createdAt).toISOString()}</dd></div>
        <div><dt className="text-[var(--ink-soft)]">Permitted action</dt><dd className="mt-1 font-mono text-xs">{receipt.permittedNextAction}</dd></div>
      </dl>

      <section className="border-b border-[var(--rule)] p-5">
        <h3 className="text-sm font-semibold">Evidence</h3>
        <ol className="mt-3 space-y-4">
          {receipt.evidenceLinks.map((link, index) => (
            <li key={link.id} className="border-l-2 border-[var(--evidence)] pl-4">
              <p className="font-mono text-[11px] font-semibold text-[var(--evidence)]">
                {index + 1}. {link.relation.toUpperCase()}
              </p>
              <p className="mt-1 text-sm">{link.note ?? "Evidence linked to this decision."}</p>
              <blockquote className="mt-2 font-[family-name:var(--font-newsreader)] text-base leading-6">
                “{link.source.quote}”
              </blockquote>
              <p className="mt-2 font-mono text-[10px] text-[var(--ink-soft)]">
                {link.source.documentId} · {link.source.kind} · {link.source.locator}
              </p>
              {sourceIds.has(link.source.documentId) ? (
                <a
                  href={`/workspace/evidence/${encodeURIComponent(link.source.documentId)}`}
                  className="mt-2 inline-block text-xs font-semibold underline underline-offset-4"
                >
                  Open source document
                </a>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-5 border-b border-[var(--rule)] p-5 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Rule versions</h3>
          <ul className="mt-2 space-y-1 font-mono text-xs">
            {receipt.ruleVersions.map((version) => <li key={version}>{version}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Missing artifacts</h3>
          {receipt.missingArtifacts.length > 0 ? (
            <ul className="mt-2 space-y-1 text-sm">
              {receipt.missingArtifacts.map((artifact) => <li key={artifact}>— {artifact}</li>)}
            </ul>
          ) : <p className="mt-2 text-sm">None.</p>}
        </div>
      </section>

      <section className="border-b border-[var(--rule)] p-5">
        <h3 className="text-sm font-semibold">Sandbox action</h3>
        {action ? (
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-[var(--ink-soft)]">Type</dt><dd className="mt-1 font-mono text-xs">{action.type}</dd></div>
            <div><dt className="text-[var(--ink-soft)]">Status</dt><dd className="mt-1 font-mono text-xs">{action.status}</dd></div>
            <div className="sm:col-span-2"><dt className="text-[var(--ink-soft)]">Idempotency key</dt><dd className="mt-1 break-all font-mono text-xs">{action.idempotencyKey}</dd></div>
          </dl>
        ) : <p className="mt-2 text-sm">No sandbox action is attached to this receipt.</p>}
      </section>

      <footer className="p-5">
        <h3 className="text-sm font-semibold">Verification</h3>
        <p className="mt-2 break-all font-mono text-[10px] text-[var(--ink-soft)]">SHA-256 {digest}</p>
        {auditEventId ? <p className="mt-2 font-mono text-[10px] text-[var(--ink-soft)]">Audit event {auditEventId}</p> : null}
        <a
          href={`/workspace/runs/${encodeURIComponent(receipt.runId)}/receipt?hash=${digest}`}
          className="mt-3 inline-block border border-[var(--ink)] px-3 py-2 text-xs font-semibold"
        >
          Verify receipt
        </a>
      </footer>
    </article>
  );
}
