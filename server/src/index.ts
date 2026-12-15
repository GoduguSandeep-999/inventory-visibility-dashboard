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
 */
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './db/prisma';
import { syncAlerts } from './services/alertService';
import { sendAlertDigest } from './services/notificationService';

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
  } catch (error) {
    console.error(
      '[alerts] Could not sync alerts. Has the database been created? Run `npm run seed`.\n',
      error instanceof Error ? error.message : error,
    );
  }
}

async function start(): Promise<void> {
  await runAlertSync();
  // unref(): this timer alone won't keep the process alive (clean shutdown).
  setInterval(() => void runAlertSync(), ALERT_SYNC_INTERVAL_MS).unref();

  createApp().listen(env.API_PORT, () => {
    console.log(`[server] API ready at http://localhost:${env.API_PORT}/api (AI: ${env.AI_PROVIDER})`);
  });
}

void start();
