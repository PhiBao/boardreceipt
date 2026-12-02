# Architecture

## Stack

- Node.js 24.22.3, TypeScript 5.9.3, pnpm 12.24.0
- Next.js 16.4.6 App Router and React 19.3.1
- PostgreSQL 18, Drizzle ORM 0.45.4, `pg` 8.23.1
- Better Auth 1.7.27
- Token Factory Nebius `openai/gpt-oss-120b` through `openai` 7.65.0
- Keenable 0.3.0, Treg HTTP, `@solarisdk/browser` 0.5.2
- Local filesystem storage in development; Cloudflare R2 in production through an authenticated Worker gateway

## Boundaries

1. **Browser → server actions:** session, role, and association checks run server-side.
2. **Document → OBSERVE scan → extraction:** untrusted text is scanned for planted instructions, secret requests, unsafe actions, financial-detail changes, malformed data, and conflicts; dangerous content is quarantined before classification. Accepted text enters a strict extraction schema; exact anchors are verified; the model has no tools.
3. **Extraction → matching:** deterministic identifiers, amounts, scope, bid, approval, and duplicate keys.
4. **Matching → policy:** versioned Florida rules return cited pass/fail/review outcomes.
5. **Policy → decision:** release/hold/review, missing artifacts, permitted next action, deterministic receipt.
6. **Decision → sandbox gateway:** ownership validation, release-only approval, idempotency, before/after state.
7. **Action → audit:** append-only hash-chained events with actor, refs, tool, output, cost, correlated `tool.called`/`tool.returned` metadata, redacted arguments, duration, receipt ID, model usage, and honest unknown-cost status.
8. **Worker:** association inbox polling and SHA-256 idempotent claims, official-source hash monitoring, review tasks, rule invalidation, stale-run recovery.

## Data flow

`trigger → intake → extraction → match → verify → decide → act → record → UI/proof`

The UI polls run snapshots every second, retries transient read failures, and stops on terminal state. Inbox cycles use a nonblocking PostgreSQL advisory lock so a slow cycle cannot queue later work. Server actions never return raw provider records or credentials.

## Main modules

| Path | Responsibility |
| --- | --- |
| `src/documents/` | File validation, PDF/EML/CSV/text parsing, provenance, shared untrusted-content scanner |
| `src/ai/` | Token Factory structured extraction and source validation |
| `src/core/matching/` | Exact evidence matching and duplicate detection |
| `src/core/policy/`, `src/core/rules/` | Deterministic Florida rules |
| `src/core/decisions/` | Receipt composition and digest |
| `src/core/runs/` | State machine, caps, cancellation, recovery |
| `src/core/audit/` | Canonical hash chain, correlated tool audit events, verification |
| `src/core/trace/` | Association-scoped full JSON run export |
| `src/core/vendors/` | Treg/Solari identity verification; license remains unknown |
| `src/connectors/` | Fixed sponsor and sandbox adapters |
| `src/workspace/` | Authenticated server actions and association-scoped reads |
| `src/ui/` | Case file, evidence reader, decision, packet, and failure states |
| `worker/src/` | Association inbox polling/execution, law monitor, cancellation observation, and stale-run recovery |
| `scripts/` | Spikes, demo/proof generation, independent verification |
| `proof/`, `traces/` | Reproducible proof artifacts |

## Sponsor adapters

- Treg: `https://treg.to/call/`, fixed endpoint allowlist, `X-Treg-Token`, `X-Treg-Org`, `X-Treg-Meta`, `Idempotency-Key`, `X-Treg-Route-Max-Cost`; call IDs and micro-cost stored.
- Keenable: official URL live fetch with content SHA-256 and request metadata.
- Solari: HTTPS official Florida domains only; stealth/US proxy when needed; non-allowlisted subresources blocked; no captcha/form submission; release confirmed; replay URL never committed.
- Token Factory: Nebius OpenAI-compatible Chat Completions with JSON Schema; bounded SDK retry; returned model/usage required.

## Storage and audit

Neon PostgreSQL is the production system of record; local PostgreSQL is used in development. Original document bytes use local storage in development and the `boardreceipt-storage` Worker's R2 binding in production. The audit table rejects update/delete through database triggers. Production must use a restricted runtime role and re-test the trigger under that role.

## Environment

Names are listed in `.env.example`. Required for basic local demo: PostgreSQL. Required for live extraction: `TOKENFACTORY_API_KEY`. Sponsor spikes additionally use `TREG_API_KEY` (or `TREG_TOKEN`), `TREG_ORG_ID`, and `SOLARI_API_KEY`. Keenable supports keyless mode.

## Deployment status

Production is live at `https://boardreceipt.vercel.app`. Vercel runs the web app and a daily backup cron; Neon provides PostgreSQL; Fly runs the worker with `min_machines_running = 0`; the authenticated Cloudflare Worker stores documents in R2 and triggers Fly every five minutes. The public health check, demo sign-in, R2 roundtrip, worker cycle, and production core-flow test have passed.
