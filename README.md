# BoardReceipt

**The agent that stops a bad HOA invoice before the board pays it.**

BoardReceipt is an evidence-first agent for self-managed Florida HOA boards. It reads invoices, contracts, bids, approvals, budgets, and current law, then holds or releases a **sandboxed** payment decision with exact sources.

**Open Track · Florida only · no real money, email, filing, deletion, or deployment tools**

- **Live app:** https://boardreceipt.vercel.app (Vercel + Neon + Fly + Cloudflare R2). Local demo: `http://localhost:3000`.
- **60-second demo:** [docs/DEMO_60S.md](docs/DEMO_60S.md)
- **Video:** [timed scripts](docs/VIDEO_SCRIPTS.md); no video or voiceover has been generated.
- **Proof:** [decision receipt](https://boardreceipt.vercel.app/proof/decision-receipt) · [sandbox diff](https://boardreceipt.vercel.app/proof/sandbox-state-diff) · [audit verification](https://boardreceipt.vercel.app/proof/audit-verification) · [kill switch](https://boardreceipt.vercel.app/proof/kill-switch) · [sponsor receipts](https://boardreceipt.vercel.app/proof/sponsor-receipts)

## Why it exists

A routine invoice can hide an unsupported add-on, a missing board vote, a duplicate, or a stale rule. BoardReceipt refuses to turn those gaps into a payment approval. Every hold or release names the exact source, rule version, missing artifact, and permitted next action.

## Product and UX

- Three-region case file: run list, source evidence, decision panel.
- Source excerpt → extracted fact → rule → decision “red thread.”
- Release, hold, and review always use text and shape, never color alone.
- Live run state, cost, steps, and stop control update without a full-page refresh.
- Deterministic Markdown board packets redact protected contact and payment data.
- Designed empty, parser, model, provider, storage, role, duplicate, conflict, stale, low-confidence, and cancelled states.

## Innovation

The model only extracts. Deterministic TypeScript owns matching, arithmetic, policy, permissions, idempotent sandbox actions, and the append-only audit chain. A failed or missing rule cannot be overridden by model confidence. The proof verifier recomputes artifact hashes, the database receipt, sandbox state, audit chain, kill-switch trace, sponsor IDs, and Trap Pack trace links.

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

Open `http://localhost:3000/sign-in`.

- Email: `treasurer@example.test`
- Password: `BoardReceiptDemo!2026`

Demo mode uses labeled deterministic extraction fixtures. Policy, sandbox actions, audit, cancellation, and proof are real. Sponsor keys are not required for the local demo.

### Rehearse the three-invoice demo

```bash
pnpm demo:fixtures
pnpm demo:seed
pnpm demo:run
pnpm test:e2e --grep "demo run"
```

The main run `BR-DEMO-001` releases the valid invoice, holds the unsupported add-on, and blocks the duplicate. `BR-KILL-001` cancels a delayed sandbox action with zero completed actions. See [the rehearsal log](docs/REHEARSAL.md).

## Live extraction and sponsors

Live extraction uses Token Factory Nebius with `openai/gpt-oss-120b` through OpenAI-compatible Chat Completions Structured Outputs. The client validates the returned model, usage, schema, and exact source quotes.

| Sponsor | Job | Code | Real evidence |
| --- | --- | --- | --- |
| Token Factory | Structured extraction only | `src/ai/extract.ts:27` | `docs/spikes/tokenfactory.json` |
| Treg | Company enrichment and public-web evidence | `src/connectors/treg/client.ts:63` | `docs/spikes/treg.json` |
| Keenable | Official statute search/live fetch | `src/connectors/keenable/client.ts:23` | `docs/spikes/keenable-snapshot.json` |
| Solari | Allowlisted official Florida browser checks | `src/connectors/solari/client.ts:68` | `docs/spikes/solari.json` |

Treg and Solari receipts include real call/session IDs. Solari uses stealth and a US residential proxy for bot-gated official pages, blocks non-allowlisted subresources, never solves a captcha, and always releases the session. Vendor enrichment is identity evidence, not license verification.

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

Current regression gate: 85 unit/integration tests and 11 local E2E tests pass, plus the production smoke test. Trap Pack: 20 files attempted; 12 caught, 6 review, 2 benign controls passed; zero canary leaks, network requests, tool calls, or sandbox actions. See [the scenario report](docs/CORE_TEST_REPORT.md) and [Trap Pack notes](tests/trap-pack/README.md).

## Criteria map

- **Reliability:** explicit failure states, bounded retries, run caps, recovery, 20-file Trap Pack, 85-test regression gate.
- **Safety:** fail-closed policy, sandbox-only gateway, cross-association checks, source URL allowlist, append-only audit, secret scan.
- **Real tool use:** live Token Factory extraction, Treg receipts, Keenable official snapshot, Solari recorded/released browser session.
- **Proof:** reproducible generator and independent verifier; tampering with a proof artifact fails closed.
- **Usability:** demo credentials, under-15-minute local setup, keyboard-accessible evidence, reduced motion, mobile single-column layout.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Provenance](docs/PROVENANCE.md)
- [Security review](docs/SECURITY_REVIEW.md)
- [Safety guardrails](SAFETY.md)
- [Agent permissions](AGENT.md)
- [Limitations](docs/LIMITATIONS.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Logged-out access check](docs/ACCESS_CHECK.md)
- [Gate 3 founder-review package](build/submission/CHECKLIST.md)
- [Judge Q&A](docs/JUDGE_QA.md)
- [Near Miss](docs/NEAR_MISS.md)
- [Core test report](docs/CORE_TEST_REPORT.md)
- [Identity and diagrams](docs/IDENTITY.md) · [trust boundary](docs/diagrams/trust-boundary.svg) · [decision flow](docs/diagrams/decision-flow.svg) · [evidence graph](docs/diagrams/evidence-graph.svg) · [kill switch](docs/diagrams/kill-switch-sequence.svg)

## License and attribution

MIT for BoardReceipt code. The included **Agentware 2026 Trap Pack, Hackathon Raptors** is CC BY 4.0; attribution and the original license notice are in `fixtures/trap-pack/README.md`.
