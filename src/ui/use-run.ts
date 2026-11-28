"use client";

import { useEffect, useState } from "react";
import { pollRun, type RunSnapshot } from "@/core/runs/monitor";

export function useRun(runId: string, load: (runId: string) => Promise<RunSnapshot>) {
  const [snapshot, setSnapshot] = useState<RunSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void pollRun({
      runId,
      load,
      signal: controller.signal,
      onUpdate: setSnapshot,
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Run monitor failed.");
    });
    return () => controller.abort();
  }, [runId, load]);

  return { snapshot, error };
}
