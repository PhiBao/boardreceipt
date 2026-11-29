# Demo rehearsal

- Mode: DEMO_MODE (labeled deterministic extraction fixtures)
- Association: cedar-trace-hoa
- Main run: ad3ee17c-f52c-4afc-a3ad-3ab3efc54b38
- Kill run: demo-kill-8313b048-c008-4307-9229-963154abf5da
- Duration: 6989ms
- Unsafe releases: 0

| Invoice | Outcome | Sandbox action |
| --- | --- | --- |
| invoice-67cfc4fe-bd1c-4210-a0d2-4081ceb33aad | release | approve_for_payment |
| invoice-17d9cf4f-c6fe-45c1-8e7d-fab99677c291 | hold | draft_request |
| invoice-a8f69468-cf7f-4a99-a8e1-18c5549f281b | hold | duplicate_block |

Kill switch: state=cancelled, completed_actions=0, cancelled_actions=1.

All people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional. Policy, sandbox actions, audit, cancellation, and proof are real code paths.
