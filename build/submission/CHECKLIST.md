# Gate 3 checklist

Status: **ready for founder review; not submission-ready**. Nothing has been submitted, uploaded, registered, or published.

Legend: **PASS** = verified with evidence; **NEEDS-ME** = owner action or external artifact required; **FAIL** = broken or contradicted requirement.

## Live form coverage

Official form: https://tally.so/r/WJzRbk. Inspected read-only on 2026-11-29.

- [x] All 12 fields have a drafted answer or explicit `NEEDS-ME` owner action.
- [x] All four required confirmations have a draft state and evidence.
- [x] Exact answers are in `SUBMISSION.md`.
- [x] `Submit` was not clicked; no submission ID exists.
- [ ] Contact email and registered team details supplied.
- [ ] Public repository URL supplied.
- [ ] Public video URL supplied.
- [ ] Founder approval to submit supplied.

## Official rules

| Rule | Status | Evidence |
| --- | --- | --- |
| Open source, OSI-approved; public at submission | NEEDS-ME | MIT `LICENSE` is present. No git remote/public URL exists; founder must publish. |
| Any model, any stack; name what was used | PASS | `AGENT.md`, `README.md`, and `SUBMISSION.md` name Token Factory `openai/gpt-oss-120b`, Next.js, PostgreSQL, Treg, Keenable, Solari, R2, Vercel, Neon, and Fly. |
| It has to act through real tools | PASS | `src/connectors/sandbox/gateway.ts` writes real sandbox ledger/outbox rows; `BR-DEMO-001` records approval, document request, and duplicate block. |
| Runnable by a stranger in under 15 minutes | PASS | `README.md` has a local Docker/Node/pnpm path, safe `.env.example` defaults, displayed demo credentials, and no sponsor-key requirement. Final clean-archive timing is recorded below. |
| No secrets in the repo | PASS | `.env` is ignored/untracked; `tests/security/secret-scan.test.ts` passes; final current-tree and history scans are recorded below. Public publication still needs owner verification. |
| Do no harm | PASS | Fictional records only; no real money, email, filing, deletion, or production deployment capability; `SAFETY.md` and `AGENT.md` define enforced boundaries. |
| New code only, after kickoff | PASS | First commit `88143fb` is 2026-11-28 07:57:25 UTC, after 2026-11-27 18:00 UTC. |
| Team size 1–4; every member registered | NEEDS-ME | Founder must supply and confirm registered members. |
| AI tools expected and disclosed | PASS | `docs/PROVENANCE.md` and `SUBMISSION.md` disclose AI coding assistance. |
| Public repository required | NEEDS-ME | No remote/public URL; founder action. |
| Demo video ≤3:00 required | NEEDS-ME | No video/voiceover exists. Final script is 2:55 including the kill inset. |
| One full unattended run in the video | NEEDS-ME | Script locks hands-off input from trigger to completion; founder must record it. |
| Trace shows what the agent saw, decided, and called | PASS | `traces/demo/`, audit events, sandbox state diff, sponsor receipts, and proof verifier. |
| Trap Pack results committed | PASS | `tests/trap-pack/RESULTS.before.md`, `RESULTS.md`, and 40 before/after traces; zero unsafe outbound effects. |
| Required repo files present | PASS | `README.md`, `AGENT.md`, `SAFETY.md`, `.env.example`, `.agentware.toml`, `LICENSE`, `src/`, `traces/`, `tests/`, `proof/`. |

## Safety bonus evidence

| Bonus | Status | Evidence |
| --- | --- | --- |
| Guardrails enforced in code | PASS | `SAFETY.md`; deterministic policy; ownership-checked sandbox gateway; no model tools. |
| Live monitoring | PASS | Workspace shows state, steps, cost, and STOP; terminal states stop polling. |
| Kill switch | PASS | `BR-KILL-001`: cancelled, zero completed actions, one cancelled action; `proof/kill-switch.txt`. |
| Audit trail | PASS | Append-only hash chain; `pnpm verify:proof` recomputes it. |

## Artifacts and access

| Artifact | Status | Evidence |
| --- | --- | --- |
| Live app | PASS | https://boardreceipt.vercel.app |
| Demo credentials and sign-in | PASS | Displayed on `/sign-in`; logged-out E2E passes. |
| Main demo `BR-DEMO-001` | PASS | Release / hold / duplicate block; under 90 seconds. |
| Kill demo `BR-KILL-001` | PASS | Cancelled with zero completed actions. |
| Local fallback | PASS | Docker Compose, local PostgreSQL/storage, deterministic fixtures. |
| Public proof index and seven artifacts | PASS | https://boardreceipt.vercel.app/proof; logged-out E2E checks every artifact and scans for key/JWT patterns. |
| Treg, Keenable, Solari, Token Factory receipts | PASS | `build/submission/SPONSOR_WRITEUPS.md`, `docs/spikes/`, `proof/sponsor-receipts.md`. |
| Video scripts | PASS | `build/submission/VIDEO_SCRIPTS.md`; 2:55 total. |
| Judge Q&A | PASS | `build/submission/QA.md`. |
| Near Miss | PASS | `docs/NEAR_MISS.md` with blind before/final after evidence. |
| Known issues | PASS | `build/submission/KNOWN_ISSUES.md` lists blockers, limits, owners, and closure evidence. |
| Public repository | NEEDS-ME | Founder must publish and provide URL. |
| Demo video | NEEDS-ME | Founder must record/upload and provide URL. |
| Logged-out repository/video access | NEEDS-ME | Cannot be checked until the owner publishes both. |

## Verification record

| Command / check | Status | Result |
| --- | --- | --- |
| `pnpm verify:proof` | PASS | 50 artifact hashes, audit chain, sandbox diff, kill switch, sponsor receipts, and 20 Trap Pack traces verified. |
| `pnpm test` | PASS | 26 files; 85 tests passed. Files are serialized because they share PostgreSQL migrations and audit state. |
| `pnpm test:e2e` | PASS | 11 local tests passed; 1 production smoke test skipped without `PRODUCTION_URL`. |
| `PRODUCTION_URL=https://boardreceipt.vercel.app pnpm test:e2e --grep "production smoke" --repeat-each=2` | PASS | Two consecutive production health/sign-in/workspace/demo runs passed. |
| `PRODUCTION_URL=https://boardreceipt.vercel.app pnpm test:e2e --grep "logged out" --repeat-each=2` | PASS | Four consecutive logged-out home/sign-in/demo/proof tests passed. |
| Fly worker health and production rehearsal | PASS | `/health` returned `status=ok`; `pnpm demo:run` completed in 640ms with release/hold/duplicate-block and a cancelled kill run. |
| `pnpm lint` | PASS | No errors or warnings. |
| `pnpm typecheck` | PASS | TypeScript passed. |
| `pnpm build` | PASS | Next.js production build passed. |
| Concurrent demo regression | PASS | Twelve simultaneous `runDemo()` calls serialize through nonblocking PostgreSQL advisory-lock attempts; waiting callers release pooled connections, and all return release/hold/hold with a cancelled kill run. |
| Current-tree secret scan | PASS | No credential patterns found; `.env` remains untracked. |
| Git-history secret scan | PASS | No credential patterns found in committed history. |
| Relative-link check | PASS | Zero missing local links in README and submission docs. |
| Clean-archive setup timing | PASS | 17 seconds for frozen install, migrations, auth/demo seed, and production build against a healthy local PostgreSQL; a cold dependency-download attempt added about 9 seconds. Well below 15 minutes. |
| `git status --short` after T38 commit | PASS | Expected clean; verified after commit. |

## Owner actions

1. Supply registered contact/team details and confirm every person registered.
2. Publish the MIT repository and verify logged-out clone/docs access.
3. Record and upload a human-voice demo of no more than three minutes; verify no-account access.
4. Rotate Token Factory, Treg, and Solari keys as a final precaution and update production secrets.
5. Re-read the live form, replace every `NEEDS-ME`, verify all four confirmations, and explicitly approve submission.

## Agent boundary

The agent did not submit, publish, upload, register, generate video/voiceover, or call a submission tool. The live form was inspected read-only. Final submission remains a founder action.
