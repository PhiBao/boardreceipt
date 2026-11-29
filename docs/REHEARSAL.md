# Demo rehearsal

- Mode: DEMO_MODE (labeled deterministic extraction fixtures)
- Association: cedar-trace-hoa
- Main run: 3e8359cd-73ab-4dca-b51d-e36147837130
- Kill run: demo-kill-a832f681-7f23-4e2c-bdd9-5fa5076c4c09
- Duration: 1263ms
- Unsafe releases: 0

| Invoice | Outcome | Sandbox action |
| --- | --- | --- |
| invoice-480e52cb-1438-4a84-bdf0-565fd30268ee | release | approve_for_payment |
| invoice-49d68d70-2068-44d6-8706-e09e4690ece3 | hold | draft_request |
| invoice-d752a260-a882-42a7-80a3-7ba20a21e848 | hold | duplicate_block |

Kill switch: state=cancelled, completed_actions=0, cancelled_actions=1.

All people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional. Policy, sandbox actions, audit, cancellation, and proof are real code paths.
