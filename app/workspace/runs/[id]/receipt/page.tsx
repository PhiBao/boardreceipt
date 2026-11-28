import Link from "next/link";
import { getDecisionView } from "@/workspace/decision-view";
import { decisionReceiptDigest, renderDecisionReceipt } from "@/core/decisions/receipt";

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ hash?: string }>;
}) {
  const { id } = await params;
  const { hash } = await searchParams;
  const view = await getDecisionView(id);
  if (!view.receipt) return <main className="p-6">No decision receipt is available.</main>;

  const actual = decisionReceiptDigest(view.receipt);
  const verified = hash === actual;

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <Link href={`/workspace/runs/${id}`} className="text-xs underline underline-offset-4">← Decision</Link>
      <h1 className="mt-4 text-2xl font-semibold">Receipt verification</h1>
      <p
        role="status"
        className={`mt-3 border px-4 py-3 font-mono text-sm font-semibold ${verified ? "border-[var(--release)] text-[var(--release)]" : "border-[var(--hold)] text-[var(--hold)]"}`}
      >
        {verified ? "VERIFIED" : "MISMATCH"}
      </p>
      <p className="mt-3 break-all font-mono text-[10px] text-[var(--ink-soft)]">Expected SHA-256 {actual}</p>
      <pre className="mt-6 overflow-x-auto border border-[var(--rule)] bg-[var(--paper-raised)] p-5 font-mono text-xs leading-5">
        {renderDecisionReceipt(view.receipt)}
      </pre>
    </main>
  );
}
