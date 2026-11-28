"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { stopRun } from "@/workspace/actions";

export function StopButton({ runId }: { runId: string }) {
  const router = useRouter();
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
            await stopRun(runId);
            router.refresh();
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Stop failed.");
          }
        })}
        className="border border-[var(--hold)] px-3 py-1 text-xs font-semibold text-[var(--hold)] disabled:opacity-60"
      >
        {pending ? "Stopping…" : "STOP"}
      </button>
      {error ? <p role="alert" className="mt-2 text-xs text-[var(--hold)]">{error}</p> : null}
    </div>
  );
}
