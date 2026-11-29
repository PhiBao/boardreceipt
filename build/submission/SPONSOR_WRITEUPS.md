# Sponsor write-ups

## Treg — real HTTP receipts

**Job:** enrich a public company domain and retrieve public-web evidence for vendor identity research.

**Code:**

- `src/connectors/treg/client.ts:63` — fixed endpoint allowlist, auth/meta/cap/idempotency headers, bounded retry, receipt parsing.
- `src/connectors/treg/vendor.ts:1` — company normalization, public search, fail-closed not-found handling.
- `src/core/vendors/verify.ts:87` — association-scoped verification, source/receipt persistence, incomplete outage state.
- `scripts/spike-treg.ts:1` — real enrichment, same-key replay, web search, and cap-refusal spike.

**Receipts:**

- CompanyEnrich call `b5679b1e682a44cabcabe9f8d0642624`, 0 micro-USD on the committed run.
- Same-key replay confirmed, 0 additional micro-USD.
- Web search call `0420e175c8f04e3d9c2a95b46cb2d2e9`, served by `crawl4ai.web.search`, 150 micro-USD.
- Cost-cap test returned `402 route_max_cost` with nothing charged.

**Evidence:** `docs/spikes/treg.json`, `docs/spikes/treg.md`, `proof/sponsor-receipts.md`.

**Boundary:** enrichment is identity evidence, not legal license verification. Treg CLI status did not authenticate with the supplied API key; raw HTTP did.

## Keenable — official-source snapshot

**Job:** discover and live-fetch the official Florida statute page used by the rule pack and law monitor.

**Code:**

- `src/connectors/keenable/client.ts:23` — live fetch, content hash, request metadata.
- `worker/src/law-monitor.ts:27` — scheduled hash comparison, rule invalidation, review tasks.
- `scripts/spike-keenable.ts:1` — real official-source spike.

**Receipt:**

- Official URL: https://flsenate.gov/Laws/Statutes/2026/0720.3055
- Content SHA-256: `1762176b82a426f51c69093831999848a70b6947c51738037e741740d4da1660`
- Search request `01a2217d-9116-75fd-8a48-d6cffe5ad534`
- Fetch request `01a2217d-9267-7211-9990-6be4bfe35142`

**Evidence:** `docs/spikes/keenable-snapshot.json`, `docs/spikes/keenable.md`, `fixtures/demo/statutes/720.3055.md`.

## Solari — released browser session and replay

**Job:** open an allowlisted official Florida public-records/licensing page without solving a captcha or submitting a form.

**Code:**

- `src/connectors/solari/client.ts:11` — official-domain allowlist.
- `src/connectors/solari/client.ts:68` — stealth/US proxy, strict subresource route, bounded reload, release confirmation, replay resolution.
- `src/connectors/solari/public-record.ts:1` — DBPR public-record entry point; no query submission.
- `scripts/spike-solari.ts:1` — real browser spike and evidence report.

**Receipt:**

- Session `Ajscn0Cdj4IyC5Ih0OCEHg3xVStUBz6ANLCuwa0vL6GRa2VslVCP_yp8lWRHoQ2f-ifRmhSukAk7WarncEwY85K08_n0b8yNDmUvxgKFakOZaCiDAPBNFZ70Z8cgvjzG-xVGrnkVBsuUhgtCyxXCcvVC4wgZvw-z-9KOkNC14hq4zyFSYnDMJbbmN1bmDEylvDGPWgB5Rckc.O4u6DrneBWBs_iTtY1XvCg`
- Released: true
- Replay resolved: true, 900-second URL, identity encoding
- Content SHA-256: `e669616303d01f95df7f37fb948fa0517888314811b30220cc03613f44178139`

**Evidence:** `docs/spikes/solari.json`, `docs/spikes/solari.md`, `proof/sponsor-receipts.md`.

**Boundary:** the successful check proves safe access to the official DBPR entry page, not a vendor-specific license result. Presigned replay URLs are not committed.

## Token Factory — verified live extraction

**Job:** structured invoice/contract extraction only.

**Code:**

- `src/ai/client.ts:1` — server-side Token Factory client.
- `src/ai/extract.ts:27` — strict schema, exact quote validation, model/usage receipt.
- `scripts/spike-tokenfactory.ts:1` — real invoice and contract calls.

**Receipts:**

- Invoice request `chatcmpl-7c3e3cec-2d74-4446-a5c6-fc59b351a980`, 1,297 tokens.
- Contract request `chatcmpl-cfb8af11-dcdf-4414-891f-e0fe02b7c396`, 1,053 tokens.
- Returned model: `openai/gpt-oss-120b`.

**Evidence:** `docs/spikes/tokenfactory.json`, `proof/sponsor-receipts.md`.
