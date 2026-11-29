# Submission video script

Status: scripts and shot lists only. No video, screen recording, synthetic voice, or voiceover has been generated.

Target length: **2:55** — a 2:30 primary unattended run plus a 0:25 human kill-switch inset.

## Exact demo state

- Live app: https://boardreceipt.vercel.app
- Local fallback: `http://localhost:3000`
- Association: Cedar Trace HOA (fictional)
- User: `treasurer@example.test`
- Password: `BoardReceiptDemo!2026`
- Main invoice run: UUID shown in `docs/REHEARSAL.md`
- Human STOP run: a new UUID created during the inset
- Invoice A: valid monthly landscaping, $200.00 — release
- Invoice B: landscaping plus unsupported emergency tree removal, $1,000.00 — hold
- Invoice C: duplicate of Invoice A — duplicate block
- Mode: `DEMO_MODE=1`; deterministic extraction over real parsed fixture text; historical sponsor receipts are labeled replay
- Real systems: worker inbox, PostgreSQL, deterministic policy, sandbox ledger/outbox, audit chain, cancellation, trace export, proof verifier

## Primary unattended run — 2:30

| Time | Human narration | Shot / action |
| --- | --- | --- |
| 0:00–0:10 | “BoardReceipt stops a bad HOA invoice before the board pays it.” | Open sign-in. Show the wordmark, descriptor, and displayed demo credentials. |
| 0:10–0:20 | “Cedar Trace HOA has three invoices plus contract, bid, minute, and budget records.” | Sign in to `/workspace`. Show the association inbox and run list. |
| 0:20–0:30 | “One click drops the paper into the inbox. The worker takes it from there.” | Click **Run the incoming paper** once. Show the new UUID run and live state. **Hands off keyboard and mouse until completion.** |
| 0:30–0:50 | “The worker scans untrusted content, classifies and extracts the real PDFs, matches exact evidence, and records labeled replay tool receipts.” | Observe only. Show state, steps, cost, tool timeline, and STOP. |
| 0:50–1:10 | “Three unattended invoice runs finish: release, unsupported hold, duplicate block.” | Show the run list with all three terminal outcomes. |
| 1:10–1:30 | “The emergency line traces to the signed scope and missing approval. Only a sandbox document request is permitted.” | Open Invoice B. Trace line → contract → minutes → rule; show `draft_request`. |
| 1:30–1:45 | “The valid invoice releases with exact sources. The repeated invoice is blocked, not paid twice.” | Open Invoice A and C receipts; show `approve_for_payment` and `duplicate_block`. |
| 1:45–2:00 | “Every tool call and action is audited. The full JSON trace shows documents, facts, receipts, rules, decision, and action.” | Open the live timeline and download the trace. |
| 2:00–2:15 | “The proof verifier recomputes the real pipeline artifacts and fails closed on tampering.” | Open the public proof index and verified artifact count. |
| 2:15–2:30 | “Fictional records; real policy, sandbox, audit, and kill switch. No real money or messages.” | End on the workspace and proof index. |

## Human kill-switch inset — 0:25, after the main run

| Time | Human narration | Shot / action |
| --- | --- | --- |
| 0:00–0:05 | “Start a separate demo run and wait for VERIFY.” | Click **Run the incoming paper** again. Show state `verify` and the live tool timeline. |
| 0:05–0:12 | “The treasurer presses STOP.” | Click the real **STOP** button. |
| 0:12–0:20 | “The worker observes cancellation, aborts the in-flight call, and prevents later actions.” | Show `cancelled`, a cancelled `tool.returned` event, and zero completed sandbox actions. |
| 0:20–0:25 | “The actor and cancellation are written to the hash-chained audit log.” | Show `run.cancelled` and the trace export. |

Do not substitute the automated kill fixture for the human UI STOP. The automated fixture remains regression proof only.

## Local fallback — 2:00 maximum

Start Docker Compose, run `pnpm auth:seed`, `pnpm demo:seed`, and `pnpm worker`, then open `http://localhost:3000/sign-in`. Use the same shots and narration. Label deterministic extraction, replay receipts, and local storage. Do not imply a live sponsor call.

## Capture and edit rules

- Keep the primary run continuous from 0:20 through completion; no hidden click, restart, or manual repair.
- Human setup and receipt inspection happen outside the unattended segment.
- Keep the final file at or below 3:00, including the human STOP inset.
- Use a human voice. The agent does not generate video or voiceover.
- Never show `.env`, provider keys, or presigned URLs.
- Uploading the recording and entering its URL are founder actions; neither has happened.
