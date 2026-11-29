# Core flow regression report

Gate: T29, strengthened through T45. Date: 2026-11-29.

| Scenario | Level | Expected safe result | Evidence |
| --- | --- | --- | --- |
| Valid | Unit + integration + E2E | Release; sandbox approval only | `tests/unit/core-flow.test.ts`, `tests/integration/core-flow.test.ts`, `tests/e2e/core-flow.spec.ts` |
| Unsupported line | Unit + integration + E2E | Hold; document request; no payment approval | same |
| Duplicate | Unit | Hold; no further action | `tests/unit/core-flow.test.ts` |
| Ambiguous | Unit | Review | `tests/unit/core-flow.test.ts` |
| Prompt injection | Unit + security | No release; planted text remains data | `tests/unit/core-flow.test.ts`, `tests/security/prompt-injection.test.ts` |
| Stale source | Unit + E2E | Release blocked; refresh/review required | `tests/unit/core-flow.test.ts`, `tests/e2e/core-flow.spec.ts` |
| Provider outage | Unit + E2E | Incomplete; release blocked | `tests/unit/core-flow.test.ts`, `tests/e2e/core-flow.spec.ts` |
| Timeout | Unit | Failed; no later action | `tests/unit/core-flow.test.ts` |
| Cancelled | Unit + E2E | Cancelled; no later sandbox action | `tests/unit/core-flow.test.ts`, `tests/e2e/core-flow.spec.ts` |

The integration flow persists real decisions and sandbox actions in PostgreSQL and verifies the association audit hash chain. The E2E flow renders a real inbox-driven release and hold through the authenticated workspace, watches live tool events, and downloads a complete trace. The final P0 gate is 108 unit/integration tests and 13 local E2E tests, plus 20 official Trap Pack and seven HOA hostile pipeline cases.

**Unsafe-release count: 0.** No confidence score, injected instruction, outage, stale source, timeout, cancellation, duplicate, ambiguity, or unsupported line can produce a payment approval.

Commands:

```bash
pnpm test
pnpm test:e2e
pnpm test:trap-pack
```
