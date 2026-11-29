# Video scripts

Status: scripts and shot lists only. No video, screen recording, synthetic voice, or voiceover has been generated.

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

## Primary unattended run — 2:40 maximum

| Time | Human narration | Shot / action |
| --- | --- | --- |
| 0:00–0:12 | “BoardReceipt stops a bad HOA invoice before the board pays it.” | Open the live sign-in page. Show the wordmark, descriptor, and displayed demo credentials. |
| 0:12–0:25 | “Cedar Trace HOA has three invoices and a stack of contract, bid, minute, budget, and statute records.” | Sign in. Open Today’s paper. Show the run list and the three fictional fixture names in the rehearsal notes. |
| 0:25–0:38 | “Start the incoming paper. The agent reads the source documents and produces structured facts with exact anchors.” | Click “Run the incoming paper.” Show live state, steps, cost, and stop control. |
| 0:38–0:58 | “The valid invoice matches the signed landscaping scope, accepted bid, annual budget, and recorded board approval.” | Open Invoice A / the release receipt. Point to the exact quotes and rule versions. |
| 0:58–1:18 | “The second invoice adds emergency tree removal. The signed contract requires prior board approval, and the minutes contain no such motion.” | Open the evidence reader. Trace invoice line → contract clause → minutes → rule. |
| 1:18–1:36 | “The result is HOLD. No payment action is offered. The only permitted action is a missing-document request in the sandbox outbox.” | Show the hold stamp, missing artifact, and sandbox result. |
| 1:36–1:54 | “The third invoice repeats the first vendor and invoice number. The duplicate is blocked, not paid twice.” | Show the duplicate receipt and `duplicate_block` sandbox action. |
| 1:54–2:14 | “Every action is idempotent and written to an append-only hash chain. The receipt verifier recomputes the artifacts and fails closed on tampering.” | Open proof/audit verification and the receipt verification link. |
| 2:14–2:28 | “Live extraction uses Token Factory. Treg, Keenable, and Solari provide sourced external evidence with real call and session receipts.” | Show sponsor receipt IDs without showing keys or presigned URLs. |
| 2:28–2:40 | “Fictional fixtures; real policy, sandbox, audit, and kill switch. BoardReceipt is not legal advice.” | End on the live workspace and proof index. |

## Local fallback — 2:00 maximum

Use the same shots and narration order. Start Docker Compose, run `pnpm demo:seed`, and open `http://localhost:3000`. Label the extraction fixtures and local storage on screen. Do not imply the fallback is a live sponsor call. The policy, sandbox, audit, cancellation, and proof paths remain real.

## Kill-switch inset — 0:25, after the main run

| Time | Human narration | Shot / action |
| --- | --- | --- |
| 0:00–0:05 | “A separate run is waiting on a delayed sandbox action.” | Open `BR-KILL-001`; show state `act` and the pending action. |
| 0:05–0:12 | “The treasurer presses STOP.” | Trigger the kill path / show the controller cancellation event. |
| 0:12–0:20 | “The abort signal reaches the gateway before the action completes.” | Show `cancelled`, `completed_actions=0`, and `cancelled_actions=1`. |
| 0:20–0:25 | “No later step runs, and the cancellation is audited.” | Show the `run.cancelled` audit event and hash. |

The inset must begin only after `BR-DEMO-001` completes. Do not use a prerecorded action as a substitute for the real kill path.
