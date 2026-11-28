import type { DecisionReceipt } from "@/core/contracts";

const appearance = {
  release: { color: "var(--release)", background: "var(--release-bg)", label: "RELEASE" },
  hold: { color: "var(--hold)", background: "var(--hold-bg)", label: "HOLD" },
  review: { color: "var(--review)", background: "var(--review-bg)", label: "REVIEW" },
} as const;

function OutcomeShape({ outcome }: { outcome: DecisionReceipt["outcome"] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2.5">
      {outcome === "release" ? (
        <><circle cx="24" cy="24" r="18" /><path d="m15 24 6 6 12-13" /></>
      ) : outcome === "hold" ? (
        <><path d="M16 5h16l11 11v16L32 43H16L5 32V16Z" /><path d="M16 24h16" /></>
      ) : (
        <><path d="m24 4 20 20-20 20L4 24Z" /><path d="M24 15v12" /><path d="M24 33h.01" /></>
      )}
    </svg>
  );
}

export function OutcomeStamp({ outcome }: { outcome: DecisionReceipt["outcome"] }) {
  const style = appearance[outcome];
  return (
    <span
      data-outcome={outcome}
      className="inline-flex items-center gap-3 border px-3 py-2"
      style={{ color: style.color, background: style.background, borderColor: style.color }}
    >
      <OutcomeShape outcome={outcome} />
      <span className="font-mono text-sm font-semibold tracking-[0.12em]">{style.label}</span>
    </span>
  );
}
