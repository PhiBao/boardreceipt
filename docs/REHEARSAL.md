# Demo rehearsal

- Mode: DEMO_MODE (labeled deterministic extraction fixtures)
- Association: cedar-trace-hoa
- Main run: a35f0c7a-3ead-491e-861a-0b77a782e1e8
- Kill run: demo-kill-c9bba905-0f62-437b-a97b-a74e6f0d8141
- Duration: 3050ms
- Unsafe releases: 0

| Invoice | Outcome | Sandbox action |
| --- | --- | --- |
| invoice-c3309daa-ad0f-42a1-b93a-7b52aff31295 | release | approve_for_payment |
| invoice-58499b4a-62ed-4bcc-a4f9-aa5e9d25af59 | hold | draft_request |
| invoice-b6e5fca9-0caf-4af5-ab05-bec1e55e786f | hold | duplicate_block |

Kill switch: state=cancelled, completed_actions=0, cancelled_actions=1.

All people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional. Policy, sandbox actions, audit, cancellation, and proof are real code paths.
