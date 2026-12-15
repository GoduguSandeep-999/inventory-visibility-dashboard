/**
 * services/notificationService.ts
 * Tells people about new alerts without them having to open the dashboard.
 *
 *   - After each scheduled alert check, NEW alerts at or above NOTIFY_MIN_SEVERITY are sent
 *     as ONE digest on every configured channel:
 *       Email   when SMTP_URL and ALERT_EMAIL_TO are set (nodemailer)
 *       Webhook when ALERT_WEBHOOK_URL is set (Slack/Teams-style, JSON { text })
 *       Outbox  when neither is set: the digest is only stored, so the demo works offline.
 *   - Every attempt is saved as a Notification row (Sent / Failed / Logged), shown on the
 *     Notifications page.
 *   - Sending NEVER throws: a failed send is saved as Failed with the error text, so the
 *     alert job and the request carry on. Error text and logs never include the SMTP or
 *     webhook URL, because those usually contain passwords or tokens.
 */
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import type { AlertSeverity, AlertType } from '../domain/constants';
import type { AuthUser } from '../types/auth';
import { ALERT_TYPE_LABELS } from './alertService';
import { recordAudit } from './auditService';
import { availableQuantity } from './stockRules';

export type NotificationChannel = 'Email' | 'Webhook' | 'Outbox';
export type NotificationStatus = 'Sent' | 'Failed' | 'Logged';

export interface NotificationItem {
  id: number;
  channel: NotificationChannel;
  recipient: string;
  subject: string;
  body: string;
  status: NotificationStatus;
  error: string | null;
  createdAt: string;
}

export interface NotificationSettings {
  email: { configured: boolean; recipients: string[] };
  webhook: { configured: boolean };
  minSeverity: AlertSeverity;
}

const SEVERITY_RANK: Record<AlertSeverity, number> = { High: 0, Medium: 1, Low: 2 };
const WEBHOOK_TIMEOUT_MS = 10_000;

export function getNotificationSettings(): NotificationSettings {
  return {
    email: { configured: Boolean(env.SMTP_URL) && env.ALERT_EMAIL_TO.length > 0, recipients: env.ALERT_EMAIL_TO },
    webhook: { configured: Boolean(env.ALERT_WEBHOOK_URL) },
    minSeverity: env.NOTIFY_MIN_SEVERITY,
  };
}

/** Removes anything secret (the configured URLs, user:password@ in any URL) from a message. */
function scrub(message: string): string {
  let text = message;
  for (const secret of [env.SMTP_URL, env.ALERT_WEBHOOK_URL]) {
    if (secret) text = text.split(secret).join('[redacted]');
  }
  return text.replace(/\/\/[^/\s:@]+:[^/\s@]+@/g, '//[redacted]@').slice(0, 500);
}

const errorText = (error: unknown): string => scrub(error instanceof Error ? error.message : String(error));

let transporter: Transporter | undefined;
function mailer(smtpUrl: string): Transporter {
  transporter ??= nodemailer.createTransport(smtpUrl);
  return transporter;
}

/** Shows which webhook got the message without exposing its secret path. */
function webhookLabel(url: string): string {
  try {
    return `Webhook (${new URL(url).host})`;
  } catch {
    return 'Webhook';
  }
}

interface Attempt {
  channel: NotificationChannel;
  recipient: string;
  send: () => Promise<void>;
}

function plannedAttempts(subject: string, body: string): Attempt[] {
  const settings = getNotificationSettings();
  const attempts: Attempt[] = [];
  if (settings.email.configured && env.SMTP_URL) {
    const smtpUrl = env.SMTP_URL;
    attempts.push({
      channel: 'Email',
      recipient: settings.email.recipients.join(', '),
      send: async () => {
        await mailer(smtpUrl).sendMail({
          from: env.ALERT_EMAIL_FROM ?? 'Inventory Visibility Dashboard <no-reply@localhost>',
          to: settings.email.recipients,
          subject,
          text: body,
        });
      },
    });
  }
  if (env.ALERT_WEBHOOK_URL) {
    const url = env.ALERT_WEBHOOK_URL;
    attempts.push({
      channel: 'Webhook',
      recipient: webhookLabel(url),
      send: async () => {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: `*${subject}*\n${body}` }),
          signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`Webhook answered ${res.status} ${res.statusText}`);
      },
    });
  }
  return attempts;
}

/**
 * Sends one message on every configured channel (or stores it in the Outbox) and saves a
 * Notification row per attempt. Never throws because of a failed send.
 */
export async function deliver(subject: string, body: string): Promise<NotificationItem[]> {
  const attempts = plannedAttempts(subject, body);
  if (attempts.length === 0) {
    const row = await prisma.notification.create({
      data: { channel: 'Outbox', recipient: 'In-app outbox', subject, body, status: 'Logged' },
    });
    return [toItem(row)];
  }

  const saved: NotificationItem[] = [];
  for (const attempt of attempts) {
    let status: NotificationStatus = 'Sent';
    let error: string | null = null;
    try {
      await attempt.send();
    } catch (e) {
      status = 'Failed';
      error = errorText(e);
      console.warn(`[notify] ${attempt.channel} send failed: ${error}`);
    }
    const row = await prisma.notification.create({
      data: { channel: attempt.channel, recipient: attempt.recipient, subject, body, status, error },
    });
    saved.push(toItem(row));
  }
  return saved;
}

function toItem(row: {
  id: number;
  channel: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  error: string | null;
  createdAt: Date;
}): NotificationItem {
  return {
    id: row.id,
    channel: (['Email', 'Webhook', 'Outbox'] as const).find((c) => c === row.channel) ?? 'Outbox',
    recipient: row.recipient,
    subject: row.subject,
    body: row.body,
    status: (['Sent', 'Failed', 'Logged'] as const).find((s) => s === row.status) ?? 'Logged',
    error: row.error,
    createdAt: row.createdAt.toISOString(),
  };
}

// ─── Alert digest (called by the scheduled alert job) ───────────

export interface NewAlert {
  inventoryItemId: number;
  type: AlertType;
  severity: AlertSeverity;
}

/**
 * Sends ONE digest of the new alerts at or above the minimum severity. Returns the saved
 * notifications ([] when nothing qualified). Never throws: problems are logged and skipped.
 */
export async function sendAlertDigest(created: NewAlert[]): Promise<NotificationItem[]> {
  try {
    const min = SEVERITY_RANK[env.NOTIFY_MIN_SEVERITY];
    const wanted = created
      .filter((a) => SEVERITY_RANK[a.severity] <= min)
      .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
    if (wanted.length === 0) return [];

    const items = await prisma.inventoryItem.findMany({
      where: { id: { in: wanted.map((a) => a.inventoryItemId) } },
      include: { product: true, location: true },
    });
    const byId = new Map(items.map((i) => [i.id, i]));

    const lines = wanted.flatMap((a) => {
      const item = byId.get(a.inventoryItemId);
      if (!item) return [];
      return [
        `- [${a.severity}] ${ALERT_TYPE_LABELS[a.type]}: ${item.product.name} (${item.product.sku}) at ${item.location.name}. ` +
          `Available ${availableQuantity(item).toLocaleString('en-IN')}, reorder point ${item.reorderPoint.toLocaleString('en-IN')}, max ${item.maxStock.toLocaleString('en-IN')}.`,
      ];
    });
    const high = wanted.filter((a) => a.severity === 'High').length;
    const subject = `${wanted.length} new inventory alert${wanted.length === 1 ? '' : 's'}${high > 0 ? ` (${high} High)` : ''}`;
    const body = [`New alerts from the latest stock check:`, '', ...lines, '', 'Open the Alerts page to act on them.'].join('\n');

    return await deliver(subject, body);
  } catch (error) {
    console.warn(`[notify] Could not send the alert digest: ${errorText(error)}`);
    return [];
  }
}

// ─── Notifications page ─────────────────────────────────────────

export async function listNotifications(page: number, pageSize: number) {
  const [total, rows] = await Promise.all([
    prisma.notification.count(),
    prisma.notification.findMany({ orderBy: { id: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return {
    items: rows.map(toItem),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** Sends a test message on every configured channel and records who asked for it. */
export async function sendTestNotification(user: AuthUser): Promise<{ sent: NotificationItem[] }> {
  const sent = await deliver(
    'Test notification from the Inventory Visibility Dashboard',
    `${user.name} sent this test message to check that alert notifications arrive.\nNo action is needed.`,
  );
  const channels = sent.map((n) => `${n.channel} (${n.status})`).join(', ');
  await recordAudit(user, {
    action: 'notification.send',
    entityType: 'Notification',
    entityId: sent[0]?.id ?? null,
    summary: `Sent a test notification: ${channels}`,
    details: { notificationIds: sent.map((n) => n.id), channels: sent.map((n) => ({ channel: n.channel, status: n.status })) },
  });
  return { sent };
}
