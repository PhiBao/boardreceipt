import type { DecisionReceipt, SandboxAction } from "@/core/contracts";
import { OutcomeStamp } from "./outcome-stamp";

const nextActionLabels: Record<DecisionReceipt["permittedNextAction"], string> = {
  approve_for_payment: "Approve in the sandbox ledger only",
  hold: "Keep the invoice on hold",
  request_documents: "Request the missing documents",
  review: "Send for treasurer review",
  none: "No further action; duplicate blocked",
};

export function DecisionPanel({ receipt, action }: { receipt: DecisionReceipt; action?: SandboxAction }) {
  const paymentBlocked = receipt.outcome !== "release" || receipt.permittedNextAction !== "approve_for_payment";

  return (
    <section aria-label="Decision panel" className="border border-[var(--rule)] bg-[var(--paper-raised)] p-4">
      <OutcomeStamp outcome={receipt.outcome} />
      <p className="mt-4 text-sm leading-6">{receipt.reason}</p>

      <div className="mt-5 border-t border-[var(--rule)] pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Permitted next action</h3>
        <p data-permitted-action={receipt.permittedNextAction} className="mt-2 text-sm font-semibold">
          {nextActionLabels[receipt.permittedNextAction]}
        </p>
        {paymentBlocked ? (
          <p className="mt-2 text-xs text-[var(--hold)]">Payment approval is not permitted by this decision.</p>
        ) : (
          <p className="mt-2 text-xs text-[var(--ink-soft)]">No production payment connector is enabled.</p>
        )}
      </div>

      <div className="mt-5 border-t border-[var(--rule)] pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Missing artifacts</h3>
        {receipt.missingArtifacts.length > 0 ? (
          <ul className="mt-2 space-y-2 text-sm">
            {receipt.missingArtifacts.map((artifact) => <li key={artifact}>— {artifact}</li>)}
          </ul>
        ) : <p className="mt-2 text-sm">None.</p>}
      </div>

      <div className="mt-5 border-t border-[var(--rule)] pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Sandbox result</h3>
        {action ? (
          <p className="mt-2 font-mono text-xs">
            {action.type} · {action.status}<br />
            <span className="text-[var(--ink-soft)]">{action.id}</span>
          </p>
        ) : <p className="mt-2 text-sm">No sandbox action recorded.</p>}
      </div>
    </section>
  );
}
