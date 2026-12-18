/**
 * index.ts
 * Entry point: creates the app and starts listening on API_PORT.
 * `npm run dev` runs this file with tsx in watch mode (restarts on save).
 *
 * It also keeps alerts up to date: on startup and then every 5 minutes it re-checks every
 * item against the stock rules (alertService.syncAlerts). Problems that appeared get a new
 * alert; problems that went away have their alert resolved automatically.
 * When a check raises NEW alerts at or above NOTIFY_MIN_SEVERITY, one digest is sent by email /
 * webhook (or kept in the in-app outbox). A failed send never stops the job.
 * The same job fulfils backorders that available stock now covers.
 *
 * Phase 2: when SYNC_SOURCE is not "off", the ERP/WMS data sync runs on startup and then every
 * SYNC_INTERVAL_MINUTES (15 by default). Each run is logged in the SyncRun table.
 *
 * On SIGTERM (`docker compose stop`, upgrades) it stops taking new requests, lets running ones
 * finish (up to 8 s), closes the database connections and exits.
 */
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './db/prisma';
import { syncAlerts } from './services/alertService';
import { fulfilAllCoveredBackorders } from './services/backorderService';
import { sendAlertDigest } from './services/notificationService';
import { configuredSource } from './services/sync/sources';
import { isSyncRunning, runSync } from './services/sync/syncService';

const ALERT_SYNC_INTERVAL_MS = 5 * 60 * 1000;

async function runAlertSync(): Promise<void> {
  try {
    const plan = await syncAlerts(prisma);
    const changes = plan.create.length + plan.resolve.length + plan.updateSeverity.length;
    if (changes > 0) {
      console.log(
        `[alerts] ${plan.create.length} created, ${plan.resolve.length} resolved, ${plan.updateSeverity.length} re-rated`,
      );
    }
    // sendAlertDigest never throws; it skips quietly when nothing reaches the minimum severity.
    const sent = await sendAlertDigest(plan.create);
    if (sent.length > 0) {
      console.log(`[notify] Alert digest: ${sent.map((n) => `${n.channel} ${n.status}`).join(', ')}`);
    }
    const fulfilled = await fulfilAllCoveredBackorders(prisma);
    if (fulfilled > 0) console.log(`[backorders] ${fulfilled} fulfilled from new stock`);
  } catch (error) {
    console.error(
      '[alerts] Could not sync alerts. Has the database been created? Run `npm run seed`.\n',
      error instanceof Error ? error.message : error,
    );
  }
}

async function runDataSync(): Promise<void> {
  const source = configuredSource();
  if (!source || isSyncRunning()) return;
  try {
    const result = await runSync(prisma, source);
    console.log(
      result.status === 'Succeeded'
        ? `[sync] ${source.name}: ${result.rowsApplied} loaded, ${result.rowsSkipped} skipped, ${result.rowsRejected} rejected`
        : `[sync] ${source.name} failed: ${result.error}`,
    );
  } catch (error) {
    console.error('[sync] Could not run the data sync:', error instanceof Error ? error.message : error);
  }
}

async function start(): Promise<void> {
  await runAlertSync();
  // unref(): this timer alone won't keep the process alive (clean shutdown).
  setInterval(() => void runAlertSync(), ALERT_SYNC_INTERVAL_MS).unref();

  if (env.SYNC_SOURCE !== 'off') {
    await runDataSync();
    setInterval(() => void runDataSync(), env.SYNC_INTERVAL_MINUTES * 60_000).unref();
  }

  const server = createApp().listen(env.API_PORT, () => {
    console.log(`[server] API ready at http://localhost:${env.API_PORT}/api (AI: ${env.AI_PROVIDER}, sync: ${env.SYNC_SOURCE})`);
  });

  // Graceful stop. Docker sends SIGTERM on `docker compose stop` and on upgrades (the container's
  // init process passes it on). Stop taking new connections, let running requests finish, close
  // the database connections, then exit. Give up after 8 s (docker-compose.yml allows 10 s).
  let stopping = false;
  // While stopping, tell the proxy not to reuse a connection once its response is sent.
  server.prependListener('request', (_req, res) => {
    if (stopping) res.setHeader('Connection', 'close');
  });
  process.once('SIGTERM', () => {
    stopping = true;
    console.log('[server] Stopping: finishing open requests');
    setTimeout(() => {
      console.log('[server] Requests still running after 8 s: stopping anyway');
      process.exit(0);
    }, 8000).unref();
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
    // close() ends only the connections that are idle at that moment. One whose request was still
    // running stays open after its response (keep-alive), so close each as soon as it is idle.
    setInterval(() => server.closeIdleConnections(), 100).unref();
  });
}

void start();
