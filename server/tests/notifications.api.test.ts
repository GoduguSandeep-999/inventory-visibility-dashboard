/**
 * tests/notifications.api.test.ts
 * Notifications: role rules, settings, test send (outbox when nothing is configured), the alert
 * digest's severity filter, and a failing webhook that is recorded instead of thrown.
 */
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import { prisma } from '../src/db/prisma';
import { getNotificationSettings, sendAlertDigest } from '../src/services/notificationService';
import { app, getAs, loginAs } from './helpers';

async function postAs(role: 'Planner' | 'Manager' | 'OpsHead', path: string) {
  const { token } = await loginAs(role);
  return request(app).post(path).set('Authorization', `Bearer ${token}`).send({});
}

const originalWebhook = env.ALERT_WEBHOOK_URL;
const originalMin = env.NOTIFY_MIN_SEVERITY;
afterEach(() => {
  env.ALERT_WEBHOOK_URL = originalWebhook;
  env.NOTIFY_MIN_SEVERITY = originalMin;
});

describe('Notifications API', () => {
  it('Managers get 403 everywhere', async () => {
    expect((await getAs('Manager', '/api/notifications')).status).toBe(403);
    expect((await getAs('Manager', '/api/notifications/settings')).status).toBe(403);
    expect((await postAs('Manager', '/api/notifications/test')).status).toBe(403);
  });

  it('shows the settings without secrets', async () => {
    const res = await getAs('Planner', '/api/notifications/settings');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(getNotificationSettings());
    expect(Object.keys(res.body).sort()).toEqual(['email', 'minSeverity', 'webhook']);
    expect(Object.keys(res.body.webhook)).toEqual(['configured']);
  });

  it('sends a test message (outbox when nothing is set up), lists it and audits it', async () => {
    const res = await postAs('OpsHead', '/api/notifications/test');
    expect(res.status).toBe(200);
    const sent = res.body.sent as { id: number; channel: string; status: string }[];
    expect(sent.length).toBeGreaterThan(0);
    const settings = getNotificationSettings();
    if (!settings.email.configured && !settings.webhook.configured) {
      expect(sent).toEqual([expect.objectContaining({ channel: 'Outbox', status: 'Logged', error: null })]);
    }

    const list = await getAs('Planner', '/api/notifications?page=1');
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ page: 1, pageSize: 20 });
    expect(list.body.total).toBeGreaterThanOrEqual(sent.length);
    expect(list.body.items[0].id).toBe(sent[sent.length - 1].id);
    expect(Object.keys(list.body.items[0]).sort()).toEqual(
      ['body', 'channel', 'createdAt', 'error', 'id', 'recipient', 'status', 'subject'].sort(),
    );

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'notification.send' }, orderBy: { id: 'desc' } });
    expect(audit.summary).toMatch(/^Sent a test notification: /);
    expect((await getAs('Planner', '/api/notifications?pageSize=0')).status).toBe(400);
  });
});

describe('sendAlertDigest', () => {
  it('sends nothing when no new alert reaches the minimum severity', async () => {
    env.NOTIFY_MIN_SEVERITY = 'High';
    const before = await prisma.notification.count();
    const item = await prisma.inventoryItem.findFirstOrThrow();
    expect(await sendAlertDigest([])).toEqual([]);
    expect(await sendAlertDigest([{ inventoryItemId: item.id, type: 'Overstock', severity: 'Low' }])).toEqual([]);
    expect(await prisma.notification.count()).toBe(before);
  });

  it('sends ONE digest for several alerts; a failing webhook is recorded, not thrown, and its URL stays secret', async () => {
    env.ALERT_WEBHOOK_URL = 'http://127.0.0.1:1/hooks/SECRET-TOKEN';
    const items = await prisma.inventoryItem.findMany({ take: 2, include: { product: true } });
    const sent = await sendAlertDigest([
      { inventoryItemId: items[0].id, type: 'OutOfStock', severity: 'High' },
      { inventoryItemId: items[1].id, type: 'LowStock', severity: 'High' },
    ]);
    const webhook = sent.filter((n) => n.channel === 'Webhook');
    expect(webhook).toHaveLength(1);
    expect(webhook[0].status).toBe('Failed');
    expect(webhook[0].error).toEqual(expect.any(String));
    expect(webhook[0].recipient).not.toContain('SECRET');
    expect(webhook[0].error).not.toContain('SECRET');
    expect(webhook[0].subject).toBe('2 new inventory alerts (2 High)');
    expect(webhook[0].body).toContain(items[0].product.name);
  });
});
