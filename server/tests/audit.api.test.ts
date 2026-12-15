/**
 * tests/audit.api.test.ts
 * The activity log: role rules, paging and filters, and the audit rows written when an alert
 * is acknowledged or resolved. Alerts changed here are put back afterwards, so other test
 * files see the seeded alert counts.
 */
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { getAs, patchAs } from './helpers';

describe('GET /api/audit', () => {
  it('Managers get 403', async () => {
    expect((await getAs('Manager', '/api/audit')).status).toBe(403);
  });

  it('returns a page in the contract shape and validates the query', async () => {
    const res = await getAs('OpsHead', '/api/audit?page=1');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, pageSize: 25 });
    expect(res.body.totalPages).toBeGreaterThanOrEqual(1);
    expect((await getAs('Planner', '/api/audit?action=nope')).status).toBe(400);
    expect((await getAs('Planner', '/api/audit?pageSize=500')).status).toBe(400);
  });
});

describe('Alert actions are audited', () => {
  it('acknowledge and resolve each write one readable row', async () => {
    const alert = await prisma.alert.findFirstOrThrow({
      where: { status: 'Open' },
      include: { inventoryItem: { include: { product: true, location: true } } },
      orderBy: { id: 'asc' },
    });
    const original = { status: alert.status, resolvedAt: alert.resolvedAt, updatedAt: alert.updatedAt };
    try {
      expect((await patchAs('Planner', `/api/alerts/${alert.id}`, { status: 'Acknowledged' })).status).toBe(200);
      expect((await patchAs('Planner', `/api/alerts/${alert.id}`, { status: 'Resolved' })).status).toBe(200);

      const ack = await getAs('Planner', '/api/audit?action=alert.acknowledge&pageSize=5');
      const entry = ack.body.items[0];
      expect(entry).toMatchObject({ action: 'alert.acknowledge', entityType: 'Alert', entityId: String(alert.id), role: 'Planner' });
      expect(entry.summary).toBe(
        `Acknowledged: ${alert.inventoryItem.product.name} at ${alert.inventoryItem.location.name} (${
          { OutOfStock: 'Out of stock', LowStock: 'Low stock', Overstock: 'Overstock' }[alert.type]
        })`,
      );
      expect(entry.details).toMatchObject({ alertId: alert.id, from: 'Open', to: 'Acknowledged' });
      expect(new Date(entry.at).toString()).not.toBe('Invalid Date');

      const res = await getAs('Planner', '/api/audit?action=alert.resolve&pageSize=5');
      expect(res.body.items[0].summary).toMatch(/^Resolved: /);
      expect(res.body.items.every((i: { action: string }) => i.action === 'alert.resolve')).toBe(true);
    } finally {
      await prisma.alert.update({ where: { id: alert.id }, data: original });
    }
  });

  it('a rejected change writes no row', async () => {
    const before = await prisma.auditLog.count();
    const alert = await prisma.alert.findFirstOrThrow({ where: { status: 'Resolved' } });
    expect((await patchAs('Planner', `/api/alerts/${alert.id}`, { status: 'Resolved' })).status).toBe(409);
    expect(await prisma.auditLog.count()).toBe(before);
  });
});
