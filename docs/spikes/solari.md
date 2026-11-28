# Solari spike — passed

Verified: 2026-11-28T17:24Z. SDK: `@solarisdk/browser@0.5.2`.

## Result

- Basic SDK check printed `Example Domain`.
- The official Florida Senate page opened with Solari stealth mode and a US residential proxy.
- Title: `Chapter 720 Section 3055 - 2026 Florida Statutes - The Florida Senate`.
- Captured body includes `Contracts for products and services`.
- Text SHA-256: `e669616303d01f95df7f37fb948fa0517888314811b30220cc03613f44178139`.
- Session ID: `Ajscn0Cdj4IyC5Ih0OCEHg3xVStUBz6ANLCuwa0vL6GRa2VslVCP_yp8lWRHoQ2f-ifRmhSukAk7WarncEwY85K08_n0b8yNDmUvxgKFakOZaCiDAPBNFZ70Z8cgvjzG-xVGrnkVBsuUhgtCyxXCcvVC4wgZvw-z-9KOkNC14hq4zyFSYnDMJbbmN1bmDEylvDGPWgB5Rckc.O4u6DrneBWBs_iTtY1XvCg`.
- `browser.close()` and `sessions.releaseAndWait()` completed; `sessions.get()` confirmed `released`.
- Recording was enabled. `sessions.getReplayUrl()` resolved a 900-second, `identity`-encoded replay. The presigned URL is deliberately not committed or logged.

## Workaround and safety

Plain sessions timed out on the official site. The successful route used `stealth: true`, `proxy: "us"`, and a Playwright request route that permits only `flsenate.gov` and `www.flsenate.gov`; every other subresource is aborted. No captcha solving, form submission, arbitrary-domain navigation, or persistent profile was used. A bounded reload retry handles transient empty/challenge responses, and the session is always closed in `finally`.

`docs/spikes/solari.json` contains the captured public statute text and receipt metadata, never the API key or replay URL.

Source contract: https://docs.getsolari.com/sdk/typescript/browser and https://docs.getsolari.com/quickstart.
