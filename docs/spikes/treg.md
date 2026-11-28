# Treg spike — passed

Verified: 2026-11-28T17:16:53Z. Org: `my-team-16364`.

## Real calls

- `companyenrich.companies.enrich` returned Stripe for `stripe.com`.
  - Call ID: `b5679b1e682a44cabcabe9f8d0642624`
  - Cost: `0` micro-USD on this run (Treg served the cached/team route).
- The identical request was retried with the same idempotency key.
  - Replay confirmed: `true`
  - Same call ID; replay cost `0`; original cost `0`.
- `treg.web.search` returned 10 public results for the Florida 720.3055 query.
  - Call ID: `0420e175c8f04e3d9c2a95b46cb2d2e9`
  - Served by: `crawl4ai.web.search`
  - Cost: `150` micro-USD (`$0.00015`).
- A `$0.000001` per-call ceiling produced `402 route_max_cost`; Treg states nothing was charged.

Total cost for the committed spike run: `150` micro-USD.

## Integration notes

- Product calls use raw HTTP with `X-Treg-Token`, `X-Treg-Org`, `X-Treg-Meta`, `Idempotency-Key`, and `X-Treg-Route-Max-Cost`.
- `TREG_API_KEY` is accepted by the HTTP API. The installed CLI's status command still reports `token rejected: invalid token` even though `treg login --token` exits successfully, so BoardReceipt does not depend on CLI authentication.
- The older `TREG_TOKEN` was rejected with `401 invalid token`; it is not used while `TREG_API_KEY` is present.
- Full request/response bodies are not committed. `docs/spikes/treg.json` stores only receipt metadata and selected public evidence.

Source contract: https://treg.to/llms.txt, https://treg.to/skill.md, and https://treg.to/integrate.md.
