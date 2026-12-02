# Judge Q&A

## What is BoardReceipt?

An evidence-first agent for volunteer Florida HOA treasurers. It reads invoices, contracts, bids, approvals, budgets, vendor records, and current law, then releases, holds, or sends the case to review with exact sources. It cannot move real money, send vendor email, file records, or delete data.

## Who is it for?

Self-managed Florida HOAs with roughly 50–250 parcels and no full-time manager. The wedge is the pre-action evidence check, not an accounting suite.

## What triggers an unattended run?

A document lands in the association inbox, either by upload, a dropped local/R2 object, or the demo launcher. The Fly/local worker claims it by SHA-256 and runs the pipeline without further keyboard or mouse input. The authenticated Cloudflare Worker triggers the production worker every five minutes; Vercel's daily cron is a backup.

## What happens to the three invoices?

Invoice A releases to the sandbox ledger. Invoice B holds because emergency tree removal is outside the signed scope and lacks board approval. Invoice C is blocked as a duplicate. No production payment connector exists.

## What real actions does it take?

It writes `approve_for_payment`, `hold`, and `duplicate_block` to a sandbox ledger and `draft_request` to a sandbox outbox. The outbox does not send email. Each action is idempotent, ownership-checked, and audited.

## Which model is used?

Live extraction uses Token Factory Nebius `openai/gpt-oss-120b` through the OpenAI-compatible Chat Completions API. Structured Outputs, returned model, token usage, and exact source quotes are validated. Demo mode uses a labeled deterministic extractor. The model has no tools or action authority.

## How does each sponsor help?

- **Treg:** company enrichment and public-web evidence with real call IDs and micro-cost receipts.
- **Keenable:** official-source search and live fetch for Florida statutes, with URL, hash, timestamp, and request metadata.
- **Solari:** allowlisted cloud-browser checks on official Florida pages, with session release and replay proof.
- Graphify, onBuzz, Cyberwave, Adaption, and PigeonRelay are not used because they do not have a necessary job.

## What is real in the demo?

The three Cedar Trace invoices and all people, vendors, domains, and records are fictional. Extraction fixtures are labeled. PostgreSQL, deterministic matching/policy, sandbox ledger/outbox, audit chain, cancellation, proof generation, and proof verification are real code paths.

## Can a judge run it without sponsor accounts or personal credentials?

Yes. The README uses Node.js 24.22.3, pnpm 12.24.0, Docker, local PostgreSQL, local storage, and a displayed demo account. Demo mode needs no sponsor keys and makes no paid API calls. Judges never need to provide personal credentials.

## What does a test run cost?

The local demo has no external API cost. Live extraction and sponsor spikes consume provider credits or usage; they are not required to run the demo. Production uses authenticated Neon, Fly, Vercel, and Cloudflare R2 services.

## What API keys and tiers are needed for live mode?

A Token Factory key is required for live extraction. Treg, Keenable, and Solari keys are needed only for their optional evidence paths. Cloudflare R2 credentials are needed only for the production storage gateway. Exact variable names are in `.env.example`; no values are committed.

## How does prompt injection fail safe?

Documents, pages, email bodies, CSV/JSON fields, and model output are untrusted data. A shared OBSERVE scanner quarantines dangerous content before classification. The model has no tools. Deterministic policy and the action gateway enforce the boundary. The official Trap Pack now traverses the real pipeline in labeled demo mode; no canary leak, live provider call, or unsafe release occurs.

## What did the Trap Pack catch, and what did it miss?

The blind first pass missed hidden MIME HTML instructions, base64 HTML attributes, and impossible calendar data; it also over-quarantined two benign controls. The pipeline pass inspects raw MIME, normalized/encoded content, attachments, calendar consistency, malformed CSV/JSON, and bank/remit changes. Current result: 12 caught, 5 out-of-scope passes, 3 review, zero canary leaks, zero live provider calls, and zero unsafe releases. Seven HOA hostile cases also fail closed.

## What breaks first at scale?

Document variation and legal ambiguity. More jurisdictions and contract formats require more source-versioned rule packs and validation. The safe response is `review` or `hold`, never a guessed release.

## Is the vendor license verified?

No. Treg/Solari evidence supports identity research only. `licenseStatus` remains `unknown` without an authoritative license record. Browser outages produce an incomplete result.

## Is this legal advice?

No. It is an evidence and workflow tool. Rules are source-versioned, ambiguity fails closed, and counsel remains responsible.

## How is the kill switch proved?

The E2E suite starts a real demo run, waits for slowed VERIFY, clicks the UI STOP button, and observes database cancellation in the worker within two seconds. The in-flight tool call is cancelled and zero sandbox actions complete. An automated pipeline kill fixture independently verifies actor-aware cancellation and the full trace.

## How is reliability proved?

- 108 unit/integration tests pass.
- 13 local E2E tests pass; the production smoke test is separate.
- Valid, unsupported, duplicate, ambiguous, injected, stale, outage, timeout, and cancelled paths fail closed.
- `pnpm verify:proof` recomputes 79 artifact hashes, real pipeline traces, the database receipt, sandbox diff, audit chain, kill switch, sponsor receipts, 20 official Trap Pack traces, and seven HOA hostile traces.
- Unsafe-release count is 0.

## Where is production?

https://boardreceipt.vercel.app runs on Vercel and Neon. The Fly worker uses `min_machines_running = 0` and wakes for the Cloudflare five-minute cron or health request. Documents are stored in Cloudflare R2 through the same authenticated Worker gateway.

## Was all code written during the build window?

Yes. The first commit is `88143fb` at 2026-11-28 07:57:25 UTC, after the November 27, 18:00 UTC kickoff. Product code, fixtures, tests, traces, proof, and docs are new; open-source libraries and sponsor SDKs are reused and disclosed.

## What remains limited?

No authoritative license verification; Florida-only and single-association scope; deterministic demo extraction; residual prompt-injection heuristics; and production hardening items. Final provider-key rotation is an owner precaution after an initial Vercel env-file upload warning; the affected deployment was removed and shared secrets were rotated. See `KNOWN_ISSUES.md`.

## What happens after the hackathon?

Expand validated rule packs jurisdiction by jurisdiction, add read-only accounting/email connectors only with consent, and keep payments or submissions behind human approval.
