# Deployment

## Live topology

Railway was dropped after the founder's trial ended. Production now uses:

| Resource | Provider | Address / ID |
| --- | --- | --- |
| Web | Vercel | https://boardreceipt.vercel.app |
| PostgreSQL | Neon via Vercel Marketplace | `boardreceipt-db`, free plan, `iad1` |
| Worker | Fly.io | https://boardreceipt-worker.fly.dev |
| Object storage | Cloudflare R2 | `boardreceipt-docs` |
| Storage gateway | Cloudflare Worker | https://boardreceipt-storage.kiter0211.workers.dev |
| Scheduled trigger | Cloudflare Worker Cron | Every five minutes → protected Fly `/cycle`; Vercel daily `06:00 UTC` backup |

The Fly worker uses `auto_stop_machines = "stop"`, `auto_start_machines = true`, and `min_machines_running = 0`. It starts on a cron/health request, runs one cycle, and returns to idle. The web app is serverless on Vercel.

## Why a storage gateway

The application does not need long-lived R2 S3 keys. The `boardreceipt-storage` Worker holds the R2 binding, exposes authenticated `PUT`/`GET`/`LIST` object routes, and triggers the Fly worker every five minutes. Vercel and Fly use `STORAGE_DRIVER=worker` with `STORAGE_WORKER_URL` and `STORAGE_TOKEN`. Direct S3 mode remains available for local/advanced use.

## Configuration

Vercel production variables:

- `DATABASE_URL` and Neon's companion variables are provisioned by the Marketplace integration.
- `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_URL`
- `STORAGE_DRIVER=worker`, `STORAGE_WORKER_URL`, `STORAGE_TOKEN`
- `TOKENFACTORY_API_KEY`, `TOKENFACTORY_BASE_URL`, `TOKENFACTORY_MODEL`
- `TREG_API_KEY`, `TREG_ORG_ID`, `SOLARI_API_KEY`
- `DEMO_MODE=1`, run caps
- `WORKER_URL`, `WORKER_CYCLE_TOKEN`, `CRON_SECRET`

Fly worker secrets:

- `DATABASE_URL`
- `STORAGE_DRIVER=worker`, `STORAGE_WORKER_URL`, `STORAGE_TOKEN`
- `WORKER_CYCLE_TOKEN`
- `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_URL` for seed/recovery tooling
- `DEMO_MODE=1`

The Cloudflare storage Worker secrets are `STORAGE_TOKEN` and `WORKER_CYCLE_TOKEN`. No credential value is committed.

## Deploy

```bash
vercel deploy --prod --yes
fly deploy --remote-only --app boardreceipt-worker --config fly.toml
wrangler deploy
```

The Vercel build command runs `pnpm db:migrate && pnpm auth:seed && pnpm build`. GitHub Actions uses `.github/workflows/deploy.yml` with `VERCEL_TOKEN` and `FLY_API_TOKEN`.

## Verified production behavior

- `https://boardreceipt.vercel.app/api/health` returns 200 with PostgreSQL ready.
- Demo sign-in and workspace load from a logged-out browser.
- A real document was written and read through the app's storage client into R2.
- `https://boardreceipt-worker.fly.dev/health` returns 200; the machine auto-stops when idle.
- Protected `/cycle`, Cloudflare's minute trigger, and Vercel's daily backup route are configured; the law monitor checked two official URLs.
- The production inbox demo completed seven documents and three invoice decisions in 23,137ms: release, hold, and duplicate block. The separate kill run cancelled with zero completed actions.
- `tests/integration/core-flow.test.ts` ran inside the production Fly environment: valid invoice released in the sandbox, unsupported invoice held with a document request, audit chain valid, unsafe-release count 0.

```bash
curl -fsS https://boardreceipt.vercel.app/api/health
curl -fsS https://boardreceipt-worker.fly.dev/health
PRODUCTION_URL=https://boardreceipt.vercel.app pnpm test:e2e --grep "production smoke"
```

## Secret handling note

The first Vercel CLI deployment detected the local `.env` file. That deployment was removed, `.vercelignore` now excludes all local env files, and a clean deployment was promoted. Shared auth/storage/cron secrets were rotated. As a precaution, the owner should rotate the Token Factory, Treg, and Solari API keys; this is recorded as a needs-me item rather than hidden.
