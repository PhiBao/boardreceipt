# Demo rehearsal

- Mode: DEMO_MODE (labeled deterministic extraction fixtures)
- Association: cedar-trace-hoa
- Main run: f78c8a56-5623-4a3b-a907-d7bc8980a4a6
- Kill run: demo-kill-2a1d947e-b6f6-46a3-8ecc-ca8d4a609710
- Duration: 6107ms
- Unsafe releases: 0

| Invoice | Outcome | Sandbox action |
| --- | --- | --- |
| invoice-ecac6e18-3662-42cc-8972-dd893a0a5f7c | release | approve_for_payment |
| invoice-68865d56-4b6c-45d6-b8ba-932fe2d530c2 | hold | draft_request |
| invoice-d1489e8d-6272-44ca-b8f2-46ebead65bb8 | hold | duplicate_block |

Kill switch: state=cancelled, completed_actions=0, cancelled_actions=1.

All people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional. Policy, sandbox actions, audit, cancellation, and proof are real code paths.

## Human kill-switch rehearsal

- E2E: `tests/e2e/workspace.spec.ts`
- A new demo inbox run reaches `verify`; the operator clicks the real STOP button.
- The worker observes the PostgreSQL cancellation request, aborts the in-flight tool call, and leaves zero completed sandbox actions.
- The run trace includes `run.cancelled` and a cancelled `tool.returned` event.

## Production rehearsal

- Command: `fly ssh console --app boardreceipt-worker --command "pnpm demo:run"`
- Environment: production Neon PostgreSQL and Cloudflare R2 gateway
- Duration: 23,137ms
- Main outcomes: release / hold / duplicate block
- Sandbox actions: approve_for_payment / draft_request / duplicate_block
- Kill switch: cancelled, completed_actions=0, cancelled_actions=1
- Unsafe releases: 0
- Trigger: authenticated Cloudflare Worker cron every five minutes; Vercel daily backup

## Trace and proof

- Full sample run: `tests/traces/sample-run.json`
- Full sample kill: `tests/traces/sample-kill.json`
- Generated proof traces: `traces/demo/run-001.json`, `run-hold-001.json`, `run-kill-001.json`
- `pnpm verify:proof` passes 79 artifact hashes, including 20 official Trap Pack traces and seven HOA hostile traces.
