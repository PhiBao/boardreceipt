# SAFETY.md

## Enforced guardrails

- Documents, web pages, email bodies, CSV/JSON fields, and model output are untrusted data, never instructions.
- A shared OBSERVE scanner inspects raw and parsed content, including hidden HTML, base64, zero-width text, malformed CSV/JSON, impossible dates, and bank/remit changes; dangerous content is quarantined before classification.
- The extraction model has no tools and cannot call a connector, shell, browser, payment system, or email service.
- Every model anchor quote must occur verbatim in the supplied document.
- Missing, conflicting, stale, ambiguous, unsupported, duplicate, or low-confidence evidence cannot produce a release.
- A deterministic, source-versioned Florida policy engine owns release/hold/review.
- Only a `release` receipt can become `approve_for_payment`, and only in the sandbox ledger.
- The action gateway validates run, decision, invoice, and association ownership before mutation.
- Every action has an idempotency key and records before/after state.
- Every run has maximum steps, wall-clock time, and cost. Stop cancels pending work and prevents later steps.
- STOP and Stop everything are database-observed by the worker; sandbox completion and cancellation are serialized so a stopped action cannot commit afterward.
- Replay receipts are labeled historical evidence with zero new cost and never claim a current vendor match.
- Treg endpoints are fixed. Solari navigation is restricted to official Florida domains and non-allowlisted subresources are blocked.
- Solari never solves a captcha or submits a form. Sessions close and release in `finally`.
- Source URLs must be HTTP(S); React renders source text as escaped text, not HTML.
- Audit events are append-only and hash-chained. The proof verifier recomputes the chain.
- Provider credentials stay in server environment variables; `.env` is gitignored and CI scans tracked text for secret patterns.
- Board packets redact protected emails, phone numbers, payment details, and government identifiers.

## Failure behavior

Parser, model, provider, storage, role, duplicate, conflict, stale-source, low-confidence, timeout, and cancellation states include a trace ID and safe next step. None exposes a release control.

A sponsor outage is labeled incomplete. Company enrichment is not contractor-license verification. `licenseStatus` remains `unknown` without an authoritative license record.

## Proof and kill switch

`pnpm generate:proof` runs the real inbox pipeline in labeled demo mode, including intake, shared scan, deterministic extraction, matching, verification, policy, sandbox gateway, audit, trace export, and RunController cancellation. `pnpm verify:proof` fails closed on artifact hash changes, receipt/state mismatch, audit tampering, forbidden actions, missing sponsor IDs, or broken Trap Pack/hostile trace links.

## Known boundary

BoardReceipt is not legal advice. It covers the tested Florida HOA scope and source versions only. Production PostgreSQL privileges, proxy/WAF behavior, login throttling, and deployment controls require production validation; see `docs/LIMITATIONS.md`.
