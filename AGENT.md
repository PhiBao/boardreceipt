# AGENT.md

## Product

BoardReceipt stops unsupported Florida HOA invoices before payment and records why. Track: **Open Track**.

## Runtime and stack

- Node.js 24.22.3 and pnpm 12.24.0
- Next.js 16.4.6 App Router, React 19.3.1, TypeScript 5.9.3
- PostgreSQL 18 and Drizzle ORM 0.45.4
- Better Auth 1.7.27 with server-enforced association roles
- Token Factory Nebius `openai/gpt-oss-120b` through `openai` 7.65.0 Chat Completions Structured Outputs
- Treg, Keenable, and Solari for external evidence

## Agent design

The model extracts structured facts with exact source anchors. It receives no tools, credentials, or action authority. Deterministic TypeScript owns matching, arithmetic, policy, decisions, permissions, cancellation, idempotency, and audit.

Run state: `OBSERVE → NORMALIZE → MATCH → VERIFY → DECIDE → ACT → RECORD`, with terminal `completed`, `held`, `review`, `cancelled`, and `failed` states.

## Permissions

Allowed side effects:

- `approve_for_payment` in the sandbox ledger only, and only for a `release` receipt.
- `hold` in the sandbox ledger.
- `duplicate_block` in the sandbox ledger.
- `draft_request` in the sandbox outbox; it does not send email.

Absent capabilities:

- Real payment, banking, card, ACH, wire, or crypto transfer.
- Vendor or resident email, SMTP, messaging, or notifications.
- Government filing, records submission, deletion, or production deployment.
- Generic shell, HTTP, browser, or model tool access.
- Captcha solving or arbitrary-domain browser navigation.

Roles: `viewer < board_member < treasurer < admin`. Server actions re-check authentication, role, and association ownership. The browser never receives provider credentials.

## Live and demo behavior

- `DEMO_MODE=1` may use labeled deterministic extraction fixtures.
- Live mode requires `TOKENFACTORY_API_KEY`; missing credentials fail closed.
- Sponsor outages produce incomplete verification, never a fabricated success.
- Every run has step, time, and cost caps. Stop cancels pending work and prevents later actions.
- Audit events are append-only and hash-chained.
- The worker polls an association-scoped inbox, scans untrusted content, classifies/extracts each document, verifies evidence, and executes the same deterministic pipeline as the workspace.
- Demo mode uses labeled deterministic extraction and historical replay receipts. Live mode requires provider keys; no-key live runs fail closed to review.
- UI STOP and association-wide Stop everything persist cancellation for the worker controller; pending tool calls and sandbox actions are cancelled.

## Human oversight

The founder reviews the Gate 3 package. The agent never submits, publishes, uploads, registers, generates video/voiceover, or spends real money.
