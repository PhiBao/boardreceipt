"use client";

import { useState, useTransition } from "react";
import { exportBoardPacket } from "@/workspace/packet-actions";

export function PacketExportButton({ decisionId }: { decisionId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => {
          setError(null);
          try {
            const packet = await exportBoardPacket(decisionId);
            const url = URL.createObjectURL(new Blob([packet.markdown], { type: "text/markdown;charset=utf-8" }));
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = packet.filename;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 0);
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Packet export failed.");
          }
        })}
        className="border border-[var(--ink)] px-3 py-1 text-xs font-semibold disabled:opacity-60"
      >
        {pending ? "Preparing…" : "Export draft packet"}
      </button>
      {error ? <p role="alert" className="mt-2 text-xs text-[var(--hold)]">{error}</p> : null}
    </div>
  );
}
