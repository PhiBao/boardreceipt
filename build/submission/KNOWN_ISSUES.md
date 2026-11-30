# Known issues and owner actions

Status labels: **BLOCKER** prevents a valid submission; **NEEDS-ME** requires owner action or production validation; **LIMIT** is an honest product boundary.

## Submission blockers

| ID | Status | Issue | Impact | Owner and closure evidence |
| --- | --- | --- | --- | --- |
| SUB-01 | DONE | Registered contact and team details were supplied by the founder in the live form. | Submission field answered. | Values and confirmation IDs held outside the repo. |
| SUB-02 | DONE | The MIT repository is public at `https://github.com/PhiBao/boardreceipt`. | Judges can clone it. | Verify logged-out clone and docs access before submission. |
| SUB-03 | DONE | The narrated 1:35 demo video was uploaded and its public URL supplied in the live form. | Submission field answered. | Local master remains at `build/submission/boardreceipt-demo.mp4`; public URL held outside the repo. |
| SUB-04 | DONE | Founder reviewed and submitted both the main and Near Miss forms. | Gate 3 is closed. | No submission ID is stored in the repo. |

## Security and operations

| ID | Status | Issue | Impact | Owner and closure evidence |
| --- | --- | --- | --- | --- |
| SEC-01 | NEEDS-ME | Final owner-controlled rotation of Token Factory, Treg, and Solari keys remains a precaution after the first Vercel source-upload warning. | The affected deployment was removed and shared secrets were already rotated; this is defense in depth, not evidence of a committed key. | Founder rotates provider keys and updates Vercel/Fly/Worker secrets without committing values. |
| OPS-01 | NEEDS-ME | Production database role hardening, restricted-role audit-trigger verification, WAF/proxy limits, login throttling, and backups need final production validation. | Local tests prove behavior, but a production-restricted role has not been exercised for every control. | Owner validates the restricted runtime role, append-only triggers, rate limits, and restore procedure. |
| OPS-02 | NEEDS-ME | Solari replay URLs are presigned and ephemeral; some official pages require stealth and a US residential proxy. | Replay availability and browser latency can vary. | Keep replay URLs out of git; treat browser outage as incomplete evidence and retain the committed session receipt. |

## Product and model limits

| ID | Status | Issue | Impact | Owner and closure evidence |
| --- | --- | --- | --- | --- |
| PROD-01 | LIMIT | No authoritative contractor-license lookup is implemented. | `licenseStatus` stays `unknown`; Treg/Solari identity evidence is not license verification. | Add an authoritative, source-versioned license provider before claiming verification. |
| PROD-02 | LIMIT | Florida-only, single-association workflow; not legal advice. | Other jurisdictions and association switching are unsupported. | Expand rule packs and association selection only with validated sources and tests. |
| PROD-03 | LIMIT | No real payment, vendor email, government filing, deletion, or production deployment tool exists. | The agent acts only in the sandbox ledger/outbox. | Keep irreversible capabilities absent or behind separately approved, scoped integrations. |
| AI-01 | LIMIT | Demo extraction is deterministic and labeled; live extraction can still be semantically wrong despite exact quotes. | Ambiguity must hold or review; model confidence cannot release. | Retain deterministic checks and human review; expand extraction evaluation before wider use. |
| SEC-02 | LIMIT | Trap Pack defenses are deterministic heuristics, not a guarantee against every prompt injection. | The malformed bank CSV recovered only two readable records and remains in review. | Keep before/after traces, fuzz additional encodings/MIME structures, and fail closed on uncertainty. |
| SP-01 | LIMIT | Treg CLI status reports unauthenticated although raw HTTP works; Solari plain browsing timed out on bot-gated pages. | Product uses the working HTTP path and the documented stealth/proxy browser path only. | Do not claim CLI auth or vendor-specific license success; monitor provider contract changes. |

## Verification status

The T38 gate requires `pnpm verify:proof`, `pnpm test`, `pnpm test:e2e`, and a clean `git status --short` after the T38 commit. Exact results and any remaining failures are recorded in `CHECKLIST.md`. No proof artifact may be changed without regenerating and re-verifying its manifest.
