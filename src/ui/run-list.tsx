import Link from "next/link";

export interface WorkspaceRun {
  id: string;
  trigger: string;
  state: string;
  costMicro: number;
  steps: number;
  createdAt: string;
}

export function RunList({ runs, selectedId }: { runs: WorkspaceRun[]; selectedId?: string }) {
  if (runs.length === 0) {
    return <p className="text-sm text-[var(--ink-soft)]">No runs yet. Start with the incoming paper.</p>;
  }

  return (
    <ul className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
      {runs.map((run) => (
        <li key={run.id} className={selectedId === run.id ? "bg-[var(--evidence-bg)]" : undefined}>
          <Link href={`/workspace?run=${run.id}`} className="block px-3 py-3">
            <span className="flex items-center justify-between gap-2 text-xs font-semibold uppercase">
              {run.state}<span className="font-mono font-normal text-[var(--ink-soft)]">{run.steps} steps</span>
            </span>
            <span className="mt-1 block truncate font-mono text-[11px] text-[var(--ink-soft)]">{run.id}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
