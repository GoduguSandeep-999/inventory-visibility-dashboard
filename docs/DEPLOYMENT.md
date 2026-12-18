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
| `app` | built from `Dockerfile` | Applies new migrations on start, then runs the API, which also serves the web app. Runs as a non-root user. Health-checked with `GET /api/health`. Not published to the host: only the proxy reaches it. |
| `proxy` | `caddy:2-alpine` | HTTPS on 443 (and 80 → 443). Gets a Let's Encrypt certificate for a real domain, or a local one for `localhost`. Adds HSTS and security headers ([deploy/Caddyfile](../deploy/Caddyfile)). |
| `backup` | `postgres:16-alpine` | One compressed `pg_dump` when it first starts and then every night at about 02:00 (container time, UTC), into the `backups` volume. Deletes dumps older than `BACKUP_KEEP_DAYS`. |

## 2. Before you start

- A Linux server (2 vCPU, 2 GB RAM, 20 GB disk is plenty for the demo data) or any machine with
  **Docker Engine 24+ and the Compose plugin** (`docker compose version`). On Windows or macOS, Docker
  Desktop.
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
   docker compose ps          # all four should be "running"; app and db "healthy" after ~30 s
   docker compose logs -f app # "[server] API ready at …"
   ```

5. **Open** `https://<SITE_ADDRESS>`. With `localhost` the browser warns about Caddy's local
   certificate the first time; that is expected on a test machine.

## 4. Settings reference

All settings go in `.env`; Compose passes them to the app. The same names work in `server/.env` for
development.

| Variable | Default | Meaning |
|---|---|---|
| `SITE_ADDRESS` | `localhost` | Domain Caddy serves and gets a certificate for. Also sets `CORS_ORIGIN`. |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `ivd` / `ivd` / required | Database name, user and password |
| `JWT_SECRET` | required | Signs session tokens. Changing it signs everyone out. |
| `AI_PROVIDER` / `ANTHROPIC_API_KEY` | `mock` / empty | `llm` + a key uses Claude for AI Insights; `mock` works offline ([AI_FEATURE.md](AI_FEATURE.md)) |
| `SYNC_SOURCE` | `off` | ERP/WMS sync: `off`, `simulated` (demo feed) or `http` |
| `SYNC_INTERVAL_MINUTES` | `15` | How often the sync runs |
| `SYNC_STALE_AFTER_MINUTES` | `30` | After this long without a successful sync, every page shows a warning banner |
| `ERP_URL` / `ERP_API_KEY` | empty | For `SYNC_SOURCE=http`: the endpoint (called as `ERP_URL?since=<cursor>`) and an optional bearer token |
| `SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO` | empty | Email alert digests ([runbook](deliverables/07-handover-runbook.md)) |
| `ALERT_WEBHOOK_URL` | empty | Chat webhook for alert digests |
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

Copy dumps to other storage (another server, object storage) as well. A backup on the same disk does
not survive losing the disk.

**Restore** (replaces everything in the database):

```bash
docker compose stop app                         # nobody writes while restoring
docker compose exec -T db dropdb -U ivd ivd
docker compose exec -T db createdb -U ivd ivd
gunzip -c ivd-20261218-0200.sql.gz | docker compose exec -T db psql -U ivd -d ivd
docker compose start app                        # applies any newer migrations, then serves
```

Test a restore on a spare machine at least once before go-live, and after major upgrades.

## 7. Upgrading

```bash
git pull
docker compose up -d --build     # rebuilds the app; migrations run on start
docker compose logs app | tail   # check "API ready"
```

Migrations only add or change, and run inside a transaction. To roll back, check out the previous
version and restore the last dump from before the upgrade.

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
- [ ] Backups are copied off the server, and a restore has been tested
- [ ] An uptime monitor watches `/api/health`
- [ ] If the ERP sync is on: tested with real data in a test environment first (risk R-01)
