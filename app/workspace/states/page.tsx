import { workspaceContext } from "@/workspace/context";
import type { FailureCode } from "@/core/errors/map";
import { EmptyState } from "@/ui/states/empty";
import { ErrorState } from "@/ui/states/error";
import { StaleState } from "@/ui/states/stale";
import { LowConfidenceState } from "@/ui/states/low-confidence";
import { CancelledState } from "@/ui/states/cancelled";

const errorFixtures: { code: FailureCode; label: string }[] = [
  { code: "parser_failure", label: "Malformed invoice" },
  { code: "model_refusal", label: "Live extraction refusal" },
  { code: "provider_outage", label: "Treg outage" },
  { code: "storage_failure", label: "Object storage unavailable" },
  { code: "role_denied", label: "Viewer tries to export" },
  { code: "duplicate_blocked", label: "Duplicate invoice" },
  { code: "evidence_conflict", label: "Contract and minutes disagree" },
];

export default async function StatesPage() {
  await workspaceContext();
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <p className="font-mono text-[11px] tracking-wide text-[var(--ink-soft)]">DESIGNED FAILURE STATES</p>
      <h1 className="mt-2 text-2xl font-semibold">Every failure stops safely</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--ink-soft)]">
        These labeled fixtures prove the copy, trace IDs, and safe next steps for parser, model, provider, storage, role, duplicate, conflict, stale, low-confidence, empty, and cancellation states. None can release an invoice.
      </p>

      <div className="mt-8 space-y-8">
        <section aria-labelledby="empty-fixture">
          <h2 id="empty-fixture" className="text-sm font-semibold">Fixture · missing evidence</h2>
          <div className="mt-3"><EmptyState missingArtifacts={["Signed contract", "Board approval record"]} /></div>
        </section>

        {errorFixtures.map((fixture) => (
          <section key={fixture.code} aria-labelledby={`fixture-${fixture.code}`}>
            <h2 id={`fixture-${fixture.code}`} className="text-sm font-semibold">Fixture · {fixture.label}</h2>
            <div className="mt-3"><ErrorState code={fixture.code} traceId={`trace-fixture-${fixture.code}`} /></div>
          </section>
        ))}

        <section aria-labelledby="stale-fixture">
          <h2 id="stale-fixture" className="text-sm font-semibold">Fixture · changed statute hash</h2>
          <div className="mt-3"><StaleState sourceLabel="Florida Statutes §720.3055" verifiedAt="2026-11-28T09:30:13Z" /></div>
        </section>

        <section aria-labelledby="confidence-fixture">
          <h2 id="confidence-fixture" className="text-sm font-semibold">Fixture · ambiguous contract match</h2>
          <div className="mt-3"><LowConfidenceState confidence={0.54} sources={[
            { label: "Contract A · scope excerpt", href: "/workspace/evidence?document=doc-contract-2026" },
            { label: "Contract B · scope excerpt", href: "/workspace/evidence?document=doc-minutes-november" },
          ]} /></div>
        </section>

        <section aria-labelledby="cancelled-fixture">
          <h2 id="cancelled-fixture" className="text-sm font-semibold">Fixture · stop during sandbox action</h2>
          <div className="mt-3"><CancelledState stoppedAt="2026-11-28T10:14:00Z" cancelledStep="act" /></div>
        </section>
      </div>
    </main>
  );
}
