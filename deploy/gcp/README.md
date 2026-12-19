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
| Secrets | Secret Manager, one per env var | Guy enters values (`stedio-gcp secrets` reads `services/api/.env`, `stedio-gcp secret-set NAME` stores one); never in chat. Every `deploy-api` replaces all of the service's variables and secrets: a setting lives in `api_env`, `API_SECRETS` or `OPTIONAL_SECRETS` in `scripts/gcp/stedio-gcp`, never only in the console |
| Voice mentor | direct WebRTC, phone <-> OpenAI | `STEADY_LIVE_RTC_ENABLED=true` in `api_env` (PM-827): the API only mints the session; audio never passes through Cloud Run. Without it phones fall back to the relay through us-east1, which sounds choppy. Hebrew Israeli voices: optional secret `STEADY_LIVE_VOICES` |
| Meal photos | Cloudflare R2 `stedio-meals` (unchanged) | |

Bucket names are global and `<project>-exports` / `<project>-backups` can be derived from the committed project ID, so a
bucket of that name could sit in someone else's project. `stedio-gcp` never uses a bucket on "describe worked": `setup`,
`db`, `backup`, `copy-data`, `deploy-api` and `testset` first check that the bucket's project number is this project's
(`require_own_bucket`) and stop otherwise; a failed create in `setup` or `testset` is fatal.
| Vector index | Compute Engine VM `stedio-qdrant` (`us-east1-b`, e2-medium, Container-Optimized OS) + disk `stedio-qdrant-data` (20 GB) | Qdrant (PM-872, Guy 12 Dec 2026), see below |

One image (`services/api/Dockerfile`) serves api, worker, migrate and trainer; `deploy/start.sh` picks the role from
`STEADY_ROLE`.

## Vector index (Qdrant, PM-872)

Guy chose on 12 Dec 2026 "self-hosted VM in us-east1" (about $27-30 a month). `stedio-gcp qdrant` makes, once:

- the image: `qdrant/qdrant:v1.20.3` pinned by digest, copied by Cloud Build into our registry (`stedio/qdrant`);
- the VM `stedio-qdrant` with no public address and no internet route: it reaches the registry and Secret Manager
  through Private Google Access (turned on for the `us-east1` default subnet), its own service account `sa-qdrant`
  reads only the key secret and the registry and writes logs and metrics; Shielded VM, deletion protection, OS Login;
- the data disk `stedio-qdrant-data` (kept when the VM is deleted) with the snapshot schedule `stedio-qdrant-daily`
  (03:00 UTC, kept 7 days, stored in `us-east1`): the backups. The database is the source of every vector, so a lost
  disk is also rebuilt by the worker's `vector_sync` step, a few people per pass;
- the key `STEADY_QDRANT_API_KEY` (generated, never printed) and the address `stedio-qdrant` (internal, static);
- firewall `stedio-qdrant-api`: tcp:6333 only from the `us-east1` default subnet (Cloud Run's Direct VPC egress);
  `stedio-qdrant-iap-ssh`: SSH only through IAP (`gcloud compute ssh stedio-qdrant --zone us-east1-b --tunnel-through-iap`).

The boot script (`deploy/gcp/qdrant/startup.sh`, runs at every boot) mounts the disk, reads the key into memory and
starts the container with telemetry off. The next `deploy-api` adds `STEADY_QDRANT_URL` (the VM's private address)
and the key to the API, worker and jobs. Without them, or while the VM is down, recall searches the database as before
(`steady_api/vectors.py` stops asking the index for 60 s after a failure); nothing breaks.

What it holds: vectors, account ids, times and the embedding model, never text. Deleting in the database deletes there
(memory off, AI off, account deleted), and `vector_sync` removes anything the database no longer has.

Watching it: `stedio-gcp status` lists the VM; the worker's `vector_sync` step reports `{"error": "unavailable"}`
while it does not answer; container logs are in Cloud Logging (`gcplogs`, level WARN). Upgrading: change the tag and
digest in `stedio-gcp`, run `stedio-gcp qdrant` (copies the new image, refreshes the metadata), then
`gcloud compute instances reset stedio-qdrant --zone us-east1-b`; one minor version at a time.

## Budget

"Stedio production monthly": ₪825 a month (about $250), e-mails to billing admins at 50, 90 and 100%. Credits are
excluded from its spend, so the alerts show real usage while the credits pay for it. Created in the console on
9 Dec 2026; `stedio-gcp budget` creates the same one if it is missing.

## Order of setup (idle production, then the switch)

Guy, 9 Dec 2026: testers only, so no rehearsal and no night window. Build everything on Google Cloud first; when it
works, Guy stops the Fly API, the database is copied once, and Fly is shut down after the rollback period. The BAA is
skipped for now (Guy's call); the privacy text naming Google Cloud still goes out before the data moves.

1. `gcloud auth login guy@stedio.io` and `gcloud config set project project-dcda8c81-b0b2-4d2f-b88` on the Mac.
2. `stedio-gcp setup`, then `stedio-gcp db` (about 10 minutes).
3. `stedio-gcp secrets --from-fly`: copies every API secret from the running Fly API into Secret Manager without
   printing it (Fly's JWT secret and sealing key are the ones that unlock the copied data). The APNs key becomes
   secret `STEADY_APNS_KEY_P8`, mounted at `/secrets/apns/key.p8`.
4. `stedio-gcp deploy-api --trial`: API service, migrations and the trainer job on an empty database, no worker.
   Check `<run.app URL>/health`.
5. `stedio-gcp deploy-web`: check the website on its `run.app` address (it still calls `api.stedio.io`, i.e. Fly).
6. Before the switch, deploy the API to Fly from the same commit (`stedio-fly deploy-api`), so both run the same
   migrations head; the copy replaces the trial schema (`pg_dump --clean`).

## Cutover

Before the window:
- The privacy version that names Google Cloud (US) instead of Fly.io Frankfurt is live, and testers have accepted it
  (forced re-accept). No health data moves before that.
- The WhatsApp webhook points at `https://api.stedio.io/...`, not `stedio-api.fly.dev`.
- Testers are told about a short night window.

Entrance (before the window, no traffic moves): `stedio-gcp edge` builds one global HTTPS load balancer (about $18 a
month) in front of the API and the website, with a Google-managed certificate for `stedio.io`, `www`, `app` and `api`.
Add the four DNS-only `_acme-challenge_<id>` CNAME records that `stedio-gcp edge-status` prints to Cloudflare (they
do not clash with Fly's `_acme-challenge` records) and wait for the certificate to be ACTIVE. Cloud Run domain
mapping was not used: it is in preview, and its certificate cannot be issued while Cloudflare proxies the host.

Switch (Guy, 9 Dec 2026: one window for everything, testers get errors meanwhile): the A records of the four hosts
point at the load balancer's address, proxied (SSL Full strict), and their AAAA records (Fly's IPv6) are deleted.
Rollback: Fly's addresses back (A `66.51.122.47` / AAAA `2a09:8280:1::209:cb42:2` for the site hosts, A `37.16.25.77` /
AAAA `2a09:8280:1::209:cb3c:1` for `api`).

Phase 5, API, database and worker (about 15 minutes; testers only, so any hour Guy picks):
1. No open voice call (`stedio-fly status`); never restart the API during one.
2. Fly: worker off, then API machines stopped. From here there are no syncs and no glucose alerts, lows included, so
   keep the window short.
3. `stedio-gcp copy-data`: Fly's row counts, a dump straight into the backups bucket, a backup and an empty schema
   here, the import, and the same row counts here; it stops if any table differs.
4. `stedio-gcp deploy-api` (without `--trial`): the worker starts, takes the advisory lock and catches up on missed
   readings. Check its first pass in the logs. Then the research tool: a read-only login like
   `deploy/fly/research/role.sql`, its secrets, `stedio-gcp deploy-research` (`STEADY_RESEARCH_DATABASE_URL` uses
   `...@<private IP>:5432/steady?sslmode=require`).
5. Cloudflare: `api.stedio.io` to Cloud Run (proxied records switch in seconds).
6. Smoke test: sign-in, Overview, a mentor turn, a voice session, a push, CareLink/Dexcom/Libre syncs, a WhatsApp
   message, an export download.

## Rollback

Research tool: `stedio-gcp research-setup` (its settings from Fly, a new read-only login) then `stedio-gcp deploy-research`; add `<run.app URL>/oauth2callback` to its Google client's redirect URIs.

Fly stays intact for 14 days (worker off, data frozen at cutover). In the first hours: stop `stedio-worker`
(`gcloud run worker-pools update stedio-worker --instances 0`), dump Cloud SQL, restore into Fly, point Cloudflare
back, start the Fly worker. After the first day only roll forward. After 14 quiet days, with Guy's OK: final Fly dump
into the backups bucket, destroy the Fly apps and volumes, and drop Fly from the policy at the next privacy version.

## Afterwards

- OAuth origins and the research redirect URI, `STEADY_CORS_ORIGINS` without `*.fly.dev`.
- Cloud SQL to HA at public launch (`gcloud sql instances patch stedio-db --availability-type REGIONAL`).
- `docs/progress.md`, `docs/integration-status.md`, project memory.

## One-off test set for the outside ML reviewer (PM-823)

`printf '%s\n' email1 email2 'email3 minor-ok' | scripts/gcp/stedio-gcp testset ~/stedio-testset.zip`

The database is private-IP only and the research login cannot read health tables, so the export
(`steady_ml.testset_export`, de-identified, one READ ONLY transaction) runs as a short-lived Cloud Run job
`stedio-testset` with the app's own login. Who is in it goes through stdin into the secret `STEADY_TESTSET_PEOPLE`,
never on a command line (job arguments land in job history and audit logs). The zip goes to the private bucket
`<project>-testset-<16 random hex>` (objects deleted after a day), is downloaded, and then the object, the job's access
to the bucket, the secret and the job are deleted. The bucket itself is created once and kept, so its name is never
freed for another project to take; later runs find it in the project's own bucket list, never by a derived name. The job log holds counts per userN only. Accounts under 18 need `minor-ok` (the confirmed parent's decision,
PM-824). Needs Guy's OK each time: it reads other people's health data.

## Alerts

Guy, 13 Dec 2026 (PM-913): errors go to e-mail, crashes and outages go to his phone by SMS (with an e-mail copy).
Everything is in `scripts/gcp/stedio-alerts.py`, run through `stedio-gcp alerts` (upsert by display name, safe to run
again). The phone number is stored only in the GCP notification channel "Stedio crashes (SMS)", never in git.

| By SMS + e-mail ("Stedio DOWN: ...") | By e-mail ("Stedio errors/warning: ...") |
|---|---|
| Uptime checks fail from 2+ of 4 locations for 2 min: api.stedio.io/health (checks the DB too), stedio.io/en, app.stedio.io/app, WhatsApp webhook (403 without Meta's token = up) | Over 10 5xx in 5 min on stedio-api or stedio-web |
| Worker wrote no "worker cost" line for 30 min (it writes one every 10) | Over 5 ERROR/CRITICAL/traceback lines in 10 min (log metric `stedio_error_lines`) |
| Cloud SQL `database/up` below 1 for 2 min | 3+ meal photo analyses failed in 30 min |
| 3+ Cloud Run container crashes in 10 min | Any container crash; any failed Cloud Run job; DB disk > 85%; DB CPU > 90% for 15 min |

```
stedio-gcp alerts --phone +972XXXXXXXXX --email guy@stedio.io   # first run; later runs need no flags
stedio-gcp alerts-verify CODE      # the code Google texts to the phone; SMS stays silent until verified
stedio-gcp alerts-test 300         # one test incident to both channels, then the test policy is deleted
stedio-gcp alerts-calibrate        # read-only: last 24 h counts behind the log thresholds
stedio-gcp alerts-status
```

Thresholds are constants at the top of `stedio-alerts.py`. Alert texts carry service names, hosts and counts only: the
log metrics count lines and extract no labels, so no log content, account or health value reaches a notification.

### Production error fix (PM-918)

Error policies on the API (5xx, error lines, meal photo failures) also notify the webhook channel "Stedio auto-fix
(Claude)". The relay `stedio-alert-relay` (`deploy/gcp/alert-relay`, scale to zero) checks its token and starts the
`Prod error fix` GitHub Action in fisha/diabetic-api with only the policy name, incident id and start time (at most one
run per policy per 30 min). The Action signs in keylessly (Workload Identity Federation, pool `github`, that repository
only) as `sa-error-reader`, which can read only the log view `stedio-run-errors` (our services' stdout/stderr, no
request logs), scrubs the lines (`scripts/prod_errors.py`), and Claude opens a DRAFT PR with a failing test and a fix,
or writes why there is none. Nothing is merged or deployed by it; at most three `auto-fix/*` PRs are open at once.

```
stedio-gcp autofix-token   # fine-grained GitHub PAT: fisha/diabetic-api only, Contents read and write
stedio-gcp autofix         # relay, its token, webhook channel, log view, service account, identity pool
```
The Action also needs the repository secret `CLAUDE_CODE_OAUTH_TOKEN` (`claude setup-token` on the Mac, then
`gh secret set CLAUDE_CODE_OAUTH_TOKEN -R fisha/diabetic-api`). Manual run: Actions > Prod error fix > Run workflow.

### Outage SMS through Twilio

Google's own SMS channel never delivered its verification code ("A user error occurred while sending the SMS message" in notification_channel_events). Guy chose (14 Dec) Google Cloud app pushes instead: install the Google Cloud app, sign in as guy@stedio.io, pick the project; `alerts` then keeps the app channel (type cloud_console_mobile, hidden from the list API, attached once to the 7 "Stedio DOWN" policies by id) on every run, since apply keeps channels it does not manage, and drops the unverified Google SMS channel. Twilio stays as an option: to Guy's Israeli number (13 Dec 2026), so outage SMS can
go through Twilio instead: `stedio-gcp sms-twilio` stores the Account SID, Auth Token, Twilio sender number and the
phone (typed without echo, Secret Manager only), deploys the relay with them and creates the webhook channel
"Stedio crashes (Twilio SMS)" (relay `/sms`). From then on `alerts` sends the "Stedio DOWN" policies there instead of
the Google SMS channel. The text holds only the policy name ("Stedio DOWN: API", "Resolved: ...").
