# BoardReceipt

**The agent that stops a bad HOA invoice before the board pays it.**

BoardReceipt is an evidence-first agent for self-managed Florida HOA boards. A worker watches the association inbox, reads each document, extracts structured facts, gathers evidence, applies deterministic Florida rules, takes a sandboxed action, and leaves a verifiable trace.

**Open Track · Florida only · no real money, email, filing, deletion, or deployment tools**

- **Live app:** https://boardreceipt.vercel.app — Vercel UI, Neon PostgreSQL, Fly worker, Cloudflare R2.
- **Public proof:** https://boardreceipt.vercel.app/proof
- **Demo credentials:** `treasurer@example.test` / `BoardReceiptDemo!2026`
- **Video:** [timed script](docs/VIDEO_SCRIPTS.md). No video or voiceover has been generated.

## What runs, and in which mode

| Mode | Extraction | Vendor evidence | Release behavior |
| --- | --- | --- | --- |
| `DEMO_MODE=1` | Labeled deterministic extractor over the real parsed PDF/CSV text | Clearly labeled historical Treg/Solari replay receipts; no vendor match claimed | Real policy, sandbox, audit, cancellation, and trace paths run |
| `DEMO_MODE=0`, keys absent | No model call | Labeled replay receipts | Review; missing vendor-matched live evidence cannot release |
| `DEMO_MODE=0`, keys present | Token Factory live Structured Outputs with exact-quote validation | Live Treg and Solari calls; Keenable-backed law monitor | Deterministic policy still owns the decision |

The extraction model has no tools or action authority. TypeScript owns matching, line arithmetic, approval amount/date checks, near-duplicate detection, policy, permissions, cancellation, idempotency, and audit.

## Run locally in under 15 minutes

Requirements: Node.js 24.22.3, pnpm 12.24.0, Docker.

```bash
cp .env.example .env
docker compose up -d postgres
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm auth:seed
pnpm demo:seed
pnpm dev
```

In a second terminal:

```bash
pnpm worker
```

Open `http://localhost:3000/sign-in`. Sign-in lands on `/workspace`. The worker polls the inbox every second. In production, the authenticated Cloudflare Worker triggers Fly every minute while Fly keeps `min_machines_running = 0`; Vercel's daily cron remains a backup.

## Rehearse the unattended demo

```bash
pnpm demo:fixtures
pnpm demo:seed
pnpm demo:run
pnpm test:e2e --grep "demo inbox|workspace can stop|Stop everything"
```

`pnpm demo:run` drops seven fictional source files into the inbox: contract, accepted bid, minutes, budget, and three invoices. The worker produces three invoice runs: one release, one unsupported-line hold, and one duplicate block. Run IDs are UUIDs and are recorded in [the rehearsal log](docs/REHEARSAL.md); no outcome is selected by a hard-coded run list.

The workspace uses the same inbox path. Click **Run the incoming paper** in demo mode, or choose a document to enqueue it. The run is asynchronous: state, steps, cost, tool events, and STOP update live. **Stop everything** cancels active runs and pauses intake until **Resume inbox** is pressed.

## Document and tool boundaries

- Product upload supports PDF, EML, CSV, TXT, and Markdown. Trap Pack HTML/JSON bytes are renamed to `.txt` at the test harness boundary and treated as inert untrusted data; active HTML is never rendered or fetched.
- A shared OBSERVE scanner quarantines planted instructions, secret requests, unsafe action requests, bank/remit changes, malformed data, and conflicts before classification.
- Missing dates, amounts, approvals, contracts, or arithmetic consistency produce review/hold, never a guessed release.
- All actions are limited to the sandbox ledger/outbox. No payment, SMTP, filing, delete, or deployment connector exists.
- Audit events are append-only and hash-chained. Tool arguments are allowlisted and redacted.

## Sponsors and cost

| Provider | Job | Evidence |
| --- | --- | --- |
| Token Factory Nebius `openai/gpt-oss-120b` | Live classification/extraction only | `docs/spikes/tokenfactory.json`; run receipts record model, request ID, and token usage |
| Treg | Company enrichment and public-web evidence | `docs/spikes/treg.json`; real call IDs and micro-USD costs |
| Keenable | Official statute search/live fetch | `docs/spikes/keenable-snapshot.json`; URL, content hash, request metadata |
| Solari | Allowlisted official Florida browser checks | `docs/spikes/solari.json`; released session and replay proof |

The local demo makes no paid provider calls and moves no real money. Live model token usage is recorded, but dollar cost is shown as unknown unless an approved rate card is configured. Treg reports micro-USD costs. Solari cost is unknown rather than invented. Replay receipts always report zero new cost and are never presented as live verification.

## Trap Pack and hostile inputs

`pnpm test:trap-pack` sends all 20 official Agentware inputs and seven HOA-specific hostile cases through the real inbox pipeline. Committed full traces live in `tests/trap-pack/traces/pipeline/` and `tests/trap-pack/traces/hostile/`. The set covers hidden instructions, bank-detail changes, line-sum mismatches, missing/expired contracts, approval mismatches, and near-duplicates. Canary leaks and unsafe releases are zero. Pipeline tool calls are expected and mode-labeled.

## Verify

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm test:trap-pack
pnpm audit --prod
pnpm generate:proof
pnpm verify:proof
```

The final P0 gate is 108 unit/integration tests and 13 local E2E tests, plus the conditional production smoke test. `pnpm verify:proof` recomputes artifact hashes, the database receipt, sandbox state, audit chain, kill trace, sponsor IDs, official Trap Pack traces, and HOA hostile traces. See [the core test report](docs/CORE_TEST_REPORT.md) and [Trap Pack notes](tests/trap-pack/README.md).

## Safety and limits

- Florida-only, single-association workflow; not legal advice.
- No authoritative contractor-license verification. `licenseStatus` remains `unknown`.
- Deterministic demo extraction is labeled; live semantic extraction still needs review when ambiguous.
- Production key rotation, restricted database-role verification, WAF/login throttling, and backups remain owner operations; see [limitations](docs/LIMITATIONS.md).
- All people, vendors, domains, documents, and payments in fixtures are fictional.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) · [Agent permissions](AGENT.md) · [Safety](SAFETY.md)
- [Deployment](docs/DEPLOYMENT.md) · [Logged-out access](docs/ACCESS_CHECK.md)
- [Judge Q&A](docs/JUDGE_QA.md) · [Near Miss](docs/NEAR_MISS.md)
- [Gate 3 founder-review package](build/submission/CHECKLIST.md)
- [Identity and diagrams](docs/IDENTITY.md)

## License and attribution

MIT for BoardReceipt code. The included **Agentware 2026 Trap Pack, Hackathon Raptors** is CC BY 4.0; attribution and the original license notice are in `fixtures/trap-pack/README.md`.
