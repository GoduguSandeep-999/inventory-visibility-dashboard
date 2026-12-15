/**
 * tests/status.api.test.ts
 * Data freshness: when stock last moved or was imported, and whether that is too long ago.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { app, getAs } from './helpers';

describe('GET /api/status/freshness', () => {
  it('reports the latest movement and the later of movement and import', async () => {
    const res = await getAs('Manager', '/api/status/freshness');
    expect(res.status).toBe(200);
    const latest = await prisma.stockMovement.aggregate({ _max: { timestamp: true } });
    expect(res.body.lastMovementAt).toBe(latest._max.timestamp?.toISOString());

    const times = [res.body.lastMovementAt, res.body.lastImportAt].filter(Boolean).map((t: string) => Date.parse(t));
    expect(Date.parse(res.body.lastUpdatedAt)).toBe(Math.max(...times));
    expect(res.body.minutesSinceUpdate).toEqual(expect.any(Number));
    expect(res.body.minutesSinceUpdate).toBeGreaterThanOrEqual(0);
    expect(res.body.stale).toBe(res.body.minutesSinceUpdate > 24 * 60);
  });

  it('takes lastImportAt from the latest import audit row', async () => {
    const lastImport = await prisma.auditLog.findFirst({ where: { action: 'import.stock' }, orderBy: { createdAt: 'desc' } });
    const res = await getAs('Planner', '/api/status/freshness');
    expect(res.body.lastImportAt).toBe(lastImport ? lastImport.createdAt.toISOString() : null);
  });

  it('requires sign-in', async () => {
    expect((await request(app).get('/api/status/freshness')).status).toBe(401);
  });
});
