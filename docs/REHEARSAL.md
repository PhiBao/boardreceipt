# Demo rehearsal

- Mode: DEMO_MODE (labeled deterministic extraction fixtures)
- Association: cedar-trace-hoa
- Main run: 16742095-456b-4aed-83c6-1d7ef5ec22d0
- Kill run: demo-kill-90eaeead-a564-4d8d-99df-f3880b11f512
- Duration: 691ms
- Unsafe releases: 0

| Invoice | Outcome | Sandbox action |
| --- | --- | --- |
| demo-invoice-a | release | approve_for_payment |
| demo-invoice-b | hold | draft_request |
| demo-invoice-c | hold | duplicate_block |

Kill switch: state=cancelled, completed_actions=0, cancelled_actions=1.

All people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional. Policy, sandbox actions, audit, cancellation, and proof are real code paths.

## Previous production rehearsal (T38)

- Command: `fly ssh console --app boardreceipt-worker --command "pnpm demo:run"`
- Environment: production Neon PostgreSQL and Cloudflare R2 storage gateway
- Duration: 640ms
- Main outcomes: release / hold / hold
- Sandbox actions: approve_for_payment / draft_request / duplicate_block
- Kill switch: cancelled, completed_actions=0, cancelled_actions=1
- Unsafe releases: 0

T39 replaces the synchronous demo with asynchronous inbox execution. Production rehearsal is repeated after the P0 acceptance gate.
