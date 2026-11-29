# Logged-out access check

Date: 2026-11-29. Target: https://boardreceipt.vercel.app.

| Item | Result | Evidence |
| --- | --- | --- |
| Live home page | PASS | Public heading `BOARDRECEIPT` loaded without a session. |
| Sign-in and demo credentials | PASS | Public sign-in page displayed `treasurer@example.test`; demo sign-in succeeded. |
| Workspace demo | PASS | Logged-out visitor signed in, ran `BR-DEMO-001`, and observed `completed`. |
| Public proof index | PASS | https://boardreceipt.vercel.app/proof loaded without authentication. |
| Decision receipt | PASS | https://boardreceipt.vercel.app/proof/decision-receipt returned 200 and the release receipt. |
| Statute snapshot | PASS | `/proof/statute-snapshot` returned 200. |
| Sandbox state diff | PASS | `/proof/sandbox-state-diff` returned 200. |
| Audit verification | PASS | `/proof/audit-verification` returned 200. |
| Kill-switch proof | PASS | `/proof/kill-switch` returned 200. |
| Sponsor receipts | PASS | `/proof/sponsor-receipts` returned 200; no provider key or replay URL present. |
| Artifact manifest | PASS | `/proof/manifest` returned 200. |
| Public repository | NEEDS-ME | No remote/public URL has been created or pushed. Founder must publish the MIT repository. |
| Demo video | NEEDS-ME | No video or voiceover has been generated. Timed scripts exist in `docs/VIDEO_SCRIPTS.md`. |
| Repository docs links | NEEDS-ME | Links resolve in the local repository; public access depends on publishing the repository. |
| Local README/docs links | PASS | Automated local link check found zero missing relative links. |

## Automated check

```bash
PRODUCTION_URL=https://boardreceipt.vercel.app pnpm test:e2e --grep "logged out"
pnpm verify:proof
```

The logged-out E2E test also scans every proof response for provider-key/JWT patterns. No secrets were found.
