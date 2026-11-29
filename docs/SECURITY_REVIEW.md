# Security review

Reviewed for T27 on 2026-11-28. This is a focused source and abuse-test review, not a claim of exhaustive penetration testing or production configuration validation.

## Trust boundaries

- Browser → Next.js server actions: Better Auth session, server-side role check, association ownership check.
- Document/model → domain records: document text is untrusted; model output is schema-validated and every anchor quote must occur in the source.
- Domain → sandbox ledger/outbox: decision/run/invoice ownership is validated before any mutation; release-only payment approval; idempotency keys.
- Server → Treg/Solari/Token Factory: credentials stay in server environment; fixed Treg endpoints; official Florida-domain Solari allowlist; no captcha solving or form submission.
- Database → audit proof: append-only trigger and canonical hash chain.

## Findings fixed in T27

1. **Cross-association sandbox action.** `executeSandboxAction` previously checked only that the run existed. It now joins the run, decision, and invoice and rejects mismatched run, decision, invoice, or association IDs before reading or changing ledger state.
2. **Outcome/action mismatch.** A `hold` receipt can no longer map to `approve_for_payment`; only `release` can approve in the sandbox.
3. **Unsafe source links.** Intake and the evidence-document contract now reject non-HTTP(S) source URLs, and the source-excerpt component independently renders only HTTP(S) links.
4. **Explicit association assertion.** Workspace reads use a shared association-access assertion in addition to association-scoped SQL.

Regression tests are in `tests/security/access-control.test.ts` and `tests/security/file-safety.test.ts`.

## Abuse tests

- `tests/security/prompt-injection.test.ts`: injected document instructions remain unsupported line text and produce a hold; injected contract prose does not become an approval clause.
- `tests/security/ssrf.test.ts`: arbitrary Treg endpoints, malformed domains, lookalike hosts, credential-bearing URLs, and non-HTTPS Solari URLs are rejected.
- `tests/security/secret-scan.test.ts`: `.env` is ignored/untracked and tracked text files are scanned for provider key, JWT, private-key, and cloud-key patterns.
- `tests/security/file-safety.test.ts`: executable/empty/oversized/mismatched files, HTML-only email scripts, and unsafe source URLs fail closed.
- Cost and step caps are tested before a handler runs; duplicate and cancellation controls remain covered by T11/T18.

CI runs the secret scan on pushes and pull requests through `.github/workflows/secret-scan.yml`.

## Accepted risks and needs validation

- The public demo credentials are intentional and grant only a fictional association's sandbox workflow. They must never be used for production data.
- Exact source quotes prevent unsupported citations, but they do not prove the model interpreted every amount or clause correctly. Live extraction still requires deterministic matching, policy checks, and human review for ambiguous cases.
- Company enrichment and public pages are identity evidence, not contractor-license verification. `licenseStatus` remains `unknown` unless a future authoritative license record is implemented.
- The runtime PostgreSQL role's ability to alter triggers or disable RLS is a deployment concern. Production must use a restricted role and verify the append-only trigger under that role.
- Login throttling, proxy limits, and platform WAF behavior are not proven by repository tests and need deployment validation.
- Source text is rendered as escaped React text. Downloaded board packets are Markdown drafts and can contain untrusted Markdown syntax; viewers must not render them as HTML.
- Solari presigned replay URLs and all provider credentials are deliberately excluded from committed artifacts.
- The first Vercel CLI deployment detected the local `.env` file. That deployment was removed, `.vercelignore` was added, and shared auth/storage/cron secrets were rotated. The owner should rotate Token Factory, Treg, and Solari API keys as a precaution; this remains a needs-me item.
- The production storage gateway uses an R2 binding and a bearer token, validates object keys, and accepts only authenticated PUT/GET/HEAD requests. Direct R2 S3 credentials are not deployed.

## Verification

- `pnpm test -- security`
- `pnpm audit --prod`
- `pnpm lint`
- `pnpm build`

Dependency audit: `pnpm audit --prod` reported **No known vulnerabilities found** on 2026-11-28.
