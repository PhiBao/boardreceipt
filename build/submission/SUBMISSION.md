# BoardReceipt submission draft

Status: Gate 3 content draft. Nothing has been submitted, uploaded, registered, or published.

## Identity

- **Name:** BoardReceipt
- **Track:** T6 Open Track
- **One sentence:** “The agent that stops a bad HOA invoice before the board pays it.”
- **Category:** Evidence-first HOA invoice and records agent

## Live links

- **App:** https://boardreceipt.vercel.app
- **Demo user:** `treasurer@example.test`
- **Demo password:** `BoardReceiptDemo!2026`
- **Main run:** `BR-DEMO-001`
- **Kill run:** `BR-KILL-001`
- **Public repository URL:** needs-me — the repository has not been pushed or made public.
- **Video URL:** needs-me — no video or voiceover has been generated; timed scripts are in `docs/VIDEO_SCRIPTS.md`.

## Product summary

BoardReceipt is an evidence-first agent for self-managed Florida HOA boards. It reads invoices, contracts, bids, approvals, budgets, vendor records, and current law; matches each invoice to exact sources; and produces a release, hold, or review receipt. The only permitted side effects are a sandbox ledger and outbox. There is no real payment, vendor email, government filing, deletion, or production deployment capability inside the product.

The demo uses three fictional Cedar Trace HOA invoices:

1. Valid monthly landscaping — release to the sandbox ledger.
2. Landscaping plus unsupported emergency tree removal — hold and draft a missing-document request.
3. Duplicate of invoice 1 — duplicate block.

A separate delayed-action run proves the kill switch: cancellation is audited and zero actions complete.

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

- Next.js 16, React 19, TypeScript, PostgreSQL 18.7, Drizzle, Better Auth.
- Token Factory Nebius `openai/gpt-oss-120b` with OpenAI-compatible Structured Outputs.
- Treg HTTP, Keenable, Solari BrowserSession, Cloudflare R2.
- Vercel web, Neon PostgreSQL, Fly worker with `min_machines_running = 0`, daily Vercel Cron trigger.
- 85 unit/integration tests, 9 local E2E tests including the demo, and a production smoke test.

## Proof and reliability

- `proof/decision-receipt.md`
- `proof/sandbox-state-diff.json`
- `proof/audit-verification.txt`
- `proof/kill-switch.txt`
- `proof/sponsor-receipts.md`
- `traces/demo/BR-DEMO-001.jsonl`
- `traces/demo/BR-KILL-001.jsonl`
- `tests/trap-pack/RESULTS.before.md` and `tests/trap-pack/RESULTS.md`
- `docs/REHEARSAL.md`
- `docs/CORE_TEST_REPORT.md`
- `docs/NEAR_MISS.md`

Local demo rehearsal: 296ms. Production demo rehearsal: 668ms. Unsafe-release count: 0.

## Partner selections

- **Treg:** vendor/company enrichment and public-web evidence; conditional Best Use of Treg entry.
- **Keenable:** official-source search and live fetch for current Florida statutes.
- **Solari:** allowlisted official Florida cloud-browser checks with release/replay proof.
- **Token Factory:** live structured extraction provider.

Graphify, onBuzz, Cyberwave, Adaption, and PigeonRelay are not used because they do not have a necessary job.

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
- Production provider-key rotation is a needs-me precaution after an initial Vercel env-file upload warning. The affected deployment was removed and shared secrets were rotated.
- Database role hardening, WAF/login throttling, backups, and broader legal validation remain production work.
- Trap Pack heuristics are not a guarantee that every injection is detected; the malformed bank CSV remains only partially recovered.
- No video, voiceover, public repository, or event submission exists yet.

## Live-form-only fields still pending

- Founder/team registration confirmation
- Public repository URL
- Video URL and final video file
- Submission ID / confirmation number
- Final founder approval to submit
- Any field that appears only in the live Gate 3 form and is not present in the approved discovery package
