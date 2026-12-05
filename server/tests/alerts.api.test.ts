/**
 * tests/alerts.api.test.ts
 * Alerts center API: listing, sorting, role-scoped updates and status transitions.
 * Tests in this file run in order and change alert statuses in the test database.
 */
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { syncAlerts } from '../src/services/alertService';
import { getAs, loginAs, patchAs } from './helpers';

interface AlertRow {
  id: number;
  status: string;
  severity: string;
  locationId: number;
}

const SEVERITY_RANK: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

describe('GET /api/alerts', () => {
  it('lists alerts with a summary, sorted High -> Low within each status', async () => {
    const res = await getAs('Planner', '/api/alerts?status=Open');
    expect(res.status).toBe(200);
    expect(res.body.summary.open).toBeGreaterThan(0);
    const ranks = (res.body.alerts as AlertRow[]).map((a) => SEVERITY_RANK[a.severity]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect((res.body.alerts as AlertRow[]).every((a) => a.status === 'Open')).toBe(true);
  });

  it('shows Managers only their location’s alerts', async () => {
    const { user } = await loginAs('Manager');
    const res = await getAs('Manager', '/api/alerts');
    expect(res.body.alerts.length).toBeGreaterThan(0);
    expect((res.body.alerts as AlertRow[]).every((a) => a.locationId === user.locationId)).toBe(true);
  });

  it('rejects invalid filters', async () => {
    expect((await getAs('Planner', '/api/alerts?severity=Critical')).status).toBe(400);
  });
});

describe('PATCH /api/alerts/:id', () => {
  async function firstOpenAlert(role: 'Manager' | 'Planner'): Promise<AlertRow> {
    const res = await getAs(role, '/api/alerts?status=Open');
    return res.body.alerts[0] as AlertRow;
  }

  it('Managers cannot resolve alerts (403)', async () => {
    const alert = await firstOpenAlert('Manager');
    const res = await patchAs('Manager', `/api/alerts/${alert.id}`, { status: 'Resolved' });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/Only Planners and Operations Heads/);
  });

  it('Managers can acknowledge alerts at their location', async () => {
    const alert = await firstOpenAlert('Manager');
    const res = await patchAs('Manager', `/api/alerts/${alert.id}`, { status: 'Acknowledged' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Acknowledged');
  });

  it('Managers get 404 for alerts at other locations', async () => {
    const { user } = await loginAs('Manager');
    const all = (await getAs('Planner', '/api/alerts')).body.alerts as AlertRow[];
    const elsewhere = all.find((a) => a.locationId !== user.locationId && a.status === 'Open');
    expect(elsewhere).toBeDefined();
    const res = await patchAs('Manager', `/api/alerts/${elsewhere?.id}`, { status: 'Acknowledged' });
    expect(res.status).toBe(404);
  });

  it('Planners can resolve; resolving again is a 409 conflict', async () => {
    const alert = await firstOpenAlert('Planner');
    const first = await patchAs('Planner', `/api/alerts/${alert.id}`, { status: 'Resolved' });
    expect(first.status).toBe(200);
    expect(first.body.status).toBe('Resolved');
    expect(first.body.resolvedAt).toEqual(expect.any(String));

    const again = await patchAs('Planner', `/api/alerts/${alert.id}`, { status: 'Resolved' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('CONFLICT');
  });

  it('a resolved alert is not re-created by the next automatic check (cooldown)', async () => {
    const alert = await firstOpenAlert('Planner');
    expect((await patchAs('Planner', `/api/alerts/${alert.id}`, { status: 'Resolved' })).status).toBe(200);

    const plan = await syncAlerts(prisma);
    const after = (await getAs('Planner', '/api/alerts')).body.alerts as (AlertRow & { inventoryItemId: number })[];
    const forItem = after.filter((a) => a.inventoryItemId === (alert as AlertRow & { inventoryItemId: number }).inventoryItemId);
    expect(forItem.filter((a) => a.status !== 'Resolved')).toHaveLength(0);
    expect(plan.create.some((c) => c.inventoryItemId === (alert as AlertRow & { inventoryItemId: number }).inventoryItemId)).toBe(false);
  });

  it('OpsHead can resolve too', async () => {
    const alert = await firstOpenAlert('Planner');
    const res = await patchAs('OpsHead', `/api/alerts/${alert.id}`, { status: 'Resolved' });
    expect(res.status).toBe(200);
  });

  it('validates the body and the id', async () => {
    const alert = await firstOpenAlert('Planner');
    expect((await patchAs('Planner', `/api/alerts/${alert.id}`, { status: 'Open' })).status).toBe(400);
    expect((await patchAs('Planner', '/api/alerts/999999', { status: 'Resolved' })).status).toBe(404);
  });
});
