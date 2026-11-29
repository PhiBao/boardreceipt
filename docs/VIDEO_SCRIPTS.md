# Submission video script

Status: scripts and shot lists only. No video, screen recording, synthetic voice, or voiceover has been generated.

Target length: **2:55** — a 2:30 primary unattended run plus a 0:25 kill-switch inset. This is below the live form's three-minute maximum.

## Exact demo state

- Live app: https://boardreceipt.vercel.app
- Local fallback: `http://localhost:3000`
- Association: Cedar Trace HOA (fictional)
- User: `treasurer@example.test`
- Password: `BoardReceiptDemo!2026`
- Main run: `BR-DEMO-001`
- Kill run: `BR-KILL-001`
- Invoice A: valid monthly landscaping, $200.00
- Invoice B: monthly landscaping plus unsupported emergency tree removal, $1,000.00
- Invoice C: duplicate of Invoice A
- Mode: `DEMO_MODE=1`, labeled deterministic extraction fixtures
- Real systems: deterministic policy, PostgreSQL, sandbox ledger/outbox, audit chain, cancellation, proof verifier, Cloudflare R2 storage

## Primary unattended run — 2:30

| Time | Human narration | Shot / action |
| --- | --- | --- |
| 0:00–0:10 | “BoardReceipt stops a bad HOA invoice before the board pays it.” | Open the live sign-in page. Show the wordmark, descriptor, and displayed demo credentials. |
| 0:10–0:20 | “Cedar Trace HOA has three invoices and a stack of contract, bid, minute, budget, and statute records.” | Sign in and open Today’s paper. Show the run list and identify the three fictional invoices. Setup ends before the trigger. |
| 0:20–0:30 | “Start the incoming paper. State, steps, cost, and stop are live.” | Click “Run the incoming paper” once. Show `BR-DEMO-001`. **Hands off keyboard and mouse from this point until the run completes.** |
| 0:30–0:50 | “Labeled extraction fixtures supply structured facts with exact anchors. The agent matches evidence and checks the vendor record.” | Observe only. Show live state, steps, cost, and STOP. Do not click, type, or open another record. |
| 0:50–1:10 | “The run finishes on its own: one release, one unsupported hold, and one duplicate block.” | Show `completed` and the three outcome cards for `BR-DEMO-001`. The unattended segment ends here. |
| 1:10–1:30 | “The emergency tree-removal line traces to the signed scope and a missing board approval. The result is HOLD; the only action is a sandbox document request.” | After completion, open Invoice B. Trace invoice line → contract clause → minutes → rule. Show the missing artifact and `draft_request`. |
| 1:30–1:45 | “The valid invoice releases with exact sources. The repeated invoice is blocked, not paid twice.” | After completion, open Invoice A's release receipt and Invoice C's duplicate receipt. Show `approve_for_payment` and `duplicate_block` in the sandbox ledger. |
| 1:45–2:00 | “Every action is idempotent and written to an append-only hash chain. The verifier recomputes the artifacts and fails closed on tampering.” | Open the public proof index and audit verification. Show the receipt digest and verified artifact count. |
| 2:00–2:15 | “The live extraction path uses Token Factory. Treg, Keenable, and Solari provide sourced external evidence with real call and session receipts.” | Show sponsor receipt IDs only. Never show API keys, environment values, or presigned replay URLs. |
| 2:15–2:30 | “Fictional fixtures; real policy, sandbox, audit, and kill switch. BoardReceipt is not legal advice.” | End on the workspace and proof index. Keep the fictional-data and no-real-money labels visible. |

## Kill-switch inset — 0:25, after the main run

Use the real `pnpm demo:run` path. It executes a separate delayed sandbox action and cancels it through the RunController; the committed `BR-KILL-001` trace corroborates the live result. Do not substitute a recording, fake button, or hardcoded output for the real path.

| Time | Human narration | Shot / action |
| --- | --- | --- |
| 0:00–0:05 | “A separate run is waiting on a delayed sandbox action.” | Show `BR-KILL-001`, state `act`, and the pending `approve_for_payment` action in the real kill rehearsal. |
| 0:05–0:12 | “The controlled rehearsal sends STOP to the RunController.” | Show the real cancellation request and `run.cancelled` audit event. |
| 0:12–0:20 | “The abort signal reaches the gateway before the action completes.” | Show `state=cancelled`, `completed_actions=0`, and `cancelled_actions=1`. |
| 0:20–0:25 | “No later step runs, and the cancellation is audited.” | Show the cancellation event hash and absence of `sandbox.action.completed` in the kill trace. |

## Local fallback — 2:00 maximum

Use the same order and narration. Start Docker Compose, run `pnpm auth:seed` and `pnpm demo:seed`, and open `http://localhost:3000/sign-in`. Label the deterministic extraction fixtures and local storage on screen. Do not imply the fallback is a live sponsor call. Policy, sandbox, audit, cancellation, and proof remain real code paths.

## Capture and edit rules

- One full unattended run must remain continuous from the trigger at 0:20 through completion at 1:10. Do not cut away to hide a click, restart, or manual repair.
- Human setup and sign-in happen before the trigger. Receipt inspection happens after completion.
- Keep the final file at or below 3:00, including the kill inset.
- Use a human voice. The agent does not generate video or voiceover.
- Show real run IDs and outcomes. Fictional records must stay labeled fictional.
- Do not show secrets, `.env`, provider dashboards with credentials, or presigned URLs.
- Uploading the recording and entering its URL are founder actions; neither has happened.
