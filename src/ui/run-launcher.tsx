"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { triggerRun } from "@/workspace/actions";

export function RunLauncher() {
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
            const runId = await triggerRun();
            router.push(`/workspace?run=${runId}`);
            router.refresh();
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Run failed.");
          }
        })}
        className="bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Starting…" : "Run the incoming paper"}
      </button>
      {error ? <p role="alert" className="mt-2 text-xs text-[var(--hold)]">{error}</p> : null}
    </div>
  );
}
