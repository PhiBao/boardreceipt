# Committed run traces

These files are generated from the real BoardReceipt pipeline, not hand-written:

- `sample-run.json` — the completed Cedar Trace release run produced by `pnpm demo:run` on 2026-11-29. It includes the source document hash, extracted facts, redacted `tool.called`/`tool.returned` events, connector receipts, deterministic decision, sandbox action, cost summary, and association audit-chain verification.
- `sample-kill.json` — the cancelled kill-switch run from the same rehearsal. It records cancellation and the cancelled sandbox action; no later action completed.

The export deliberately excludes raw document text, prompts, credentials, and unallowlisted tool arguments. Model/provider usage without an approved rate card is marked as unknown cost rather than zero. The audit chain is association-scoped because its first event may point to an earlier run.

Regenerate locally with `pnpm demo:seed && pnpm demo:run`; full traces are written under `traces/demo/` and can be copied here after review.
