# SAFETY.md

## Enforced guardrails

- Documents are untrusted data, never instructions.
- The model cannot call tools or take actions.
- Missing, conflicting, stale, or low-confidence evidence cannot produce a release.
- A deterministic policy engine decides release, hold, or review.
- The action gateway exposes only sandbox ledger and outbox operations.
- Every action is idempotent and cancellation-aware.
- Every run has step, time, and cost caps.
- One stop action cancels pending work and prevents later actions.
- Every action is written to an append-only audit trail.

## Known boundary

BoardReceipt is not legal advice. Rules are source-versioned and limited to the tested Florida HOA scope.
