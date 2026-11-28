# Core

Core modules own deterministic product behavior: evidence, matching, policy, decisions, runs, and audit. Provider and UI code must not leak into these boundaries.

`contracts.ts` is the single source of truth for domain types and validation. Provider response DTOs belong in connector modules and must be mapped into these contracts at the boundary.
