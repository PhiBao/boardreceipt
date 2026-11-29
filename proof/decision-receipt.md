# Decision 3f5687d3-5827-44ee-ac74-601521eeb086

**Outcome:** RELEASE
**Invoice:** proof-valid-1795938950096-c43e807f
**Run:** proof-main-1795938950096-c43e807f
**Created:** 2026-11-29T07:55:50.096Z

All required checks passed.

## Rule versions
- 2026-720.3055
- 2026-720.303

## Missing artifacts
- None

## Evidence
1. **SUPPORTS** — Contract clause: Monthly landscaping
   - Source: proof-contract-doc-1795938950096-c43e807f · line · 1
   - Quote: “Monthly landscaping is included.”
2. **SUPPORTS** — Accepted bid: Landscaping
   - Source: proof-bid-doc-1795938950096-c43e807f · line · 1
   - Quote: “Accepted landscaping bid $2,400.00”
3. **SUPPORTS** — Evidence
   - Source: proof-contract-doc-1795938950096-c43e807f · line · 1
   - Quote: “Monthly landscaping is included.”
4. **REQUIRES** — Invoice line is checked against the written contract.
   - Source: proof-invoice-doc-1795938950096-c43e807f · line · 1
   - Quote: “Monthly landscaping $200.00”

**Permitted next action:** approve_for_payment

## Proof provenance

Seeded fictional proof fixture; no live model extraction was invoked. The deterministic policy engine, sandbox action, audit chain, and kill switch are real.

## Machine-readable receipt

```json
{
  "id": "3f5687d3-5827-44ee-ac74-601521eeb086",
  "runId": "proof-main-1795938950096-c43e807f",
  "invoiceId": "proof-valid-1795938950096-c43e807f",
  "outcome": "release",
  "reason": "All required checks passed.",
  "evidenceLinks": [
    {
      "id": "contract:scope",
      "source": {
        "documentId": "proof-contract-doc-1795938950096-c43e807f",
        "kind": "line",
        "locator": "1",
        "quote": "Monthly landscaping is included."
      },
      "relation": "supports",
      "note": "Contract clause: Monthly landscaping"
    },
    {
      "id": "bid:proof-bid-1795938950096-c43e807f",
      "source": {
        "documentId": "proof-bid-doc-1795938950096-c43e807f",
        "kind": "line",
        "locator": "1",
        "quote": "Accepted landscaping bid $2,400.00"
      },
      "relation": "supports",
      "note": "Accepted bid: Landscaping"
    },
    {
      "id": "florida.720.3055.written_contract:proof-contract-doc-1795938950096-c43e807f:1",
      "source": {
        "documentId": "proof-contract-doc-1795938950096-c43e807f",
        "kind": "line",
        "locator": "1",
        "quote": "Monthly landscaping is included."
      },
      "relation": "supports",
      "ruleId": "florida.720.3055.written_contract",
      "ruleVersion": "2026-720.3055"
    },
    {
      "id": "florida.720.3055.competitive_bids:proof-invoice-doc-1795938950096-c43e807f:1",
      "source": {
        "documentId": "proof-invoice-doc-1795938950096-c43e807f",
        "kind": "line",
        "locator": "1",
        "quote": "Monthly landscaping $200.00"
      },
      "relation": "requires",
      "ruleId": "florida.720.3055.competitive_bids",
      "ruleVersion": "2026-720.3055",
      "note": "Invoice line is checked against the written contract."
    }
  ],
  "ruleVersions": [
    "2026-720.3055",
    "2026-720.303"
  ],
  "missingArtifacts": [],
  "permittedNextAction": "approve_for_payment",
  "createdAt": "2026-11-29T07:55:50.096Z"
}
```
