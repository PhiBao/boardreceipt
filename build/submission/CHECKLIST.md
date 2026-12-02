# Gate 3 checklist

Status: **submitted by the founder on 2026-11-30**. The main Agentware form and the Near Miss form were submitted outside this repository. Confirmation details and personal fields are withheld from the repo.

Legend: **PASS** = verified with evidence; **NEEDS-ME** = owner action or external artifact required; **FAIL** = broken or contradicted requirement.

## Live form coverage

Official form: https://tally.so/r/WJzRbk. Inspected read-only on 2026-11-29.

- [x] All 12 fields have a drafted answer or explicit `NEEDS-ME` owner action.
- [x] All four required confirmations have a draft state and evidence.
- [x] Exact answers are in `SUBMISSION.md`.
- [x] Founder submitted the live form after review; confirmation ID held outside the repo.
- [x] Contact email and registered team details supplied outside the repo.
- [x] Public repository URL supplied: `https://github.com/PhiBao/boardreceipt`.
- [x] Public video URL supplied outside the repo.
- [x] Founder approval to submit supplied.

## Official rules

| Rule | Status | Evidence |
| --- | --- | --- |
| Open source, OSI-approved; public at submission | PASS | MIT `LICENSE` is present and the repo is public at `https://github.com/PhiBao/boardreceipt`. |
| Any model, any stack; name what was used | PASS | `AGENT.md`, `README.md`, and `SUBMISSION.md` name Token Factory `openai/gpt-oss-120b`, Next.js, PostgreSQL, Treg, Keenable, Solari, R2, Vercel, Neon, and Fly. |
| It has to act through real tools | PASS | The worker executes UUID inbox runs through the real pipeline; the sandbox gateway records approval, document request, and duplicate block. |
| Runnable by a stranger in under 15 minutes | PASS | `README.md` has a local Docker/Node/pnpm path, safe `.env.example` defaults, displayed demo credentials, and no sponsor-key requirement. Final clean-archive timing is recorded below. |
| No secrets in the repo | PASS | `.env` is ignored/untracked; `tests/security/secret-scan.test.ts` passes; final current-tree and history scans are recorded below. Public publication still needs owner verification. |
| Do no harm | PASS | Fictional records only; no real money, email, filing, deletion, or production deployment capability; `SAFETY.md` and `AGENT.md` define enforced boundaries. |
| New code only, after kickoff | PASS | First commit `88143fb` is 2026-11-28 07:57:25 UTC, after 2026-11-27 18:00 UTC. |
| Team size 1–4; every member registered | NEEDS-ME | Founder must supply and confirm registered members. |
| AI tools expected and disclosed | PASS | `docs/PROVENANCE.md` and `SUBMISSION.md` disclose AI coding assistance. |
| Public repository required | PASS | `https://github.com/PhiBao/boardreceipt` is public under MIT. |
| Demo video ≤3:00 required | NEEDS-ME | `build/submission/boardreceipt-demo.mp4` is 1:35 with narration and subtitles; public upload remains a founder action. |
| One full unattended run in the video | PASS | The continuous take has one trigger click and no further input until all seven runs complete. |
| Trace shows what the agent saw, decided, and called | PASS | `traces/demo/`, audit events, sandbox state diff, sponsor receipts, and proof verifier. |
| Trap Pack results committed | PASS | 20 official inputs and seven HOA hostile cases traverse the real pipeline with full traces; zero canary leaks or unsafe releases. |
| Required repo files present | PASS | `README.md`, `AGENT.md`, `SAFETY.md`, `.env.example`, `.agentware.toml`, `LICENSE`, `src/`, `traces/`, `tests/`, `proof/`. |

## Safety bonus evidence

| Bonus | Status | Evidence |
| --- | --- | --- |
| Guardrails enforced in code | PASS | `SAFETY.md`; deterministic policy; ownership-checked sandbox gateway; no model tools. |
| Live monitoring | PASS | Workspace shows state, steps, cost, and STOP; terminal states stop polling. |
| Kill switch | PASS | Human UI STOP during VERIFY aborts the worker call within the E2E budget with zero completed actions; automated pipeline proof also passes. |
| Audit trail | PASS | Append-only hash chain; `pnpm verify:proof` recomputes it. |

## Artifacts and access

| Artifact | Status | Evidence |
| --- | --- | --- |
| Live app | PASS | https://boardreceipt.vercel.app |
| Demo credentials and sign-in | PASS | Displayed on `/sign-in`; logged-out E2E passes. |
| Main inbox demo | PASS | Seven documents produce three UUID invoice runs: release / hold / duplicate block; latest local rehearsal 5,787ms. |
| Human kill demo | PASS | UI STOP during slowed VERIFY cancels the worker run with zero completed actions. |
| Local fallback | PASS | Docker Compose, local PostgreSQL/storage, deterministic fixtures. |
| Public proof index and seven artifacts | PASS | https://boardreceipt.vercel.app/proof; logged-out E2E checks every artifact and scans for key/JWT patterns. |
| Treg, Keenable, Solari, Token Factory receipts | PASS | `build/submission/SPONSOR_WRITEUPS.md`, `docs/spikes/`, `proof/sponsor-receipts.md`. |
| Video scripts | PASS | `build/submission/VIDEO_SCRIPTS.md`; 2:55 total. |
| Judge Q&A | PASS | `build/submission/QA.md`. |
| Near Miss | PASS | `docs/NEAR_MISS.md` with blind before/final after evidence; published at https://dev.to/memeshe/we-ran-the-agentware-trap-pack-blind-the-guardrail-held-the-detector-missed-4e2b |
| Known issues | PASS | `build/submission/KNOWN_ISSUES.md` lists blockers, limits, owners, and closure evidence. |
| Public repository | PASS | `https://github.com/PhiBao/boardreceipt`. |
| Demo video | NEEDS-ME | Rendered locally; founder must upload and provide URL. |
| Logged-out repository/video access | NEEDS-ME | Cannot be checked until the owner publishes both. |

## Verification record

| Command / check | Status | Result |
| --- | --- | --- |
| `pnpm verify:proof` | PASS | 79 artifact hashes, real pipeline traces, audit chain, sandbox diff, kill switch, sponsor receipts, 20 official Trap Pack traces, and seven HOA hostile traces verified. |
| `pnpm test` | PASS | 32 files; 108 tests passed. Files are serialized because they share PostgreSQL migrations and audit state. |
| `pnpm test:e2e` | PASS | 13 local tests passed; 1 production smoke test skipped without `PRODUCTION_URL`. |
| `PRODUCTION_URL=https://boardreceipt.vercel.app pnpm test:e2e --grep "production smoke" --repeat-each=2` | PASS | Two consecutive production health/sign-in/workspace/demo runs passed. |
| `PRODUCTION_URL=https://boardreceipt.vercel.app pnpm test:e2e --grep "logged out" --repeat-each=2` | PASS | Four consecutive logged-out home/sign-in/demo/proof tests passed. |
| Fly worker health and production rehearsal | PASS | `/health` returned `status=ok`; `pnpm demo:run` completed in 23,137ms with release/hold/duplicate-block and a cancelled kill run. Cloudflare triggers Fly every five minutes; Vercel daily cron is backup. |
| `pnpm lint` | PASS | No errors or warnings. |
| `pnpm typecheck` | PASS | TypeScript passed. |
| `pnpm build` | PASS | Next.js production build passed. |
| Inbox concurrency regression | PASS | Inbox cycles use a nonblocking PostgreSQL advisory lock; association records are processed before invoice runs and duplicate SHA-256 claims create one run. |
| Current-tree secret scan | PASS | No credential patterns found; `.env` remains untracked. |
| Git-history secret scan | PASS | No credential patterns found in committed history. |
| Relative-link check | PASS | Zero missing local links in README and submission docs. |
| Clean-archive setup timing | PASS | 17 seconds for frozen install, migrations, auth/demo seed, and production build against a healthy local PostgreSQL; a cold dependency-download attempt added about 9 seconds. Well below 15 minutes. |
| `git status --short` after T45 commit | PASS | Expected clean; verified after commit. |

## Owner actions

1. Keep confirmation IDs, registered contact/team details and the public video URL outside the repo.
2. Verify logged-out clone/docs access to `https://github.com/PhiBao/boardreceipt`.
3. Rotate Token Factory, Treg, and Solari keys as a final precaution and update production secrets.
4. Keep the published Near Miss article link in `docs/NEAR_MISS.md` for the contest record.

## Agent boundary

The agent prepared the live-form draft and the Near Miss article. The founder submitted both forms and clicked `Submit`. The agent did not register the team or publish/upload the video. The API key used for the DEV article was supplied for that one request and was not written to the repo.
