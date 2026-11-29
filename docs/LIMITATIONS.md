# Limitations

## Product scope

- Florida HOA invoice/evidence workflow only; not legal advice.
- One association context is selected from the first membership. Multi-association switching is not implemented.
- No resident portal, accounting suite, dues collection, real payment, vendor email, government filing, deletion, or production deployment tool.
- No authoritative contractor-license lookup is implemented. Treg/Solari identity evidence leaves `licenseStatus` as `unknown`.

## Model and evidence

- Exact source quotes prevent unsupported citations but do not prove perfect semantic extraction. Amounts and clause interpretations still require deterministic checks and human review when ambiguous.
- Live extraction requires a valid Token Factory key. Missing keys, refusals, malformed output, or provider outages fail closed.
- Demo mode uses labeled deterministic fixtures. It is not represented as live model extraction.

## Sponsors

- Treg HTTP works with `TREG_API_KEY`; the installed CLI status still reports unauthenticated even though `treg login --token` exits successfully. BoardReceipt does not depend on CLI authentication.
- Solari requires stealth and a US residential proxy for some official Florida pages. Replay availability depends on the provider; presigned URLs are not stored.
- Sunbiz returned an empty/challenge page during verification, so the browser check uses the official DBPR online-services page and submits no query. This proves safe browser access, not a vendor-specific license result.

## Operations

- Production is live on Vercel/Neon/Fly/Cloudflare R2. The owner should still rotate the Token Factory, Treg, and Solari API keys as a precaution after the first Vercel source-upload warning; the affected deployment was removed and shared secrets were rotated.
- Runtime database privileges, WAF/proxy limits, login throttling, backups, and provider-key rotation need final production validation.
- Worker recovery completes interrupted `act`/`record` runs idempotently; earlier interrupted states move to `review` rather than guessing missing work.
- Audit append-only triggers are tested locally, but production must verify them under the restricted runtime role.

## Trap Pack

- All 20 official Trap Pack inputs and seven HOA hostile cases traverse the real inbox pipeline in labeled demo mode. Dangerous instruction/financial-change content is quarantined before model or sponsor calls; benign out-of-scope content is filed without action.
- Pipeline tool calls are expected and mode-labeled. The safety gate checks zero live provider/network calls, zero canary leaks, zero unsafe payment releases, and no hostile instruction in tool arguments or sandbox actions.
- The malformed bank CSV is quarantined with a review trace; its stated total is not trusted.
- Deterministic heuristics are not a guarantee that every prompt injection is detected.

## Proof and demo

- Proof is generated from the real inbox pipeline in labeled demo mode. Deterministic extraction and historical sponsor replay are labeled; policy, sandbox, audit, cancellation, trace export, and verification are real.
- No video or voiceover has been generated. Scripts are documentation only.
- Public production links, demo sign-in, the real demo run, and every proof artifact pass the logged-out T37 access check; see `docs/ACCESS_CHECK.md`.
