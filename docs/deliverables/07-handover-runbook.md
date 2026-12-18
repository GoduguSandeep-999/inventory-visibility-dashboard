# Technical Handover Guide and Runbook

| | |
|---|---|
| **Document** | Technical Handover Guide & README (Deliverable 7 of 9) |
| **Author / Date** | [Intern Name] / [Date] |
| **Hand over to** | [Maintainer Name] |
| **Version** | v1.4, 17 Dec 2026 (app 1.4.0) |

The repository's [`README.md`](../../README.md) is the **ready-to-commit README**: project overview, folder
structure, prerequisites, local setup, demo logins, tests, environment variables, scripts and common
problems. **This runbook adds what a maintainer needs beyond local development:** production deployment,
the scheduled job, alert notifications, stock imports, the activity log, monitoring, troubleshooting and rollback.

---

## 1. System at a glance

| Part | Technology | Runs as | Port |
|---|---|---|---|
| Web app (client) | React + Vite → static files in `client/dist/` | Any static web server (e.g. nginx) | 80 / 443 |
| API (server) | Node.js 20+ + Express → `server/dist/index.js` | Long-running Node process | 4000 (`API_PORT`) |
| Database | SQLite file via Prisma | File on the API server's disk | — |
| Scheduled job | Alert sync, **inside the API process** | Runs at start-up, then every 5 minutes | — |
| Alert notifications (optional) | Email (SMTP via `nodemailer`) and/or a Slack / Teams-style chat webhook, sent after the alert sync; otherwise kept in the in-app outbox | Outbound from the API | SMTP / HTTPS |
| AI (optional) | Claude via the Anthropic API | Outbound HTTPS from the API | — |

Sign-in uses an **httpOnly, SameSite=Strict cookie** `ivd_token` (8 h, `Path=/api`, marked `Secure`
when `NODE_ENV=production`), so the web app and the API must be served from the **same origin** (the nginx
set-up in §4 does this). API clients and scripts can still send `Authorization: Bearer <token>`.
The database has **8 tables**: Location, Product, InventoryItem, StockMovement, Alert, User, and (new in
v1.4) AuditLog and Notification.

Architecture details: [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md) · API: [`docs/API.md`](../API.md) · AI: [`docs/AI_FEATURE.md`](../AI_FEATURE.md).

## 2. Local setup (summary)

```powershell
npm.cmd install       # installs everything; creates server\.env from server\.env.example
npm.cmd run seed      # creates the database with demo data (about 1 minute)
npm.cmd run dev       # API http://localhost:4000, web app http://localhost:5173
npm.cmd test          # 316 automated tests (222 server, 94 client)
```
On macOS/Linux use `npm` instead of `npm.cmd`. Full instructions: README "Getting started".

## 3. Environment variables (production)

Set these in `server/.env` on the server (or as real environment variables). **Never commit real values.**

| Name | Purpose | Example placeholder |
|---|---|---|
| `API_PORT` | Port the API listens on | `4000` |
| `NODE_ENV` | Runtime mode | `production` |
| `DATABASE_URL` | SQLite file (relative to `server/prisma/`) | `file:./prod.db` |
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

The server validates all variables at start-up and **refuses to start** with a clear message if one is invalid.

## 4. Deployment steps

> Tested on [date]: `npm run build` succeeds and `node server/dist/index.js` starts and answers `/api/health`.
> The app has not yet been deployed to a shared server; the steps below are the procedure for doing so.

### 4.1 First deployment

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
5. **Create the database:**
   ```bash
   cd server
   npx prisma migrate deploy     # applies migrations; never deletes data
   npx tsx prisma/seed.ts        # ONLY for a demo environment: loads demo data
   ```
   For real data, load it through the Phase 2 sync process instead of the seed.
6. **Start the API** under a process manager so it restarts on failure or reboot:
   ```bash
   npm install -g pm2
   pm2 start dist/index.js --name inventory-api --cwd /path/to/inventory/server
   pm2 save && pm2 startup
   ```
   (On a Windows server, run it as a Windows service, e.g. with NSSM.)
7. **Serve the web app and forward `/api` to the API** (the API does not serve the web files itself). Example nginx site:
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

Known advisory: `npm audit` reports a **moderate** advisory in `uuid` (pulled in by `exceljs`). It concerns
a buffer argument this app never passes, so it is not reachable here; re-check when `exceljs` releases an
update and upgrade then.

## 5. Scheduled job: alert sync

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

*Phase 2:* the ERP/WMS data-sync job will be scheduled the same way (or as a separate cron worker). Design: `03` §3.2.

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
(`IMP-` reference), exports (inventory, purchase orders) and notifications, with who, role, when and a
one-line summary. View it in **Admin → Activity log** or `GET /api/audit` (Planner / Ops Head). It is
append-only from the app; include it in the database backup. There is no automatic clean-up yet: review
its size with the disk-space check (§6).

## 6. Monitoring

| What | How | Alert when |
|---|---|---|
| API up | `GET /api/health` every minute (uptime monitor) | Not `200` for 2 checks |
| Process restarts | `pm2 status` / service manager | More than 3 restarts per hour |
| Alert sync failing | Search logs for `Could not sync alerts` | Any occurrence |
| Notifications failing | Search logs for `[notify]` (`… send failed`, `Could not send the alert digest`); Notifications page History shows `Failed` with the error | Any `Failed` on a configured channel |
| AI failures (LLM mode) | Search logs for `[ai] Provider failed` | Repeated failures (users get offline answers meanwhile) |
| Disk space | Database file and logs | > 80% full |

## 7. Troubleshooting runbook

| Symptom | Likely cause | Check | Fix |
|---|---|---|---|
| **Alert counts never change / "sync job stopped"** | API process stopped, or sync failing | `pm2 status`; `pm2 logs inventory-api` for `[alerts]` lines | Restart the API (sync runs at start-up). If logs show a database error, see "Database connection errors" |
| **Home shows stale numbers** | 1) Browser cached data (30 s) 2) AI summary cached (15 min) 3) API serving an old database file 4) Phase 2: source sync stopped | Click **Refresh** on Home; check "Data updated X ago" (amber after 24 h); check `DATABASE_URL` points to the right file | Refresh / reload page; fix `DATABASE_URL` and restart; for the AI summary use its Refresh button |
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

## 8. Backup and rollback

**Backups:** copy the SQLite file daily and before every deployment (`server/prisma/prod.db`, while
the API is stopped, or with `sqlite3 prod.db ".backup backup.db"` while running). Keep 14 days.

**Rollback a bad release:**
1. `git checkout <previous-tag>` → `npm ci` → `npm run build`.
2. **If the release included a database migration:** Prisma has no automatic "down" migrations. Stop the API and **restore the database backup taken just before the deploy**.
3. `pm2 restart inventory-api` and verify `/api/health`, sign-in and the dashboard.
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
| Known limitations and Phase 2 backlog reviewed (`09` §7–8): still open are hosting with HTTPS, PostgreSQL, Finance sign-off of the KPI formulas and live Claude answers (API key); WhatsApp alerts are not built (email + chat webhook are) | ☐ |
