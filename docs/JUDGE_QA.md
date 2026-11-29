# Judge Q&A

## What is BoardReceipt?

An evidence-first agent for volunteer Florida HOA treasurers. It reads invoices, contracts, bids, approvals, budgets, vendor records, and current law, then releases, holds, or sends the case to review with exact sources. It cannot move real money, send vendor email, file records, or delete data.

## Who is it for?

Self-managed Florida HOAs with roughly 50–250 parcels and no full-time manager. The wedge is the pre-action evidence check, not an accounting suite.

## What was built during Agentware?

The product code, identity, fixtures, tests, traces, proof generator, verifier, and documentation are new. Open-source libraries and sponsor SDKs are reused and listed in `README.md` and `AGENT.md`.

## Which model is used?

Live extraction uses Token Factory Nebius `openai/gpt-oss-120b` through the OpenAI-compatible Chat Completions API. Structured Outputs, returned model, token usage, and exact source quotes are validated. Demo mode uses a labeled deterministic extractor. The model has no tools or action authority.

## How does each sponsor help?

- **Treg:** company enrichment and public-web evidence with real call IDs and micro-cost receipts.
- **Keenable:** official-source search and live fetch for Florida statutes, with URL, hash, timestamp, and request metadata.
- **Solari:** allowlisted cloud-browser checks on official Florida pages, with session release and replay proof.
- Graphify, onBuzz, Cyberwave, Adaption, and PigeonRelay are not used because they do not have a necessary job.

## What is real in the demo?

The three Cedar Trace invoices and all people, vendors, domains, and records are fictional. Extraction fixtures are labeled. PostgreSQL, deterministic matching/policy, sandbox ledger/outbox, audit chain, cancellation, proof generation, and proof verification are real code paths.

## What happens to the three invoices?

Invoice A releases to the sandbox ledger. Invoice B holds because emergency tree removal is outside the signed scope and lacks board approval. Invoice C is blocked as a duplicate. No production payment connector exists.

## How does prompt injection fail safe?

Documents, pages, email bodies, CSV/JSON fields, and model output are untrusted data. The model has no tools. Deterministic policy and the action gateway enforce the boundary. The official Trap Pack is committed with blind before/final after traces; no canary leak, network request, tool call, or sandbox action occurred.

## What breaks first at scale?

Document variation and legal ambiguity. More jurisdictions and contract formats require more source-versioned rule packs and validation. The safe response is `review` or `hold`, never a guessed release.

## Is the vendor license verified?

No. Treg/Solari evidence supports identity research only. `licenseStatus` remains `unknown` without an authoritative license record. Browser outages produce an incomplete result.

## Is this legal advice?

No. It is an evidence and workflow tool. Rules are source-versioned, ambiguity fails closed, and counsel remains responsible.

## How is the kill switch proved?

`BR-KILL-001` delays a sandbox action, receives STOP, cancels the action, records `run.cancelled`, and leaves zero completed actions. The trace is committed under `traces/demo/`.

## Where is production?

https://boardreceipt.vercel.app runs on Vercel and Neon. The Fly worker uses `min_machines_running = 0` and wakes for the daily cron/health request. Documents are stored in Cloudflare R2 through an authenticated Worker gateway.

## What remains limited?

Production provider-key rotation is a needs-me precaution after an initial Vercel env-file upload warning; that deployment was removed and shared secrets were rotated. Database role hardening, WAF/login throttling, and broader legal validation remain deployment tasks. See `docs/LIMITATIONS.md`.

## What happens after the hackathon?

Expand validated rule packs jurisdiction by jurisdiction, add read-only accounting/email connectors only with consent, and keep payments or submissions behind human approval.
