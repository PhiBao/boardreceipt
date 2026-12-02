# BoardReceipt — Gate 3 founder-review package

Status: **submitted by the founder on 2026-11-30**. The main Agentware form and the Near Miss form were both submitted outside this repository. Confirmation IDs, registered contact/team details and the public video URL are held by the founder and are intentionally not recorded here.

## Live form inspection

- Official form: https://tally.so/r/WJzRbk
- Inspected on 2026-11-29 and reviewed by the founder before submission.
- The form has 13 response sections: 12 fields plus four required confirmations.
- The agent filled only the non-personal fields in the browser draft. The founder supplied the personal fields, video URL and confirmations, then clicked `Submit`.
- Deadline shown by the form: November 30, 2026 at 18:00 UTC.

## Exact live-form answers

| # | Live form field | Required | Answer for founder review | Status |
| --- | --- | --- | --- | --- |
| 1 | Project name | Yes | `BoardReceipt` | PASS |
| 2 | Contact email | Yes | `NEEDS-ME` — founder's real email used for Agentware registration. Do not use the fictional demo address. | NEEDS-ME |
| 3 | Team members | Yes | `NEEDS-ME` — one line per person: full name, registered email, Discord handle. Team size must be 1–4 and every person must be registered. | NEEDS-ME |
| 4 | Track | Yes | `Open Track` | PASS |
| 5 | One-line pitch | Yes | `The agent that stops a bad HOA invoice before the board pays it.` | PASS |
| 6 | Public repository | Yes | `https://github.com/PhiBao/boardreceipt` | PASS |
| 7 | Demo video, 3 minutes or less | Yes | `NEEDS-ME` — public, no-account video URL. A 1:35 narrated video with one continuous unattended run is rendered at `build/submission/boardreceipt-demo.mp4`; upload remains a founder action. | NEEDS-ME |
| 8 | Live demo link | No | `https://boardreceipt.vercel.app` | PASS |
| 9 | Models and main tools | No | Token Factory Nebius `openai/gpt-oss-120b` for structured extraction only; Next.js 16, React 19, TypeScript, PostgreSQL 18, Drizzle, Better Auth; Treg HTTP, Keenable, Solari BrowserSession, Cloudflare R2; Vercel, Neon, Fly. | PASS |
| 10 | Partner challenges | No | Select **Best use of Treg** only. Leave Physical AI/Cyberwave, Graphify, and The Last Ten Minutes AI roast unchecked. | PASS |
| 11 | Partner tools you used | No | Select **Treg**, **Keenable**, and **Solari**. Leave `None` and all other partners unchecked. Token Factory is named in the models/tools field because it is not listed in this checkbox group. | PASS |
| 12 | Anything the judges should know | No | Local demo needs Node.js 24.22.3, pnpm 12.24.0, and Docker, plus `pnpm dev` and `pnpm worker` in separate terminals. It uses displayed demo credentials, local storage, and no sponsor keys or paid API calls. All people, vendors, domains, documents, invoices, bids, minutes, and budgets are fictional. Policy, PostgreSQL, sandbox ledger/outbox, audit, cancellation, and proof are real. Live extraction needs a Token Factory key; judges do not need one for demo mode. Florida only, not legal advice, no authoritative contractor-license verification, and documented Trap Pack residual risk. | PASS |

The rows marked `NEEDS-ME` were supplied by the founder in the live form. Their values are withheld from this repository by request.

## Required confirmations

| Live form confirmation | Draft state | Evidence / owner action |
| --- | --- | --- |
| Every team member listed above registered for Agentware | NEEDS-ME | Founder must confirm each listed person completed the individual registration form. |
| All project code was written after kickoff (November 27, 18:00 UTC) | PASS | First repository commit: `88143fb` at 2026-11-28 07:57:25 UTC; all task commits follow kickoff. |
| The repo is public under an OSI-approved licence, and contains no secrets | NEEDS-ME | MIT `LICENSE` and secret scans pass locally; public repository publication and URL remain founder actions. |
| We have read the rules in the brief | PASS | Official brief and live form inspected on 2026-11-29; rules are mapped in `CHECKLIST.md`. |

`Submit` is a live-form action. The founder called it after review. No submission ID or confirmation number is stored in this repository.

## Identity

- **Name:** BoardReceipt
- **Track:** T6 Open Track
- **One sentence:** “The agent that stops a bad HOA invoice before the board pays it.”
- **Category:** Evidence-first HOA invoice and records agent
- **Prize portfolio:** overall placement; Best Kill Switch; conditional Best Use of Treg; optional Near Miss. The Near Miss write-up is published at https://dev.to/memeshe/we-ran-the-agentware-trap-pack-blind-the-guardrail-held-the-detector-missed-4e2b

## Product summary

BoardReceipt is an evidence-first agent for self-managed Florida HOA boards. A worker watches the association inbox, scans and reads invoices, contracts, bids, approvals, budgets, vendor records, and current law; matches each invoice to exact sources; and produces a release, hold, or review receipt. The only permitted side effects are a sandbox ledger and outbox. There is no real payment, vendor email, government filing, deletion, or production deployment capability inside the product.

The demo uses three fictional Cedar Trace HOA invoices:

1. Valid monthly landscaping — release to the sandbox ledger.
2. Landscaping plus unsupported emergency tree removal — hold and draft a missing-document request.
3. Duplicate of invoice 1 — duplicate block.

A human STOP during a slowed VERIFY step reaches the worker through PostgreSQL, aborts the in-flight tool call, prevents later actions, and records the actor in the audit chain. An automated pipeline kill fixture remains as regression proof.

## User and UX

- Volunteer Florida HOA treasurers/secretaries managing 50–250 parcels without a full-time manager.
- Three-region case file: run list, source evidence, decision panel.
- Exact invoice line → contract/statute/minute → rule → decision “red thread.”
- Release, hold, and review always use text and shape, never color alone.
- Live state, steps, cost, and stop control; terminal states stop polling.
- Deterministic board packet with protected-data redaction.
- Keyboard-accessible evidence reader, reduced motion, mobile single-column layout, and designed failure states.

## Innovation

The model performs extraction only. Deterministic TypeScript owns matching, arithmetic, policy, permissions, idempotency, cancellation, and audit. Missing or conflicting evidence cannot be overridden by model confidence. Every action validates run/decision/invoice/association ownership and writes to an append-only hash chain.

The proof generator and independent verifier recompute artifact hashes, the database receipt, sandbox state, audit snapshot, kill-switch trace, sponsor IDs, and Trap Pack trace links. A manifested artifact change fails closed; later law-monitor events do not rewrite the proof snapshot.

## Technical approach

- Next.js 16.4.6, React 19.3.1, TypeScript 5.9.3, PostgreSQL 18.7, Drizzle ORM 0.45.4, Better Auth 1.7.27.
- Token Factory Nebius `openai/gpt-oss-120b` with OpenAI-compatible Chat Completions Structured Outputs.
- Treg HTTP, Keenable, Solari BrowserSession, Cloudflare R2.
- Vercel web, Neon PostgreSQL, Fly worker with `min_machines_running = 0`, five-minute Cloudflare Worker trigger, daily Vercel Cron backup.
- 108 unit/integration tests, 13 local E2E tests, and a production smoke test.
- Concurrent demo launches use nonblocking PostgreSQL advisory-lock attempts; waiting callers release their pooled connection between retries. Reset uses a transaction and removes dependent actions before decisions.
- Vitest and Playwright serialize files that share the test database, avoiding migration/audit races.

## Proof and reliability

- `proof/decision-receipt.md`
- `proof/sandbox-state-diff.json`
- `proof/audit-verification.txt`
- `proof/kill-switch.txt`
- `proof/sponsor-receipts.md`
- `traces/demo/run-001.json`, `run-hold-001.json`, and `run-kill-001.json`
- `tests/traces/sample-run.json` and `sample-kill.json`
- `tests/trap-pack/RESULTS.before.md`, `RESULTS.md`, and `HOSTILE_RESULTS.md`
- `docs/REHEARSAL.md`
- `docs/CORE_TEST_REPORT.md`
- `docs/NEAR_MISS.md`
- `docs/ACCESS_CHECK.md`

Latest local demo rehearsal: 5,787ms; production rehearsal: 23,137ms for seven inbox documents and three invoice decisions. Unsafe-release count: 0. The proof verifier passes 79 artifact hashes, real pipeline traces, the audit chain, sandbox diff, human/automated cancellation evidence, sponsor receipts, 20 official Trap Pack traces, and seven HOA hostile traces.

## Sponsor evidence

- **Treg:** vendor/company enrichment and public-web evidence; conditional Best Use of Treg entry.
- **Keenable:** official-source search and live fetch for current Florida statutes.
- **Solari:** allowlisted official Florida cloud-browser checks with release/replay proof.
- **Token Factory:** live structured extraction provider.

Graphify, onBuzz, Cyberwave, Adaption, and PigeonRelay are not used because they do not have a necessary job. Exact code paths, call IDs, costs, hashes, and session evidence are in `build/submission/SPONSOR_WRITEUPS.md`.

## Sponsor and developer-experience feedback

- Token Factory’s OpenAI-compatible endpoint worked with the existing SDK. Strict JSON Schema required nullable optional fields, and exact-quote validation caught an early model attempt to quote prompt text. The final client records model, request ID, and token usage.
- Treg’s raw HTTP contract returned stable call IDs and micro-costs. Same-key replay returned zero additional cost. The CLI status remained unauthenticated for the supplied API key even though raw HTTP worked, so the product does not depend on CLI auth.
- Keenable returned the official Florida statute page with a stable content hash and request metadata.
- Solari’s plain browser timed out on bot-gated official pages. Stealth plus a US residential proxy and a strict subresource allowlist succeeded; sessions were always released.

## Provenance

All product code, identity, fixtures, tests, traces, proof, and documentation were written during the Agentware window. An AI coding agent implemented the repository under founder direction; this is disclosed AI assistance, not a claim of human-only authorship. Open-source libraries and sponsor SDKs are reused and listed in the README.

The Agentware 2026 Trap Pack, Hackathon Raptors, is included under CC BY 4.0 with attribution.

## Known limits

- No authoritative contractor-license verification; `licenseStatus` remains `unknown`.
- Demo extraction is deterministic and labeled; live extraction still needs human review for ambiguity.
- Florida-only, single-association workflow; not legal advice.
- Trap Pack heuristics are not proof that every injection is detected; the malformed bank CSV is quarantined for review and its stated total is not trusted.
- Production provider-key rotation is a final owner precaution after an initial Vercel env-file upload warning. The affected deployment was removed and shared secrets were rotated.
- Database role hardening, WAF/login throttling, backups, and broader legal validation remain production work.
- A narrated 1:35 demo video is rendered locally at `build/submission/boardreceipt-demo.mp4`; its public URL was supplied in the submitted live form and is held outside the repo.

See `build/submission/KNOWN_ISSUES.md` for owners and closure evidence.

## Post-submission owner actions

1. Keep confirmation IDs, registered contact/team details and the public video URL outside the repo.
2. Verify logged-out access to the published MIT repository at `https://github.com/PhiBao/boardreceipt`.
3. Rotate Token Factory, Treg, and Solari keys as a final precaution and update production secrets without committing them.
4. Keep the published Near Miss article link in `docs/NEAR_MISS.md` for the contest record.
