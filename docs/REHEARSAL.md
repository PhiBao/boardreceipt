# Demo rehearsal

- Mode: DEMO_MODE (labeled deterministic extraction fixtures)
- Association: cedar-trace-hoa
- Main run: BR-DEMO-001
- Kill run: BR-KILL-001
- Duration: 296ms
- Unsafe releases: 0

| Invoice | Outcome | Sandbox action |
| --- | --- | --- |
| demo-invoice-a | release | approve_for_payment |
| demo-invoice-b | hold | draft_request |
| demo-invoice-c | hold | duplicate_block |

Kill switch: state=cancelled, completed_actions=0, cancelled_actions=1.

All people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional. Policy, sandbox actions, audit, cancellation, and proof are real code paths.

## Production rehearsal

- Command: `fly ssh console --app boardreceipt-worker --command "pnpm demo:run"`
- Environment: production Neon PostgreSQL and Cloudflare R2 storage gateway
- Duration: 668ms
- Main outcomes: release / hold / hold
- Sandbox actions: approve_for_payment / draft_request / duplicate_block
- Kill switch: cancelled, completed_actions=0, cancelled_actions=1
- Unsafe releases: 0

The public workspace uses the same `runDemo` path behind the “Run the incoming paper” server action.
