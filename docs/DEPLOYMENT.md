# Deployment guide

How to run the Inventory Visibility Dashboard as a real service: PostgreSQL, HTTPS, health checks and
nightly backups. For running it on your own computer for development, see the [README](../README.md).

| | Development (README) | Production (this guide) |
|---|---|---|
| Database | SQLite file (`server/prisma/dev.db`) | PostgreSQL 16 |
| Web app | Vite dev server on port 5173 | Built once, served by the API server |
| HTTPS | No | Yes: Caddy gets and renews certificates automatically |
| Backups | Not needed (`npm run seed` rebuilds) | `pg_dump` every night, kept 14 days |
| Demo data | Always | Only if you ask for it (`SEED_DEMO_DATA=true`) |

Why SQLite in development and PostgreSQL in production: [DECISIONS.md D-24](DECISIONS.md#d-24-postgresql-through-a-generated-schema-sqlite-stays-for-development).

---

## 1. What runs

`docker-compose.yml` starts four containers:

```mermaid
flowchart LR
    U["Browser"] -->|"HTTPS 443<br/>(80 redirects)"| P["proxy<br/>Caddy 2"]
    P -->|"HTTP 4000<br/>(internal only)"| A["app<br/>Node 22: API + built web app"]
    A --> D[("db<br/>PostgreSQL 16<br/>volume db-data")]
    B["backup<br/>pg_dump nightly"] --> D
    B --> V[("volume backups")]
    A -.->|"optional"| E["ERP/WMS, SMTP,<br/>webhook, Claude API"]
```

| Container | Image | Job |
|---|---|---|
| `db` | `postgres:16-alpine` | The database. Data lives in the `db-data` volume. Health-checked with `pg_isready`. |
| `app` | built from `Dockerfile` | Applies new migrations on start, then runs the API, which also serves the web app. Runs as a non-root user. Stops cleanly: on `docker compose stop` or an upgrade it finishes open requests (up to 8 s; Docker waits up to 10 s) and closes its database connections. Health-checked with `GET /api/health`. Not published to the host: only the proxy reaches it. |
| `proxy` | `caddy:2-alpine` | HTTPS on 443 (and 80 → 443; both can be moved with `HTTP_PORT` / `HTTPS_PORT`). Gets a Let's Encrypt certificate for a real domain, or a local one for `localhost`. Adds HSTS on a real domain; not on `localhost`, where it would force HTTPS on every other local port too ([deploy/Caddyfile](../deploy/Caddyfile)). While the app restarts it waits up to 20 s instead of answering 503. |
| `backup` | `postgres:16-alpine` | One compressed `pg_dump` the first time it starts (Compose starts it once the app is healthy, so the tables exist) and then every night at about 02:00 UTC (07:30 in India), into the `backups` volume. Deletes dumps older than `BACKUP_KEEP_DAYS`. Stops at once when stopped; a dump that is running finishes first. |

## 2. Before you start

- A Linux server (2 vCPU, 2 GB RAM, 20 GB disk is plenty for the demo data) or any machine with
  **Docker Engine 24+ and the Compose plugin** (`docker compose version`). On Windows or macOS, Docker
  Desktop; on Windows it needs WSL 2 first (`wsl --install` as administrator, then restart). Open a new
  terminal after installing Docker Desktop: an older one lacks its folder on the PATH, and builds then
  fail with `docker-credential-desktop … not found`.
- For a public site: a domain name whose DNS `A` record points at the server, and ports **80 and 443**
  open. Caddy needs both to get the certificate.
- The repository on the server (`git clone …`).

## 3. First start

1. **Create the settings file.** In the project root (next to `docker-compose.yml`):

   ```bash
   cp deploy/.env.production.example .env
   ```

   `.env` is git-ignored. Never commit it.

2. **Fill in the secrets.** At least:

   | Variable | What to put |
   |---|---|
   | `SITE_ADDRESS` | Your domain, e.g. `stock.example.com`. Leave `localhost` to try it on your own machine. |
   | `POSTGRES_PASSWORD` | A long random password, e.g. the output of `openssl rand -base64 32` |
   | `JWT_SECRET` | A different long random string (32+ characters): `openssl rand -base64 48` |

   Compose refuses to start if either secret is missing.

3. **Demo or real data?** For a demo, set `SEED_DEMO_DATA=true`: on the first start, if the database is
   empty, the app loads the same demo data as `npm run seed` (180 products, 18 locations, 20 users).
   The logins are the ones in the README. **Leave it `false` for real use** and load your stock with
   Admin → Import stock, or the data sync (section 5).

4. **Build and start:**

   ```bash
   docker compose up -d --build
   docker compose ps          # all four "Up"; db and app "(healthy)"
   docker compose logs -f app # "[server] API ready at …"
   ```

   The first build downloads the base images and packages: allow 5–10 minutes. After that, `up -d`
   returns once the app is healthy, which takes about a minute when it loads the demo data.

5. **Open** `https://<SITE_ADDRESS>`. With `localhost` the browser warns about Caddy's local
   certificate the first time; that is expected on a test machine. To stop the warning on your own
   machine, copy Caddy's local root certificate out of the container and trust it once:

   ```bash
   docker compose cp proxy:/data/caddy/pki/authorities/local/root.crt ../caddy-local-root.crt
   ```

   On Windows, double-click the file → **Install Certificate** → Current User → place it in **Trusted
   Root Certification Authorities** (Chrome and Edge use that list; Firefox keeps its own). On macOS, add
   it to the System keychain and set it to Always Trust. Because HSTS is not sent on `localhost`, this
   does not force HTTPS on your other local ports. A new `caddy-data` volume means a new certificate.

   **Port 80 or 443 already in use?** `docker compose up` stops with "port is already allocated" /
   "bind: An attempt was made to access a socket…". On Windows this is often VMware Workstation's
   shared-VMs service (port 443), IIS or Skype. On a test machine, set `HTTP_PORT=8080`,
   `HTTPS_PORT=8443` and `CORS_ORIGIN=https://localhost:8443` in `.env`, run `docker compose up -d`
   again and open `https://localhost:8443`.

**Tested on 18 Dec 2026** on Windows 11 with Docker Desktop (Docker Engine 29.10) and `HTTPS_PORT=8443`:
on empty volumes, `docker compose up -d` returned in about 50 s with every container healthy. The app
applied the migration and loaded the demo data with the same figures as SQLite (180 SKUs, stock value
₹5,29,56,461, 279 low, 120 out of stock, 281 overstock, 64 open backorders), and the first backup was
2.1 MB. Through Caddy, `http://` redirected to `https://` on the same port, sign-in set a `Secure`
httpOnly cookie, the web app and API were served, and `/api/health` reported the database `ok`. A
restore (section 6) and an upgrade (section 7) were tested the same day.

## 4. Settings reference

All settings go in `.env`; Compose passes them to the app. The same names work in `server/.env` for
development.

| Variable | Default | Meaning |
|---|---|---|
| `SITE_ADDRESS` | `localhost` | Domain Caddy serves and gets a certificate for. Also sets `CORS_ORIGIN`. |
| `HTTP_PORT` / `HTTPS_PORT` | `80` / `443` | Ports Caddy listens on. Keep the defaults on a real server (certificates need them); change them only on a test machine where they are taken, then open `https://localhost:<HTTPS_PORT>` |
| `CORS_ORIGIN` | `https://<SITE_ADDRESS>` | Set it to `https://localhost:<HTTPS_PORT>` when you change the port |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `ivd` / `ivd` / required | Database name, user and password |
| `JWT_SECRET` | required | Signs session tokens. Changing it signs everyone out. |
| `AI_PROVIDER` / `ANTHROPIC_API_KEY` | `mock` / empty | `llm` + a key uses Claude for AI Insights; `mock` works offline ([AI_FEATURE.md](AI_FEATURE.md)) |
| `SYNC_SOURCE` | `off` | ERP/WMS sync: `off`, `simulated` (demo feed) or `http` |
| `SYNC_INTERVAL_MINUTES` | `15` | How often the sync runs |
| `SYNC_STALE_AFTER_MINUTES` | `30` | After this long without a successful sync, every page shows a warning banner |
| `ERP_URL` / `ERP_API_KEY` | empty | For `SYNC_SOURCE=http`: the endpoint (called as `ERP_URL?since=<cursor>`) and an optional bearer token |
| `SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO` | empty | Email alert digests ([runbook](deliverables/07-handover-runbook.md)) |
| `ALERT_WEBHOOK_URL` | empty | Chat webhook for alert digests |
| `NOTIFY_MIN_SEVERITY` | `High` | Lowest severity of new alerts sent in the digests: `High`, `Medium` or `Low` |
| `BACKUP_KEEP_DAYS` | `14` | How many days of nightly dumps to keep |
| `SEED_DEMO_DATA` | `false` | `true` = load the demo data into an **empty** database on start |

After changing `.env`: `docker compose up -d` (Compose restarts only what changed).

## 5. Connecting the ERP / WMS

The sync is **off** until you turn it on ([D-22](DECISIONS.md#d-22-erpwms-sync-is-off-by-default-and-loads-movements-not-stock-levels)).

1. Set `SYNC_SOURCE=http`, `ERP_URL=https://erp.example.com/api/stock-movements` and, if the ERP needs
   one, `ERP_API_KEY`. Then `docker compose up -d`.
2. The app calls `GET ERP_URL?since=<cursor>` every `SYNC_INTERVAL_MINUTES` and expects
   `{ "rows": [ … ], "cursor": "…" }`. Each row is one stock movement:

   ```json
   { "reference": "GRN-88121", "sku": "GRO-006", "location": "Mumbai Central Warehouse",
     "type": "Inbound", "quantity": 120, "timestamp": "2026-12-18T09:15:00+05:30" }
   ```

   `type` is a movement type (`Inbound`, `Outbound`, `Transfer`, `Adjustment`); `quantity` is signed
   (+ in, − out; `Inbound` must be positive and `Outbound` negative); `location` is the location's name,
   its city when only one location is there, or the start of its name when that is unique. The full rules are in the [runbook](deliverables/07-handover-runbook.md).
3. Check **Admin → Data sync** as a Planner: each run's counts, and any rejected rows with the reason
   and the row as sent. Fix rejected rows at the source; the next run picks up corrected rows with a new
   reference.

The HTTP client retries 3 times (1 s, 2 s, 4 s, or what `Retry-After` says) and gives up at once on a
4xx other than 429. A failed run keeps the cursor, so nothing is missed.

## 6. Backups and restore

**Where:** the `backups` volume, one file per day: `ivd-YYYYMMDD-HHMM.sql.gz`.

```bash
docker compose exec backup ls -lh /backups       # list
docker compose cp backup:/backups/ivd-20261218-0200.sql.gz .   # copy one off the server
```

In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` in front of commands with a container path such as
`/backups` (Git Bash rewrites it into a Windows path), or use PowerShell.

Copy dumps to other storage (another server, object storage) as well. A backup on the same disk does
not survive losing the disk.

**Restore** (replaces everything in the database). The dump is read inside the `backup` container,
which already has the database settings, so the same commands work in PowerShell on Windows:

```bash
docker compose stop app                         # nobody writes while restoring
docker compose exec -T db dropdb -U ivd ivd
docker compose exec -T db createdb -U ivd ivd
docker compose exec -T backup sh -c 'gunzip -c /backups/ivd-20261218-0200.sql.gz | psql -q -v ON_ERROR_STOP=1 > /dev/null'
docker compose start app                        # applies any newer migrations, then serves
```

For a dump kept elsewhere, copy it in first: `docker compose cp ivd-20261218-0200.sql.gz backup:/backups/`.
If you changed `POSTGRES_USER` or `POSTGRES_DB`, use those names instead of `ivd`.

Test a restore on a spare machine at least once before go-live, and after major upgrades. *Tested on
18 Dec 2026:* a 2.2 MB dump of the demo data restored in 4 s, every row count matched the live database,
and the app came back with "No pending migrations to apply".

## 7. Upgrading

```bash
git pull
docker compose up -d --build          # rebuilds the app; migrations run on start; data is kept
docker compose restart proxy backup   # only if deploy/Caddyfile or deploy/backup.sh changed
docker compose logs --tail 20 app     # check "API ready"
```

Migrations only add or change, and run inside a transaction. To roll back, check out the previous
version and restore the last dump from before the upgrade. *Tested on 18 Dec 2026:* a rebuild with a new
image kept every row; the app logged "No pending migrations to apply" and did not reload the demo data.
Stopping: a request in flight when the app was stopped still got its answer, and the app exited (code 0)
right after; one still running after 8 s was cut and the app exited 0 on its own; the backup stopped in
0.3 s.

## 8. Monitoring

- **Health:** `GET https://<SITE_ADDRESS>/api/health` (no login). `200` with `"status": "ok"` when the
  API and the database are up; `503` with `"database": "unreachable"` when not. It also reports the
  version, uptime, AI provider and sync source. Point an uptime monitor at it.
- **Containers:** `docker compose ps` shows `healthy` / `unhealthy`; Docker restarts a stopped container.
- **Logs:** `docker compose logs -f app` (sign-ins, sync runs, alert digests, errors). The app never logs
  passwords or tokens.
- **Data sync:** the stale-data banner on every page, and Admin → Data sync.
- **Activity log:** Admin → Activity log (who did what: transfers, imports, sync runs, backorders,
  applied forecasts).

## 9. Changing the database schema (developers)

`server/prisma/schema.prisma` (SQLite) is the source of truth. After changing it:

```bash
npm run db:pg:schema                     # regenerate server/prisma/postgres/schema.prisma
cd server
npx prisma migrate dev --name <change>   # SQLite migration (development)
npx prisma migrate dev --schema prisma/postgres/schema.prisma --name <change>   # PostgreSQL migration (needs a PostgreSQL DATABASE_URL)
```

`npm run db:pg:check` fails if the PostgreSQL schema is out of date; run it before committing.
The one hand-written SQL query (daily stock totals in `dashboardService.ts`) has a SQLite and a
PostgreSQL version; keep both in step.

### Running against PostgreSQL without Docker

Useful to test the PostgreSQL path on a development machine:

```bash
cd server
# DATABASE_URL=postgresql://user:password@localhost:5432/ivd?schema=public  (in the shell, not server/.env)
npm run db:pg:generate     # Prisma client for PostgreSQL
npm run db:pg:deploy       # create the tables
npm run seed:pg            # load the demo data
npm run dev                # the API now runs on PostgreSQL
```

Afterwards run `npx prisma generate` to switch the Prisma client back to SQLite.

To run all server tests on PostgreSQL, point `TEST_DATABASE_URL` at an **empty test database** (it is
reset) after `npm run db:pg:generate`:

```bash
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/ivd_test?schema=public npm test
```

On 18 Dec 2026 all 262 server tests passed on PostgreSQL 16.6, the PostgreSQL seed produced the same
figures as SQLite (2,253 stock lines, 214,034 movements, 680 alerts, 64 open backorders), and the
production build (`npm run build`, then `node server/dist/index.js` with `NODE_ENV=production`) served
the web app and API from one port on PostgreSQL, with `/api/health` reporting the database `ok`.

## 10. Security checklist for go-live

- [ ] `JWT_SECRET` and `POSTGRES_PASSWORD` are long, random and only in `.env` on the server
- [ ] `SEED_DEMO_DATA=false`, and the demo users are removed or their passwords changed
- [ ] `SITE_ADDRESS` is the real domain; the browser shows a valid certificate
- [ ] Only ports 80 and 443 are open to the internet (not 4000 or 5432)
- [ ] `HTTP_PORT` / `HTTPS_PORT` are back to 80 / 443 and `CORS_ORIGIN` is not set (test-machine settings removed)
- [ ] Backups are copied off the server, and a restore has been tested
- [ ] An uptime monitor watches `/api/health`
- [ ] If the ERP sync is on: tested with real data in a test environment first (risk R-01)
