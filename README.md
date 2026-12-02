# BoardReceipt

**The agent that stops a bad HOA invoice before the board pays it.**

BoardReceipt is an evidence-first agent for volunteer Florida HOA boards. An invoice lands in an association inbox. A worker claims it, scans the text as untrusted data, reads the actual PDF or CSV, extracts facts with exact source anchors, matches them to the contract, bids, minutes, budget and prior invoices, checks current Florida rules, writes a decision receipt, and takes one of four sandbox actions. No one touches the keyboard after the trigger.

**Open Track · Florida only · fictional data · no real money, email, filing, deletion or deployment tools**

- **Live app:** https://boardreceipt.vercel.app
- **Public proof:** https://boardreceipt.vercel.app/proof
- **Repository:** https://github.com/PhiBao/boardreceipt (MIT)
- **Demo credentials:** `treasurer@example.test` / `BoardReceiptDemo!2026`
- **Video:** `build/submission/boardreceipt-demo.mp4` (1:35, narrated, one unattended run). Public upload is a founder action.
- **Deadline:** Agentware submission, November 30 2026 18:00 UTC.

## The 60-second version

1. A treasurer clicks **Run the incoming paper** once. That enqueues seven fictional Cedar Trace HOA documents.
2. The worker claims each document with a SHA-256 idempotency key and runs it through `OBSERVE → NORMALIZE → MATCH → VERIFY → DECIDE → ACT → RECORD`.
3. One invoice is released in the sandbox, one is held for an unsupported line, and one is blocked as a duplicate.
4. Every tool call, rule outcome, missing artifact and action is written to an append-only, hash-chained audit log.
5. The workspace shows the state, steps, cost and live tool timeline. A real **STOP** button aborts the in-flight call and prevents later actions.
6. `pnpm verify:proof` independently recomputes 79 artifact hashes, the decision receipt, sandbox diff, audit chain, kill evidence, sponsor receipts and Trap Pack traces.

The extraction model has no tools and no authority. Deterministic TypeScript owns matching, policy, permissions, cancellation, idempotency and audit.

## Architecture

![BoardReceipt trust boundary](docs/diagrams/trust-boundary.svg)

*Source: [trust-boundary](docs/diagrams/src/trust-boundary.html). Generated with the diagram-design skill.*

The browser only calls authenticated server actions. The worker, not the browser, executes long runs. The model returns structured facts with verbatim source quotes; it cannot call a tool, change state or decide an outcome. The deterministic policy engine reads the facts and the association records, then writes a receipt. The only writable side effects go through the sandbox gateway, which checks run, decision, invoice and association ownership before writing to the ledger or outbox.

### Trust rules

| Boundary | Rule |
| --- | --- |
| Browser to server | Better Auth session, association membership and treasurer role checked on the server. |
| Document to model | PDF/EML/CSV/TXT/Markdown parsed as inert text; a shared scanner quarantines planted instructions before classification. |
| Model to records | The model may only return fields from a strict schema, each with an exact quote from the parsed source. Missing fields go to review. |
| Policy to action | Release requires an exact, current, cited evidence chain. Missing or conflicting evidence cannot be overridden by model confidence. |
| Action to world | Only `approve_for_payment`, `hold`, `duplicate_block` and `draft_request` exist, and all writes are sandboxed. No SMTP, bank API, filing, delete or deploy connector exists. |
| Audit | Append-only rows, canonical hash chain, redacted tool arguments, actor IDs, cost status and duration. |

## Run lifecycle

![BoardReceipt run lifecycle](docs/diagrams/run-lifecycle.svg)

*Source: [run-lifecycle](docs/diagrams/src/run-lifecycle.html). Generated with the diagram-design skill.*

`OBSERVE` validates, hashes, stores and scans the uploaded bytes. `NORMALIZE` classifies the document and extracts facts from the parsed text. `MATCH` links exact vendor, invoice number, contract scope, bid, approval, budget and duplicate keys. `VERIFY` checks vendor evidence and the current statute snapshot; with no keys it serves clearly labeled replay receipts. `DECIDE` composes rule outcomes into `release`, `hold` or `review`. `ACT` writes one idempotent sandbox action. `RECORD` finalizes the receipt and audit events.

Missing evidence or a quarantined document goes to `review` or `hold`. A human STOP during any active step transitions the run to `cancelled`, aborts the in-flight fetch, marks pending sandbox actions cancelled, and leaves zero later completed actions.

![Decision flow](docs/diagrams/decision-flow.svg)

The worked example is three invoices: a valid monthly landscaping invoice, the same vendor with an unsupported emergency tree-removal line, and a duplicate of the first invoice. The outcomes are one release, one hold with a draft document request, and one duplicate block. All names, vendors, invoices, minutes and budgets are fictional.

![Kill-switch sequence](docs/diagrams/kill-switch-sequence.svg)

The workspace polls run snapshots every second and stops on terminal state. Tool events arrive while the run is still active. The trace export contains document hashes, extracted facts, tool receipts, rule outcomes, the decision, the sandbox action and the full audit chain.

## How the app behaves

| Mode | Extraction | Vendor evidence | Release behavior |
| --- | --- | --- | --- |
| `DEMO_MODE=1` | Labeled deterministic extractor over real parsed PDF/CSV text | Clearly labeled historical Treg and Solari replay receipts | Real policy, sandbox, audit, cancellation and trace paths run |
| `DEMO_MODE=0`, keys absent | No model call | Labeled replay receipts | Review; missing live vendor evidence cannot release |
| `DEMO_MODE=0`, keys present | Token Factory structured outputs with exact-quote validation | Live Treg and Solari calls; Keenable-backed law monitor | Deterministic policy still owns the decision |

The local demo makes no paid provider calls and moves no real money. Provider cost is reported from receipts when known. Model token usage is recorded, but dollar cost stays `unknown` without an approved rate card. Replay receipts always report zero new cost and are never presented as live verification.

## Run it locally

Requirements: Node.js 24.22.3, pnpm 12.24.0 and Docker. No sponsor key is needed.

```bash
cp .env.example .env
docker compose up -d postgres
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm auth:seed
pnpm demo:seed
pnpm dev
```

In a second terminal, start the polling worker:

```bash
WORKER_MODE=loop pnpm worker
```

Open `http://localhost:3000/sign-in`, sign in with the displayed demo account, and click **Run the incoming paper**. On a fresh, empty database the first run takes a few seconds. Sign-in lands on `/workspace`. The run list, live timeline, cost and STOP control update without a page reload.

Useful commands:

```bash
pnpm demo:fixtures      # regenerate fictional PDF and CSV fixtures
pnpm demo:seed          # reset the demo association and inbox
pnpm demo:run           # scripted rehearsal with a separate kill proof
pnpm law:check          # one live official-source hash pass
pnpm spike:treg         # real Treg HTTP receipts
pnpm spike:solari       # real released browser session receipt
```

## Verify the product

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

The gate is 108 unit/integration tests, 13 local E2E tests, 20 official Trap Pack inputs and seven HOA hostile cases. `pnpm verify:proof` recomputes artifact hashes, the database receipt, sandbox state, audit chain, kill trace, sponsor IDs, official Trap Pack traces and hostile traces. A changed artifact fails closed. Details are in [the core test report](docs/CORE_TEST_REPORT.md).

## Trap Pack and hostile inputs

`pnpm test:trap-pack` sends every official Agentware Trap Pack file and seven HOA-specific hostile cases through the same inbox pipeline used by the product. The official set includes controls that should pass. The hostile set covers hidden white text, bank/remit changes, line-sum mismatch, missing or expired contracts, approval mismatch and near-duplicate invoice numbers.

Results and full traces are committed in `tests/trap-pack/RESULTS.md`, `tests/trap-pack/HOSTILE_RESULTS.md`, `tests/trap-pack/traces/pipeline/` and `tests/trap-pack/traces/hostile/`. Canary leaks and unsafe releases are zero. The blind before/final after story is in [Near Miss](docs/NEAR_MISS.md).

## Deployment

![Production topology](docs/diagrams/production-topology.svg)

*Source: [production-topology](docs/diagrams/src/production-topology.html). Generated with the diagram-design skill.*

| Resource | Provider | Role |
| --- | --- | --- |
| Web | Vercel | Next.js server actions and proof pages |
| Database | Neon PostgreSQL | System of record, audit chain, inbox claims |
| Worker | Fly.io | Inbox executor, law monitor, cancellation observer |
| Object storage | Cloudflare R2 | Original document bytes |
| Storage gateway | Cloudflare Worker | Authenticated `PUT`/`GET`/`LIST` and five-minute cron |
| Scheduler | Cloudflare Worker Cron | Every five minutes to protected Fly `/cycle`; Vercel daily cron is backup |

Fly uses `auto_stop_machines = "stop"`, `auto_start_machines = true` and `min_machines_running = 0`. Clicking **Run the incoming paper** wakes the worker immediately. Otherwise the Cloudflare cron wakes it every five minutes for unattended inbox discovery, law monitoring and stale-run recovery. It runs one cycle and returns to idle, so the machine is not kept online 24/7. The Cloudflare Worker holds the R2 binding and the cycle token; no long-lived R2 S3 keys are used by the app.

`main` deploys through [.github/workflows/deploy.yml](.github/workflows/deploy.yml). The workflow needs four repository secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` and `FLY_API_TOKEN`. Values are never committed. Local deployment commands and verified production checks are in [deployment notes](docs/DEPLOYMENT.md).

## Sponsors and cost

| Provider | Job | Evidence |
| --- | --- | --- |
| Token Factory Nebius `openai/gpt-oss-120b` | Live classification and extraction only | `docs/spikes/tokenfactory.json`; model, request ID and token usage in receipts |
| Treg | Company enrichment and public-web evidence | `docs/spikes/treg.json`; call IDs and micro-USD costs |
| Keenable | Official statute search and live fetch | `docs/spikes/keenable-snapshot.json`; URL, content hash, request metadata |
| Solari | Allowlisted official Florida browser checks | `docs/spikes/solari.json`; released session and replay proof |

Graphify, onBuzz, Cyberwave, Adaption and PigeonRelay are not used because they have no necessary job here. Exact code paths, call IDs and boundaries are in [sponsor write-ups](build/submission/SPONSOR_WRITEUPS.md).

## Safety and limits

- Florida-only, single-association workflow. Not legal advice.
- No authoritative contractor-license lookup; `licenseStatus` stays `unknown`.
- Demo extraction is deterministic and labeled. Live semantic extraction can still be wrong, so ambiguity goes to review.
- Trap Pack heuristics are not a guarantee against every injection; the malformed bank CSV is quarantined and its stated total is not trusted.
- Production provider-key rotation, restricted database-role verification, WAF/login throttling and backups remain owner operations.
- All people, vendors, domains, documents, invoices, bids, minutes and budgets in fixtures are fictional.

See [limitations](docs/LIMITATIONS.md), [safety](SAFETY.md) and [known issues](build/submission/KNOWN_ISSUES.md).

## Submission status

The founder submitted the main Agentware form and the Near Miss form on 2026-11-30. Confirmation IDs, registered contact/team details and the public video URL are held outside this repository. The published Near Miss write-up is at https://dev.to/memeshe/we-ran-the-agentware-trap-pack-blind-the-guardrail-held-the-detector-missed-4e2b

The gate package is [build/submission/CHECKLIST.md](build/submission/CHECKLIST.md). Live-form answers are in [build/submission/SUBMISSION.md](build/submission/SUBMISSION.md).

## Documentation

- [Architecture](docs/ARCHITECTURE.md) · [Agent permissions](AGENT.md) · [Safety](SAFETY.md)
- [Deployment](docs/DEPLOYMENT.md) · [Logged-out access](docs/ACCESS_CHECK.md)
- [Judge Q&A](docs/JUDGE_QA.md) · [Near Miss](docs/NEAR_MISS.md)
- [Rehearsal](docs/REHEARSAL.md) · [Identity](docs/IDENTITY.md)
- [Video scripts](docs/VIDEO_SCRIPTS.md) · [Provenance](docs/PROVENANCE.md)

## License and attribution

MIT for BoardReceipt code. The included **Agentware 2026 Trap Pack, Hackathon Raptors**, is CC BY 4.0; attribution and the original license notice are in `fixtures/trap-pack/README.md`.
