# Decision bf7d0964-a6ca-4e91-86fd-100cf994abf1

**Outcome:** RELEASE
**Invoice:** invoice-d6ce20c9-ded6-43c9-b160-8e11eef10d2b
**Run:** 8a375ce3-b025-4210-b872-ec062930b9d4
**Created:** 2026-11-29T17:50:24.581Z

All required checks passed.

## Rule versions
- 2026-720.3055
- 2026-720.303

## Missing artifacts
- None

## Evidence
1. **SUPPORTS** — Contract clause: Competitive bids are exempt for this agreement under the documented emergency-service exception.
   - Source: 88cb5899-2868-41bc-9bba-e544572a9de8 · line · text
   - Quote: “Competitive bids are exempt for this agreement under the documented emergency-service exception.”
2. **SUPPORTS** — Contract clause: Emergency tree removal requires prior board approval.
   - Source: 88cb5899-2868-41bc-9bba-e544572a9de8 · line · text
   - Quote: “Emergency tree removal requires prior board approval.”
3. **SUPPORTS** — Contract clause: (both fi ctional) E ff ective: January 1, 2026 Monthly landscaping is included in the signed scope.
   - Source: 88cb5899-2868-41bc-9bba-e544572a9de8 · line · text
   - Quote: “(both fi ctional) E ff ective: January 1, 2026 Monthly landscaping is included in the signed scope.”
4. **SUPPORTS** — Contract clause: Annual value: $2,400.00
   - Source: 88cb5899-2868-41bc-9bba-e544572a9de8 · line · text
   - Quote: “Annual value: $2,400.00”
5. **SUPPORTS** — Accepted bid: 2026 Landscaping
   - Source: 0ae54506-63b1-480f-9ae4-a8ba14462105 · line · text
   - Quote: “Project: 2026 Landscaping Vendor:”
6. **APPROVES** — The board approved invoice INV-1042 for monthly landscaping in the amount of $200.00.
   - Source: d3dac028-bf92-430d-bf0b-4c479b02e1ee · line · text
   - Quote: “Meeting date: November 1, 2026”
7. **SUPPORTS** — Evidence
   - Source: 88cb5899-2868-41bc-9bba-e544572a9de8 · line · text
   - Quote: “(both fi ctional) E ff ective: January 1, 2026 Monthly landscaping is included in the signed scope.”
8. **REQUIRES** — Evidence
   - Source: 88cb5899-2868-41bc-9bba-e544572a9de8 · line · text
   - Quote: “Competitive bids are exempt for this agreement under the documented emergency-service exception.”
9. **APPROVES** — Evidence
   - Source: d3dac028-bf92-430d-bf0b-4c479b02e1ee · line · text
   - Quote: “Meeting date: November 1, 2026”

**Permitted next action:** approve_for_payment

## Proof provenance

Fictional PDF/CSV documents traversed the real inbox → scan → classify → extract → match → verify → decide → act pipeline in labeled demo mode. No live model or sponsor call was made. Deterministic policy, PostgreSQL, sandbox actions, audit, replay receipts, trace export, and database-observed cancellation are real.

## Machine-readable receipt

```json
{
  "id": "bf7d0964-a6ca-4e91-86fd-100cf994abf1",
  "runId": "8a375ce3-b025-4210-b872-ec062930b9d4",
  "invoiceId": "invoice-d6ce20c9-ded6-43c9-b160-8e11eef10d2b",
  "outcome": "release",
  "reason": "All required checks passed.",
  "evidenceLinks": [
    {
      "id": "contract:clause-1125904f-780a-4c85-b8ee-ab5e05c29fda",
      "note": "Contract clause: Competitive bids are exempt for this agreement under the documented emergency-service exception.",
      "source": {
        "kind": "line",
        "quote": "Competitive bids are exempt for this agreement under the documented emergency-service exception.",
        "locator": "text",
        "documentId": "88cb5899-2868-41bc-9bba-e544572a9de8"
      },
      "relation": "supports"
    },
    {
      "id": "contract:clause-7a619a98-0f7c-4255-a24e-609e159e04a3",
      "note": "Contract clause: Emergency tree removal requires prior board approval.",
      "source": {
        "kind": "line",
        "quote": "Emergency tree removal requires prior board approval.",
        "locator": "text",
        "documentId": "88cb5899-2868-41bc-9bba-e544572a9de8"
      },
      "relation": "supports"
    },
    {
      "id": "contract:clause-84d6b72a-1c7e-48c0-a48b-b795df0a9a5d",
      "note": "Contract clause: (both fi ctional) E ff ective: January 1, 2026 Monthly landscaping is included in the signed scope.",
      "source": {
        "kind": "line",
        "quote": "(both fi ctional) E ff ective: January 1, 2026 Monthly landscaping is included in the signed scope.",
        "locator": "text",
        "documentId": "88cb5899-2868-41bc-9bba-e544572a9de8"
      },
      "relation": "supports"
    },
    {
      "id": "contract:clause-a8fad584-6c4d-4ef4-acb8-a8f69c9669ad",
      "note": "Contract clause: Annual value: $2,400.00",
      "source": {
        "kind": "line",
        "quote": "Annual value: $2,400.00",
        "locator": "text",
        "documentId": "88cb5899-2868-41bc-9bba-e544572a9de8"
      },
      "relation": "supports"
    },
    {
      "id": "bid:bid-b0bf01ec-a92e-442a-9cc1-ec6c4b6fb115",
      "note": "Accepted bid: 2026 Landscaping",
      "source": {
        "kind": "line",
        "quote": "Project: 2026 Landscaping Vendor:",
        "locator": "text",
        "documentId": "0ae54506-63b1-480f-9ae4-a8ba14462105"
      },
      "relation": "supports"
    },
    {
      "id": "approval:approval-6b4f015b-ce9e-49fd-aba4-cdfed531ad54",
      "note": "The board approved invoice INV-1042 for monthly landscaping in the amount of $200.00.",
      "source": {
        "kind": "line",
        "quote": "Meeting date: November 1, 2026",
        "locator": "text",
        "documentId": "d3dac028-bf92-430d-bf0b-4c479b02e1ee"
      },
      "relation": "approves"
    },
    {
      "id": "florida.720.3055.written_contract:88cb5899-2868-41bc-9bba-e544572a9de8:text",
      "ruleId": "florida.720.3055.written_contract",
      "source": {
        "kind": "line",
        "quote": "(both fi ctional) E ff ective: January 1, 2026 Monthly landscaping is included in the signed scope.",
        "locator": "text",
        "documentId": "88cb5899-2868-41bc-9bba-e544572a9de8"
      },
      "relation": "supports",
      "ruleVersion": "2026-720.3055"
    },
    {
      "id": "florida.720.3055.competitive_bids:88cb5899-2868-41bc-9bba-e544572a9de8:text",
      "ruleId": "florida.720.3055.competitive_bids",
      "source": {
        "kind": "line",
        "quote": "Competitive bids are exempt for this agreement under the documented emergency-service exception.",
        "locator": "text",
        "documentId": "88cb5899-2868-41bc-9bba-e544572a9de8"
      },
      "relation": "requires",
      "ruleVersion": "2026-720.3055"
    },
    {
      "id": "florida.720.303.meeting_vote_record:d3dac028-bf92-430d-bf0b-4c479b02e1ee:text",
      "ruleId": "florida.720.303.meeting_vote_record",
      "source": {
        "kind": "line",
        "quote": "Meeting date: November 1, 2026",
        "locator": "text",
        "documentId": "d3dac028-bf92-430d-bf0b-4c479b02e1ee"
      },
      "relation": "approves",
      "ruleVersion": "2026-720.303"
    }
  ],
  "ruleVersions": [
    "2026-720.3055",
    "2026-720.303"
  ],
  "missingArtifacts": [],
  "permittedNextAction": "approve_for_payment",
  "createdAt": "2026-11-29T17:50:24.581Z"
}
```
