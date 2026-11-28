# Provenance

## Authorship and assistance

BoardReceipt code was written during the Agentware build window. An AI coding agent implemented the repository under founder direction. This is disclosed AI assistance, not a claim of human-only authorship. The founder approved product/architecture decisions and the Gate 3 package; the agent did not submit or publish it.

## External sources

| Source | Use | Stored evidence |
| --- | --- | --- |
| Florida Senate §720.303 and §720.3055, 2026 | Deterministic rule pack and official snapshots | `fixtures/demo/statutes/`, `docs/spikes/keenable-snapshot.json` |
| Keenable docs and live API | Official-source search/fetch | `docs/spikes/keenable.md` |
| Treg `llms.txt`, `skill.md`, `integrate.md` | HTTP contract, auth, receipts, caps, idempotency | `docs/spikes/treg.md`, `docs/spikes/treg.json` |
| Solari TypeScript browser docs | Safe launch, capture, release, replay | `docs/spikes/solari.md`, `docs/spikes/solari.json` |
| Token Factory Nebius live API | Structured invoice/contract extraction | `docs/spikes/tokenfactory.json` |
| Agentware 2026 Trap Pack, Hackathon Raptors | Reliability and abuse evaluation | `fixtures/trap-pack/`, `tests/trap-pack/` |

The Trap Pack is licensed **CC BY 4.0**. Its original README and attribution are preserved. `EXPECTED.md` and `manifest.json` were not read until after the first blind run; before/after traces remain committed.

## Fixture policy

- Cedar Trace HOA and all demo people, vendors, domains, invoices, contracts, bids, minutes, and budgets are fictional.
- `DEMO_MODE` may use deterministic extraction fixtures, clearly labeled.
- Public connector fixtures such as `stripe.com` are used only to prove Treg/Solari/Token Factory behavior; they are not Cedar Trace vendors and no real vendor is contacted.
- Policy, sandbox actions, audit, cancellation, proof generation, and proof verification are real code paths.
- Sponsor call/session IDs in proof come from real API calls. No receipt is fabricated.

## Model and data handling

Live extraction uses `openai/gpt-oss-120b` through Token Factory Nebius. Returned model, request ID, token usage, schema, and exact source anchors are validated. The model has no tools or action authority. No provider credential, presigned replay URL, or private record is committed.

## Reproducibility

Commands and expected results are documented in `README.md`, `docs/CORE_TEST_REPORT.md`, `tests/trap-pack/README.md`, and the proof scripts. Generated proof includes a manifest of SHA-256 artifact hashes. Git history anchors the manifest; the independent verifier fails closed when a manifested artifact changes.
