import Link from "next/link";
import { canExportBoardPacket } from "@/core/packets/export";
import { workspaceContext } from "@/workspace/context";
import { listPacketDecisions } from "@/workspace/packet-data";
import { PacketExportButton } from "@/ui/packet-export";

function money(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export default async function PacketsPage() {
  const context = await workspaceContext();
  const decisions = await listPacketDecisions(context);
  const allowed = canExportBoardPacket(context.role);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <p className="font-mono text-[11px] tracking-wide text-[var(--ink-soft)]">BOARD RECORDS</p>
      <h1 className="mt-2 text-2xl font-semibold">Draft board packets</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--ink-soft)]">
        Each export includes the invoice summary, decision receipt, cited sources, and a redaction notice. Packets remain drafts until the board approves them.
      </p>
      {!allowed ? (
        <p className="mt-5 border border-[var(--review)] bg-[var(--review-bg)] p-4 text-sm text-[var(--review)]">
          Viewer role can review receipts but cannot export restricted board packets.
        </p>
      ) : null}

      {decisions.length > 0 ? (
        <ul className="mt-6 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
          {decisions.map((decision) => (
            <li key={decision.id} className="grid gap-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link href={`/workspace/runs/${decision.runId}`} className="text-sm font-semibold underline underline-offset-4">
                    {decision.invoiceNumber} · {decision.vendorName}
                  </Link>
                  <span className="font-mono text-[11px] uppercase text-[var(--ink-soft)]">{decision.outcome}</span>
                </div>
                <p className="mt-1 text-sm text-[var(--ink-soft)]">{decision.reason}</p>
                <p className="mt-1 font-mono text-[10px] text-[var(--ink-soft)]">{money(decision.totalCents)} · {decision.createdAt}</p>
              </div>
              {allowed ? <PacketExportButton decisionId={decision.id} /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 border border-dashed border-[var(--rule)] p-5 text-sm">No decision receipts are available to export.</p>
      )}
    </main>
  );
}
