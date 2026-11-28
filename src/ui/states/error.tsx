import { mapFailure, type FailureCode } from "@/core/errors/map";

export function ErrorState({ code, traceId }: { code: FailureCode; traceId: string }) {
  const failure = mapFailure({ code, traceId });
  return (
    <section role="alert" aria-label={`${failure.title} error`} className="border border-[var(--hold)] bg-[var(--hold-bg)] p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center border-2 border-[var(--hold)] font-mono text-lg font-bold">!</span>
        <h3 className="text-lg font-semibold text-[var(--hold)]">{failure.title}</h3>
      </div>
      <p className="mt-3 text-sm">{failure.message}</p>
      <p className="mt-3 text-sm font-semibold">Safe next step: {failure.safeNextStep}</p>
      <p className="mt-4 break-all font-mono text-[10px] text-[var(--ink-soft)]">Trace ID: {failure.traceId}</p>
      <p className="mt-1 font-mono text-[10px] font-semibold text-[var(--hold)]">RELEASE BLOCKED</p>
    </section>
  );
}
