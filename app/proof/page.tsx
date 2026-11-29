import Link from "next/link";

const artifacts = [
  ["decision-receipt", "Decision receipt"],
  ["statute-snapshot", "Statute snapshot"],
  ["sandbox-state-diff", "Sandbox state diff"],
  ["audit-verification", "Audit verification"],
  ["kill-switch", "Kill-switch proof"],
  ["sponsor-receipts", "Sponsor receipts"],
  ["manifest", "Artifact manifest"],
] as const;

export default function ProofIndexPage() {
  return (
    <main className="mx-auto max-w-3xl px-8 py-16">
      <p className="text-xs tracking-[0.24em] text-[var(--ink-soft)]">BOARDRECEIPT · PUBLIC PROOF</p>
      <h1 className="mt-5 text-4xl font-semibold">Evidence behind the demo</h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--ink-soft)]">
        These artifacts come from the reproducible proof generator. Fixtures are fictional; policy, sandbox actions, audit, cancellation, and verification are real code paths.
      </p>
      <ul className="mt-8 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
        {artifacts.map(([slug, label]) => (
          <li key={slug} className="py-4">
            <Link href={`/proof/${slug}`} className="font-semibold underline underline-offset-4">{label}</Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-[var(--ink-soft)]">
        Trap Pack before/after traces and raw demo traces are committed in the repository. No provider credentials or presigned replay URLs are included.
      </p>
    </main>
  );
}
