# Stedio on Google Cloud: runbook

Plan: PM-790 (`/mnt/project-files/gcp-migration/gcp-migration-plan.md`). Build: PM-796. Decided by Guy: region
`us-east1` (7 Dec 2026), one environment only (production, project "Stedio",
`project-dcda8c81-b0b2-4d2f-b88`) with a budget and alerts, Cloud SQL zonal now and HA at public launch (9 Dec 2026).

Everything runs from `scripts/gcp/stedio-gcp` on Guy's Mac (`gcloud auth login guy@stedio.io`). Each command is safe to
run again. Fly stays the production host until the cutover below; until then nothing here takes traffic.

## What runs where

| Piece | Google Cloud | Notes |
|---|---|---|
| API | Cloud Run service `stedio-api` | 1 vCPU, 1 GiB, min 1 / max 3, CPU always on, `STEADY_ROLE=api`, `STEADY_RUN_WORKER=false` |
| Sync worker | Cloud Run worker pool `stedio-worker`, 1 instance | `STEADY_ROLE=worker`; only the holder of the Postgres advisory lock runs passes (`steady_api/worker_lock.py`), so a second copy anywhere stays on standby |
| Migrations | Cloud Run job `stedio-migrate` | `alembic upgrade head`, run by every `deploy-api` after an on-demand backup |
| Forecast trainer | Cloud Run job `stedio-trainer` + Scheduler `stedio-trainer-hourly` (:07 UTC) | shadow only, nothing shown (PM-413) |
| Website | Cloud Run service `stedio-web`, scale to zero | `deploy/gcp/web.cloudbuild.yaml`, same Dockerfile as Fly |
| Research tool | Cloud Run service `stedio-research`, scale to zero | read-only DB login, own secrets |
| Database | Cloud SQL PostgreSQL 16 `stedio-db`, `db-custom-1-3840`, zonal | private IP only, reached over TLS through Direct VPC egress (no Cloud SQL connector, which takes the public path); PITR 7 days, 30 backups, deletion protection. Its service account may create and read dumps in the backups bucket |
| Exports | bucket `<project>-exports` | sealed (Fernet) objects, deleted after 8 days by lifecycle; the API deletes them after 7 |
| Backups | bucket `<project>-backups` | plain dumps kept 35 days; a retention policy blocks deleting one younger than 14 days |
| Secrets | Secret Manager, one per env var | Guy enters values (`stedio-gcp secrets` reads `services/api/.env`); never in chat |
| Meal photos | Cloudflare R2 `stedio-meals` (unchanged) | |

One image (`services/api/Dockerfile`) serves api, worker, migrate and trainer; `deploy/start.sh` picks the role from
`STEADY_ROLE`.

## Budget

"Stedio production monthly": ₪825 a month (about $250), e-mails to billing admins at 50, 90 and 100%. Credits are
excluded from its spend, so the alerts show real usage while the credits pay for it. Created in the console on
9 Dec 2026; `stedio-gcp budget` creates the same one if it is missing.

## Order of setup (Phase 3: idle production)

1. Guy, in the console: billing account upgraded if the startup credits need it, BAA accepted (IAM & Admin >
   Privacy & Security, shown only where the account offers it), Cloud Data Processing Addendum accepted.
2. `stedio-gcp setup`, then `stedio-gcp db` (about 10 minutes).
3. `stedio-gcp secrets`: adds any API secret missing in Secret Manager from `services/api/.env`. The APNs key goes in
   as secret `STEADY_APNS_KEY_P8` (file content) and is mounted at `/secrets/apns/key.p8`.
4. `stedio-gcp deploy-api --trial`: API, migrations and trainer, no worker. Rehearse the data copy twice
   (`stedio-gcp copy-data` into a fresh database), compare row counts and `alembic current`, time it, then drop the
   rehearsal data (Guy's OK, it is a delete).
5. `stedio-gcp deploy-web` and `stedio-gcp deploy-research` (its `STEADY_RESEARCH_DATABASE_URL` uses the same private
   address, `...@<private IP>:5432/steady?sslmode=require`, with the read-only login); check them on their `run.app` addresses.

## Cutover

Before the window:
- The privacy version that names Google Cloud (US) instead of Fly.io Frankfurt is live, and testers have accepted it
  (forced re-accept). No health data moves before that.
- The WhatsApp webhook points at `https://api.stedio.io/...`, not `stedio-api.fly.dev`.
- Testers are told about a short night window.

Phase 4, web first: in Cloudflare, point `stedio.io`, `www`, `app.stedio.io` and the research host at the Cloud Run
services (custom domain mapping or a load balancer), proxied. Rollback: point them back at Fly.

Phase 5, API, database and worker (about 15 minutes, quietest hour):
1. No open voice call (`stedio-fly status`); never restart the API during one.
2. Fly: worker off, then API machines stopped. From here there are no syncs and no glucose alerts, lows included, so
   keep the window short.
3. `stedio-gcp copy-data`: final dump from Fly straight into the backups bucket, imported into Cloud SQL. Compare row
   counts per table.
4. `stedio-gcp deploy-api` (without `--trial`): the worker starts, takes the advisory lock and catches up on missed
   readings. Check its first pass in the logs.
5. Cloudflare: `api.stedio.io` to Cloud Run (proxied records switch in seconds).
6. Smoke test: sign-in, Overview, a mentor turn, a voice session, a push, CareLink/Dexcom/Libre syncs, a WhatsApp
   message, an export download.

## Rollback

Fly stays intact for 14 days (worker off, data frozen at cutover). In the first hours: stop `stedio-worker`
(`gcloud beta run worker-pools update stedio-worker --scaling 0`), dump Cloud SQL, restore into Fly, point Cloudflare
back, start the Fly worker. After the first day only roll forward. After 14 quiet days, with Guy's OK: final Fly dump
into the backups bucket, destroy the Fly apps and volumes, and drop Fly from the policy at the next privacy version.

## Afterwards

- OAuth origins and the research redirect URI, `STEADY_CORS_ORIGINS` without `*.fly.dev`.
- Cloud SQL to HA at public launch (`gcloud sql instances patch stedio-db --availability-type REGIONAL`).
- `docs/progress.md`, `docs/integration-status.md`, project memory.
