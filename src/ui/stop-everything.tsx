"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { resumeInbox, stopEverything } from "@/workspace/actions";

export function StopEverythingButton({ paused }: { paused: boolean }) {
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
            if (paused) await resumeInbox();
            else await stopEverything();
            router.refresh();
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Run control failed.");
          }
        })}
        className="border border-[var(--hold)] px-3 py-1 text-xs font-semibold text-[var(--hold)] disabled:opacity-60"
      >
        {pending ? "Working…" : paused ? "RESUME INBOX" : "STOP EVERYTHING"}
      </button>
      {error ? <p role="alert" className="mt-2 text-xs text-[var(--hold)]">{error}</p> : null}
    </div>
  );
}
