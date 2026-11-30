# Known issues and owner actions

Status labels: **BLOCKER** prevents a valid submission; **NEEDS-ME** requires owner action or production validation; **LIMIT** is an honest product boundary.

## Submission blockers

| ID | Status | Issue | Impact | Owner and closure evidence |
| --- | --- | --- | --- | --- |
| SUB-01 | BLOCKER | No registered contact email or team-member details are available in the approved package. | Required live-form fields and registration confirmation cannot be answered. | Founder provides full name, registered email, Discord handle for each of 1–4 members and confirms individual registration. |
| SUB-02 | DONE | The MIT repository is public at `https://github.com/PhiBao/boardreceipt`. | Judges can clone it. | Verify logged-out clone and docs access before submission. |
| SUB-03 | NEEDS-ME | A narrated 1:35 demo video is rendered at `build/submission/boardreceipt-demo.mp4`; no public URL exists. | Required public video URL is missing until upload. | Founder uploads the MP4 without an account requirement and supplies the URL. |
| SUB-04 | BLOCKER | No founder approval to submit exists. | The agent must stop at Gate 3. | Founder reviews every answer, closes all blockers, re-reads the live form, and explicitly authorizes submission. |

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
