"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { triggerRun } from "@/workspace/actions";

export function RunLauncher() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form ref={formRef} onSubmit={(event) => {
      event.preventDefault();
      startTransition(async () => {
        setError(null);
        try {
          const formData = new FormData(formRef.current ?? undefined);
          const runId = await triggerRun(formData);
          router.push(`/workspace?run=${runId}`);
          router.refresh();
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Run failed.");
        }
      });
    }}>
      <label className="block text-xs font-semibold text-[var(--ink-soft)]" htmlFor="inbox-document">
        Add an invoice to the association inbox
      </label>
      <input
        id="inbox-document"
        name="document"
        type="file"
        accept=".pdf,.eml,.csv,.txt,.md,application/pdf,message/rfc822,text/csv,text/plain,text/markdown"
        className="mt-2 block w-full border border-[var(--rule)] bg-[var(--paper)] p-2 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="mt-3 bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Starting…" : "Run the incoming paper"}
      </button>
      {error ? <p role="alert" className="mt-2 text-xs text-[var(--hold)]">{error}</p> : null}
    </form>
  );
}
