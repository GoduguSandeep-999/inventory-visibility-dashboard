# Technical Handover Guide and Runbook

| | |
|---|---|
| **Document** | Technical Handover Guide & README (Deliverable 7 of 9) |
| **Author / Date** | [Intern Name] / [Date] |
| **Hand over to** | [Maintainer Name] |
| **Version** | v1.5, 18 Dec 2026 (app 1.5.0) |

The repository's [`README.md`](../../README.md) is the **ready-to-commit README**: project overview, folder
structure, prerequisites, local setup, demo logins, tests, environment variables, scripts and common
problems. **This runbook adds what a maintainer needs beyond local development:** production deployment,
the scheduled jobs, the ERP/WMS data sync, alert notifications, stock imports, backorders, the activity log,
monitoring, troubleshooting and rollback. The step-by-step production guide (PostgreSQL, Docker Compose, HTTPS,
backups) is [`docs/DEPLOYMENT.md`](../DEPLOYMENT.md); this runbook points to it rather than repeating it.

---

## 1. System at a glance

| Part | Technology | Runs as | Port |
|---|---|---|---|
| Web app (client) | React + Vite → static files in `client/dist/` | Served by the API itself when `NODE_ENV=production` (v1.5); any static web server also works | 80 / 443 (via the proxy) |
| API (server) | Node.js 20+ + Express → `server/dist/index.js` | Long-running Node process (the `app` container with Docker) | 4000 (`API_PORT`) |
| Database | **PostgreSQL 16** in production (v1.5); SQLite file in development, both via Prisma | `db` container with a `db-data` volume (Docker), or any PostgreSQL 16 server | 5432 (internal only) |
| HTTPS proxy (v1.5) | Caddy 2: automatic Let's Encrypt certificates, HSTS | `proxy` container (or nginx, §4.2) | 80 → 443 |
| Backups (v1.5) | `pg_dump` every night at about 02:00 (UTC), kept 14 days (`BACKUP_KEEP_DAYS`) | `backup` container, `backups` volume | — |
| Scheduled jobs | Alert sync + backorder fulfilment, **inside the API process** | At start-up, then every 5 minutes | — |
| ERP/WMS data sync (v1.5, **off by default**) | Loads stock movements from the source system, **inside the API process** | When `SYNC_SOURCE` is `simulated` or `http`: at start-up, then every `SYNC_INTERVAL_MINUTES` (15) | Outbound HTTPS to `ERP_URL` |
| Alert notifications (optional) | Email (SMTP via `nodemailer`) and/or a Slack / Teams-style chat webhook, sent after the alert sync; otherwise kept in the in-app outbox | Outbound from the API | SMTP / HTTPS |
| AI (optional) | Claude via the Anthropic API | Outbound HTTPS from the API | — |

Sign-in uses an **httpOnly, SameSite=Strict cookie** `ivd_token` (8 h, `Path=/api`, marked `Secure`
when `NODE_ENV=production`), so the web app and the API must be served from the **same origin** (the nginx
set-up in §4 does this). API clients and scripts can still send `Authorization: Bearer <token>`.
The database has **11 tables**: Location, Product, InventoryItem, StockMovement, Alert, User, AuditLog and
Notification (v1.4), and Backorder, SyncRun and SyncRejection (new in v1.5).

Architecture details: [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md) · API: [`docs/API.md`](../API.md) · AI: [`docs/AI_FEATURE.md`](../AI_FEATURE.md) · Deployment: [`docs/DEPLOYMENT.md`](../DEPLOYMENT.md).

## 2. Local setup (summary)

```powershell
npm.cmd install       # installs everything; creates server\.env from server\.env.example
npm.cmd run seed      # creates the database with demo data (about 1 minute)
npm.cmd run dev       # API http://localhost:4000, web app http://localhost:5173
npm.cmd test          # 368 automated tests (262 server, 106 client)
```
On macOS/Linux use `npm` instead of `npm.cmd`. Full instructions: README "Getting started".

## 3. Environment variables (production)

With Docker Compose, set these in the project-root `.env` (copied from `deploy/.env.production.example`; full list in
[DEPLOYMENT.md §4](../DEPLOYMENT.md#4-settings-reference)). Without Docker, set them in `server/.env` on the server
(or as real environment variables). **Never commit real values.**

| Name | Purpose | Example placeholder |
|---|---|---|
| `API_PORT` | Port the API listens on | `4000` |
| `NODE_ENV` | Runtime mode | `production` |
| `DATABASE_URL` | PostgreSQL connection (production, v1.5; Docker Compose builds it from `POSTGRES_*`), or a SQLite file relative to `server/prisma/` | `postgresql://<user>:<password>@<host>:5432/ivd?schema=public` |
| `JWT_SECRET` | Signs login tokens. **Long random value, ≥ 16 characters, unique per environment** | `<64-random-characters>` |
| `JWT_EXPIRES_IN` | Login lifetime | `8h` |
| `CORS_ORIGIN` | The web app's public URL | `https://inventory.example.com` |
| `AI_PROVIDER` | `mock` (offline) or `llm` (Claude) | `mock` |
| `ANTHROPIC_API_KEY` | Only when `AI_PROVIDER=llm` | `<from the Anthropic Console>` |
| `LLM_MODEL` | Claude model | `claude-opus-5-5` |
| `AI_REQUESTS_PER_MINUTE` | Per-user AI limit | `20` |
| `SMTP_URL` | Optional (v1.4). Mail server for alert emails. **Secret** (contains the password) | `smtps://<user>:<password>@smtp.example.com:465` |
| `ALERT_EMAIL_FROM` | Optional (v1.4). Sender of alert emails | `Inventory Alerts <alerts@example.com>` |
| `ALERT_EMAIL_TO` | Optional (v1.4). Comma-separated recipients | `planner@example.com,ops@example.com` |
| `ALERT_WEBHOOK_URL` | Optional (v1.4). Slack / Microsoft Teams incoming webhook (receives JSON `{ "text": … }`). **Secret** | `<incoming-webhook URL>` |
| `NOTIFY_MIN_SEVERITY` | Optional (v1.4). Lowest alert severity that triggers a notification: `High`, `Medium` or `Low` | `High` |
| `SYNC_SOURCE` | v1.5. ERP/WMS data sync: `off` (default), `simulated` (demo feed) or `http` | `off` |
| `SYNC_INTERVAL_MINUTES` | v1.5. How often the sync runs (1–1440) | `15` |
| `SYNC_STALE_AFTER_MINUTES` | v1.5. After this long without a successful sync, every page shows the stale-data banner | `30` |
| `ERP_URL` | v1.5. Required when `SYNC_SOURCE=http`; called as `ERP_URL?since=<cursor>` | `https://erp.example.com/api/stock-movements` |
| `ERP_API_KEY` | v1.5. Optional bearer token for the ERP. **Secret** | `<from the ERP team>` |

The server validates all variables at start-up and **refuses to start** with a clear message if one is invalid.

## 4. Deployment steps

> **Tested on 18 Dec 2026 (v1.5.0):** `npm run build` succeeds; `node server/dist/index.js` with
> `NODE_ENV=production` on **PostgreSQL 16.6** served the web app and the API from one port, and `/api/health`
> reported the database `ok`. All 262 server tests pass on PostgreSQL. The **Docker Compose stack**
> (§4.0) was then run with Docker Desktop on Windows 11: fresh install, HTTPS through Caddy, sign-in, a backup
> restore with identical row counts, and an upgrade that kept the data. The app has not yet been deployed to a
> shared server; the steps below are the procedure for doing so.

### 4.0 Recommended (v1.5): Docker Compose

Follow [`docs/DEPLOYMENT.md`](../DEPLOYMENT.md). In short:

| Step | Command / action | Guide |
|---|---|---|
| 1. Settings | `cp deploy/.env.production.example .env`; set `SITE_ADDRESS`, `POSTGRES_PASSWORD`, `JWT_SECRET`; `SEED_DEMO_DATA=false` for real use | [§3](../DEPLOYMENT.md#3-first-start), [§4](../DEPLOYMENT.md#4-settings-reference) |
| 2. Start | `docker compose up -d --build`, then `docker compose ps` (app and db `healthy` after ~30 s) | §3 |
| 3. Verify | `curl https://<SITE_ADDRESS>/api/health` → `"status": "ok"`; sign in; open each page | [§8](../DEPLOYMENT.md#8-monitoring) |
| 4. Backups | Nightly `pg_dump` into the `backups` volume, kept 14 days; copy them off the server; test a restore | [§6](../DEPLOYMENT.md#6-backups-and-restore) |
| 5. Upgrade | `git pull`, `docker compose up -d --build` (migrations run on start); roll back = previous version + the last dump from before the upgrade | [§7](../DEPLOYMENT.md#7-upgrading) |
| 6. Go-live checks | Secrets, demo data off, certificate, only ports 80 / 443 open, off-site backups, uptime monitor, ERP sync tested first | [§10](../DEPLOYMENT.md#10-security-checklist-for-go-live) |

The rest of §4 is the manual route without Docker (Node + a process manager + nginx).

### 4.1 First deployment (without Docker)

1. **Prepare the server:** install Node.js 20+ (LTS), git, and a web server (nginx recommended).
2. **Get the code** at the release tag:
   ```bash
   git clone <repo-url> inventory && cd inventory
   git checkout v1.0.0
   ```
3. **Install and build:**
   ```bash
   npm ci                 # exact versions from package-lock.json
   npm run build          # server → server/dist/, client → client/dist/
   ```
4. **Configure:** edit `server/.env` as in §3 (at minimum `NODE_ENV`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`).
5. **Create the database** (PostgreSQL: point `DATABASE_URL` at it and use the PostgreSQL scripts):
   ```bash
   cd server
   npm run db:pg:generate        # Prisma client for PostgreSQL (SQLite: npx prisma generate)
   npm run db:pg:deploy          # applies migrations; never deletes data (SQLite: npx prisma migrate deploy)
   npx tsx prisma/seed.ts        # ONLY for a demo environment: loads demo data
   ```
   For real data, use Admin → Import stock or the ERP/WMS data sync (§5.4) instead of the seed.
6. **Start the API** under a process manager so it restarts on failure or reboot:
   ```bash
   npm install -g pm2
   pm2 start dist/index.js --name inventory-api --cwd /path/to/inventory/server
   pm2 save && pm2 startup
   ```
   (On a Windows server, run it as a Windows service, e.g. with NSSM.)
7. **Put HTTPS in front.** Since v1.5 the API serves the built web app itself when `NODE_ENV=production`, so nginx
   can simply proxy everything to port 4000. Serving `client/dist` from nginx, as below, also works. Example nginx site:
   ```nginx
   server {
     listen 80;
     server_name inventory.example.com;
     root /path/to/inventory/client/dist;
     location /api/ { proxy_pass http://127.0.0.1:4000; proxy_set_header Host $host; }
     location / { try_files $uri /index.html; }   # single-page app routes
   }
   ```
   Add HTTPS (e.g. Let's Encrypt) before real users sign in. **With `NODE_ENV=production` the sign-in cookie is
   marked `Secure`, so the browser only sends it over HTTPS: without HTTPS, sign-in appears to work but every
   page then returns to the login screen.** Keep `/api` on the same host name as the web app (the cookie is
   `SameSite=Strict`).
8. **Verify:** `curl https://inventory.example.com/api/health` → `{"status":"ok",…}`; sign in; open each page.
9. **Tag and record** the release: version, commit, date, who deployed.

### 4.2 Updating to a new version

```bash
cp server/prisma/prod.db backups/prod-$(date +%F-%H%M).db   # 1. back up the database first
git fetch --tags && git checkout v1.1.0                      # 2. new release
npm ci && npm run build                                      # 3. rebuild
cd server && npx prisma migrate deploy && cd ..              # 4. apply new migrations
pm2 restart inventory-api                                    # 5. restart the API (web files are served immediately)
curl -s https://inventory.example.com/api/health             # 6. verify
```

### 4.3 Upgrading to 1.4.0

| Step | Command / action | Notes |
|---|---|---|
| 1. Stop the app and back up | stop `npm run dev` / `pm2 stop inventory-api`; copy the database file | Windows locks the database while the API runs |
| 2. Install | `npm install` (production: `npm ci && npm run build`) | Adds `exceljs` (Excel import/export) and `nodemailer` (email) |
| 3. Database | Demo / local: **`npm run seed`** (applies migration `20261216090000_audit_and_notifications` and reloads the demo data, about 1 minute). Real data: `npx prisma migrate deploy` | The migration adds the `AuditLog` and `Notification` tables; existing data is kept |
| 4. Optional settings | Add `SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO`, `ALERT_WEBHOOK_URL`, `NOTIFY_MIN_SEVERITY` to `server/.env` (§3, §5.1) | Without them notifications go to the in-app outbox |
| 5. Start and verify | `npm run dev` / `pm2 restart inventory-api`; `/api/health`; sign in; open Home, Transfers, Purchase orders, Import stock, Notifications, Activity log | `npm test` should report 316 passing |
| 6. Tell users | **Everyone signs in again once** | Old browser sessions held the token in the browser, not the new cookie |

### 4.4 Upgrading to 1.5.0

| Step | Command / action | Notes |
|---|---|---|
| 1. Stop the app and back up | as in 4.3 | — |
| 2. Install | `npm install` (production: `npm ci && npm run build`) | No new runtime packages to configure |
| 3. Database | Demo / local: **`npm run seed`** (applies migration `20261218090000_phase2_sync_backorders` and adds the demo backorders; all other demo figures are unchanged). Real data: `npx prisma migrate deploy` (PostgreSQL: `npm run db:pg:deploy -w server`) | Adds the `Backorder`, `SyncRun` and `SyncRejection` tables and an index on `StockMovement.reference`; existing data is kept |
| 4. Optional settings | `SYNC_SOURCE`, `SYNC_INTERVAL_MINUTES`, `SYNC_STALE_AFTER_MINUTES`, `ERP_URL`, `ERP_API_KEY` (§3, §5.4) | The sync stays **off** until `SYNC_SOURCE` is set |
| 5. Start and verify | `/api/health` shows `"version": "1.5.0"` and database `ok`; sign in; open Home (7 KPI cards), Backorders, a product page (forecast), Admin → Data sync | `npm test` should report 368 passing |
| 6. Moving to PostgreSQL / Docker | Optional: follow [DEPLOYMENT.md](../DEPLOYMENT.md) | SQLite still works for a single small server |

Known advisory: `npm audit` reports a **moderate** advisory in `uuid` (pulled in by `exceljs`). It concerns
a buffer argument this app never passes, so it is not reachable here; re-check when `exceljs` releases an
update and upgrade then.

## 5. Scheduled jobs: alert sync, backorders and the data sync

| Setting | Value | Where |
|---|---|---|
| What it does | Re-checks every item against the stock rules; creates, re-rates or auto-resolves alerts (24 h cooldown after a manual resolve) | `server/src/services/alertService.ts` (`syncAlerts`) |
| When | At API start-up, then every **5 minutes** | `server/src/index.ts` (`ALERT_SYNC_INTERVAL_MS`) |
| Changing the interval | Edit the constant and redeploy | — |
| Running it now | Restart the API (it runs at start-up) | `pm2 restart inventory-api` |
| Logs | `[alerts] N created, N resolved, N re-rated` on changes; `[alerts] Could not sync alerts…` on failure | API output (`pm2 logs inventory-api`) |
| Failure behaviour | All changes in one transaction: a failure leaves alerts unchanged; the next cycle retries | — |

**After each sync (v1.4):** if the sync created **new** alerts at or above `NOTIFY_MIN_SEVERITY`, one digest
message is sent (§5.1). A failed send is recorded as a `Failed` notification and logged; it never stops or
rolls back the alert sync. The seed never sends notifications.

**Backorders (v1.5):** the same 5-minute job then fulfils open backorders that available stock now covers,
oldest first per item (an `Outbound` movement `BO-<id>` each), and logs `[backorders] N fulfilled from new
stock`. The data sync does the same after each run. See §5.5.

The ERP/WMS data sync (v1.5) is a second job in the same process, off by default: §5.4. Design: `03` §3.2.

### 5.1 Alert notifications (email, chat webhook, outbox)

| Situation | What happens |
|---|---|
| `SMTP_URL` + `ALERT_EMAIL_FROM` + `ALERT_EMAIL_TO` set | One email digest per sync to the listed recipients |
| `ALERT_WEBHOOK_URL` set | One chat message (`{ "text": … }`) per sync to the Slack / Teams channel |
| Both set | Sent on both channels |
| Neither set | The digest is stored in the **in-app outbox** (status `Logged`), so the demo works without any accounts |

Every attempt is a row in the `Notification` table (channel Email / Webhook / Outbox; status Sent / Failed /
Logged; error text). To set up: add the variables to `server/.env`, restart the API, open **Admin →
Notifications** (Planner / Ops Head), check the channel cards say *configured*, click **Send test
notification** and confirm it arrives (and appears in History as `Sent`). WhatsApp is not built; a chat
webhook (Slack / Teams) is the supported chat channel.

### 5.2 Stock import (CSV / Excel)

- **Admin → Import stock** (Planner / Ops Head). **Download template** gives `SKU,Location,OnHand,Reserved,ReorderPoint,MaxStock` with 2 example rows (also `GET /api/import/template.csv`).
- `.csv` or `.xlsx`, up to **2 MB**. Column names are case- and space-insensitive. Location can be the full name, the city or a code-like prefix. `OnHand` is required (whole number ≥ 0); `Reserved` optional (0 to OnHand); `ReorderPoint` / `MaxStock` optional, but required for a product not yet stocked at that location.
- Every upload is first a **preview** (nothing saved). **Apply** is allowed only with **0 errors** and is all-or-nothing: one transaction writes an `Adjustment` movement per changed row under one `IMP-` reference, creates/updates the items, re-syncs alerts and records an activity-log entry.
- To undo an import, import a corrected file (it records new adjustments), or restore the backup.

### 5.3 Activity log (audit trail)

The `AuditLog` table records sign-ins, alert acknowledge / resolve, transfers (`TRF-` reference), imports
(`IMP-` reference), exports (inventory, purchase orders) and notifications, and since v1.5 data sync runs
(`sync.run`), fulfilled backorders (`backorder.fulfil`) and applied forecast levels (`inventory.applyForecast`),
with who, role, when and a one-line summary. View it in **Admin → Activity log** or `GET /api/audit` (Planner / Ops Head). It is
append-only from the app; include it in the database backup. There is no automatic clean-up yet: review
its size with the disk-space check (§6).

### 5.4 ERP/WMS data sync (v1.5)

Loads **stock movements** (sales, deliveries, transfers, adjustments) from the ERP / warehouse system.
**Off by default**, so the demo figures never move. Design: `03` §3.2; decision
[D-22](../DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels).

**Turn it on**

1. In the settings file set `SYNC_SOURCE=http`, `ERP_URL=<endpoint>` and, if the ERP needs one, `ERP_API_KEY`.
   To see the feature work without an ERP, use `SYNC_SOURCE=simulated` instead (a demo feed: 10 good rows and 2
   deliberately bad ones per run). Optionally change `SYNC_INTERVAL_MINUTES` (15) and `SYNC_STALE_AFTER_MINUTES` (30).
2. Restart the API (`docker compose up -d`, or `pm2 restart inventory-api`). The first run starts with the server;
   the log shows `[sync] http: N loaded, N skipped, N rejected`.
3. **Try it in a test environment against the real ERP first** and reconcile the totals (`06` §3.4). The HTTP
   source has only been tested against a fake endpoint (risk R-01).

**What the ERP must send.** The app calls `GET ERP_URL?since=<cursor>` (no `since` on the very first run) with
`Accept: application/json` and, if set, `Authorization: Bearer <ERP_API_KEY>`. The answer must be
`{ "rows": [ … ], "cursor": "…" }`; the next run sends that cursor back. Each row is one movement:

```json
{ "reference": "GRN-88121", "sku": "GRO-006", "location": "Mumbai Central Warehouse",
  "type": "Inbound", "quantity": 120, "timestamp": "2026-12-18T09:15:00+05:30" }
```

| Field | Rule (a row that breaks one is rejected with this reason) |
|---|---|
| `reference` | Text, 1–64 characters. A row whose reference was already loaded for the same product and location is **skipped**, not loaded twice |
| `sku` | Must be a known SKU ("Unknown SKU …") |
| `location` | The location's full name, its city when only one location is there, or the start of its name when that is unique ("Unknown location …"); the location must stock the product ("… is not stocked at …") |
| `type` | `Inbound`, `Outbound`, `Transfer` or `Adjustment` |
| `quantity` | Whole number, not 0, signed: + in, − out. `Inbound` must be positive, `Outbound` negative. Stock may never go below zero ("Stock would go below zero …") |
| `timestamp` | ISO 8601 with a time zone; not in the future (5 minutes' tolerance) |

At most 5,000 rows are read per run; the rest come in the next run. Good rows are loaded in **one transaction**
with the stock change, the alert re-check and backorder fulfilment, so nothing is half-loaded.

**Check it:** **Admin → Data sync** (Planner / Ops Head) shows the source, schedule, last successful sync, the run
history (read / loaded / already loaded / rejected, duration, error) and **Sync now**. `GET /api/sync/status`,
`/api/sync/runs`, `/api/sync/rejections` give the same data. Every run is also in the Activity log.

**Rejected rows:** listed under *Rejected rows* with the reason and the row exactly as the ERP sent it. Fix them
**at the source**; send the corrected movement with a **new reference** and the next run loads it. Nothing needs
to be deleted in the dashboard. Rejections are kept with their run.

**HTTP errors:** each call times out after 30 s. A network error, a 5xx or a 429 is retried 3 times (waiting 1 s,
2 s, 4 s, or what `Retry-After` says, up to 5 minutes); any other 4xx (e.g. 401 wrong key, 404 wrong URL) fails at
once. A failed run is marked `Failed` with the error ("ERP answered 503") and keeps the cursor, so the next run
retries the same window and nothing is missed.

**Turn it off:** `SYNC_SOURCE=off` and restart. Loaded movements stay; nothing else changes.

### 5.5 Backorders (v1.5)

Customer orders waiting for stock (Act → Backorders). They are fulfilled automatically, oldest first per item, as
soon as **available** stock at that location covers them: every 5 minutes with the alert job and after every data
sync. A Planner or the Ops Head can also press **Fulfil** when stock covers an order. Either way an `Outbound`
movement with reference `BO-<id>` is written and stock goes down, so reports stay consistent. There is no import
of customer orders yet: the demo data has 64 open and 25 fulfilled backorders from the seed.

## 6. Monitoring

| What | How | Alert when |
|---|---|---|
| API and database up | `GET /api/health` every minute (uptime monitor; no sign-in). Reports version, uptime, database, AI provider and sync source | Not `200` for 2 checks (`503` + `"database": "unreachable"` = database down) |
| Containers (Docker) | `docker compose ps` (`healthy` / `unhealthy`) | Any `unhealthy` |
| Process restarts | `pm2 status` / service manager | More than 3 restarts per hour |
| Alert sync failing | Search logs for `Could not sync alerts` | Any occurrence |
| Data sync failing (v1.5) | Admin → Data sync (runs `Failed`, last success); log lines `[sync] … failed`; the **stale-data banner** on every page | A `Failed` run, or the banner showing |
| Rejected sync rows (v1.5) | Admin → Data sync → Rejected rows | Any new rejection: report it to the ERP owner |
| Backups (v1.5, Docker) | `docker compose exec backup ls -lh /backups` | No new dump for more than a day |
| Notifications failing | Search logs for `[notify]` (`… send failed`, `Could not send the alert digest`); Notifications page History shows `Failed` with the error | Any `Failed` on a configured channel |
| AI failures (LLM mode) | Search logs for `[ai] Provider failed` | Repeated failures (users get offline answers meanwhile) |
| Disk space | Database (file or `db-data` volume), backups and logs | > 80% full |

## 7. Troubleshooting runbook

| Symptom | Likely cause | Check | Fix |
|---|---|---|---|
| **Alert counts never change / "sync job stopped"** | API process stopped, or sync failing | `pm2 status`; `pm2 logs inventory-api` for `[alerts]` lines | Restart the API (sync runs at start-up). If logs show a database error, see "Database connection errors" |
| **Home shows stale numbers** | 1) Browser cached data (30 s) 2) AI summary cached (15 min) 3) API serving an old database file 4) the ERP/WMS sync is failing (the amber stale-data banner shows) | Click **Refresh** on Home; check "Data updated X ago" (amber after 24 h); check `DATABASE_URL` points to the right file | Refresh / reload page; fix `DATABASE_URL` and restart; for the AI summary use its Refresh button |
| **Database connection errors** (`Can't reach database`, `no such table`, `unable to open database file`) | Wrong `DATABASE_URL`; file missing; migrations not applied; folder not writable | Does `server/prisma/<file>.db` exist? Does the server user have write permission? | Correct `DATABASE_URL`; run `npx prisma migrate deploy`; fix permissions; restore from backup if the file is lost |
| `EPERM … query_engine-windows.dll.node` during install/seed (Windows) | Running API locks Prisma's files | Is the API running? | Stop it, re-run the command, start it again |
| API won't start: `Invalid environment configuration` | A variable is missing/invalid | Read the message: it names the variable | Fix `server/.env` (see `server/.env.example`) |
| `Port 4000 is already in use` | Another copy is running | `netstat -ano \| findstr :4000` | Stop the other process or change `API_PORT` (and the nginx `proxy_pass`) |
| Everyone is logged out after a deploy | `JWT_SECRET` changed, or the upgrade to 1.4.0 (cookie sessions) | — | Expected; sign in again. Keep the secret stable between deploys |
| Sign-in succeeds but the next page returns to the login screen | Production over plain HTTP (the cookie is `Secure`), or `/api` served from a different host name than the web app | Browser dev tools → is the `ivd_token` cookie set? Is the site on `https://`? | Serve over HTTPS and proxy `/api` on the same host (§4.1 step 7) |
| No alert emails / chat messages arrive | No channel configured (messages go to the **outbox**), wrong `SMTP_URL` / webhook URL, or no **new** alert at/above `NOTIFY_MIN_SEVERITY` | Notifications page: channel cards and History (`Logged` = outbox, `Failed` + error); `[notify]` log lines | Set or fix the variables in `server/.env`, restart, **Send test notification**. Alerts themselves keep working either way |
| Import "Apply" button doesn't appear | The preview has errors (or no changes) | Preview table: filter to error rows, read each message | Fix the file (e.g. unknown SKU/location, Reserved > OnHand, missing ReorderPoint/MaxStock for a new item) and upload again |
| Import rejected: file too large | Over 2 MB | File size | Split the file |
| A user can't see Import / Notifications / Activity log | They are a Store Manager | Their role | Expected: Admin pages are for Planner / Ops Head |
| AI page says "Offline assistant" though LLM is configured | `ANTHROPIC_API_KEY` empty, or provider errors | AI page note; `[ai]` log lines | Set the key; check the key's permissions/billing; restart |
| Web app loads but every request fails | nginx not forwarding `/api` | `curl http://127.0.0.1:4000/api/health` on the server | Fix the `location /api/` block |
| **Amber "Data last synced …" banner on every page** (v1.5) | The data sync has not succeeded for `SYNC_STALE_AFTER_MINUTES` | Admin → Data sync: last success, the latest run's error; `[sync]` log lines | See the sync rows below; press **Sync now** once fixed. The banner clears after the next successful run |
| Sync runs `Failed`: "ERP answered 401 / 403" | Wrong or expired `ERP_API_KEY` | Run error on the Data sync page | Get a new key, update the settings, restart |
| Sync runs `Failed`: "ERP answered 404", or a network / timeout error | Wrong `ERP_URL`, ERP down, firewall | `curl "<ERP_URL>"` from the server | Fix the URL or the network; the next run continues from the last good cursor |
| Sync runs `Failed`: "ERP response has no \"rows\" list" | The ERP answers in another format | The ERP's raw response | Agree the `{ "rows": [...], "cursor": "..." }` format (§5.4) with the ERP team |
| Many rows rejected | Unknown SKUs or location names, wrong signs, stock below zero | Rejected rows: reason + raw row | Fix at the source (or add the product / location first); resend with a new reference |
| **Sync now** is greyed out / `409` | `SYNC_SOURCE=off`, or a run is already in progress | Data sync page: Source tile | Set `SYNC_SOURCE` and restart; or wait for the running sync |
| Server won't start: "ERP_URL is required when SYNC_SOURCE=http" | `http` source without a URL | Start-up message | Set `ERP_URL`, or use `off` / `simulated` |
| `/api/health` answers `503` | The database is unreachable | `docker compose ps db`; `docker compose logs db` | Start or fix the database; restore from backup if its data is lost ([DEPLOYMENT.md §6](../DEPLOYMENT.md#6-backups-and-restore)) |
| A user can't see Data sync, or Fulfil / Apply buttons | They are a Store Manager | Their role | Expected: those actions are for Planner / Ops Head |

## 8. Backup and rollback

**Backups with Docker Compose (v1.5):** the `backup` container writes a compressed `pg_dump` every night (about
02:00 UTC) to the `backups` volume and keeps 14 days. Copy dumps off the server. To restore (replaces the
database): stop `app`, drop and re-create the database, load the dump with `psql`, start `app`; the exact
commands are in [DEPLOYMENT.md §6](../DEPLOYMENT.md#6-backups-and-restore). Test a restore before go-live.

**Backups without Docker:** PostgreSQL: `pg_dump` daily and before every deployment. SQLite: copy the file
(`server/prisma/prod.db`, while the API is stopped, or with `sqlite3 prod.db ".backup backup.db"` while running).
Keep 14 days.

**Rollback a bad release:**
1. `git checkout <previous-tag>` → `npm ci` → `npm run build` (Docker: check out the previous version, then
   `docker compose up -d --build`).
2. **If the release included a database migration:** Prisma has no automatic "down" migrations. Stop the API and **restore the database backup taken just before the deploy**.
3. `pm2 restart inventory-api` (Docker: `docker compose start app`) and verify `/api/health`, sign-in and the dashboard.
4. Record what happened and open a bug (template in `06` §4.3).

**Reset a demo environment to fresh demo data:** stop the API, `npm run seed` (about 1 minute), start the API.

## 9. Handover checklist

| Item | Done |
|---|---|
| Repository access granted to the maintainer; branch protection on `main` | ☐ |
| Maintainer ran local setup and `npm test` successfully | ☐ |
| Walkthrough of architecture, alert rules and AI grounding (1 h session) | ☐ |
| Production secrets (`JWT_SECRET`, API key, `SMTP_URL`, `ALERT_WEBHOOK_URL`) stored in the company secret manager, not in documents | ☐ |
| Notification channel tested with **Send test notification** (or outbox accepted) | ☐ |
| Known limitations and backlog reviewed (`09` §7–8): built in v1.5 but still open are the real ERP feed (sync tested only against a fake endpoint), a real server and domain, and a first run of the Docker setup; also Finance sign-off of the KPI formulas, live Claude answers (API key) and supplier lead times for the forecast; WhatsApp alerts are not built (email + chat webhook are) | ☐ |
| Docker Compose stack started on a test machine and a backup **restore** tested ([DEPLOYMENT.md](../DEPLOYMENT.md)) | ☐ |
| Data sync run against the real ERP in a test environment and reconciled (risk R-01) | ☐ |
