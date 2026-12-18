/**
 * tests/phase2.api.test.ts
 * Phase 2 additions to existing endpoints: custom date ranges (FR-19), the Stockout Rate KPI
 * and the health check.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { stockoutRate } from '../src/services/kpiCalculations';
import { addDays, dayKey } from '../src/utils/dates';
import { app, getAs } from './helpers';

const today = new Date();
const key = (offset: number) => dayKey(addDays(today, offset));

describe('custom date range', () => {
  it('trends: from/to returns exactly those days, marked custom', async () => {
    const res = await getAs('Planner', `/api/dashboard/trends?from=${key(-40)}&to=${key(-11)}`);
    expect(res.status).toBe(200);
    expect(res.body.range).toEqual({ from: key(-40), to: key(-11), days: 30, custom: true });
    expect(res.body.stockValueTrend).toHaveLength(30);
    expect(res.body.stockValueTrend[0].date).toBe(key(-40));
  });

  it('trends: the same day in a custom range and in "last 90 days" has the same value', async () => {
    const [custom, last90] = await Promise.all([
      getAs('Planner', `/api/dashboard/trends?from=${key(-20)}&to=${key(-20)}`),
      getAs('Planner', '/api/dashboard/trends?days=90'),
    ]);
    const point = last90.body.stockValueTrend.find((p: { date: string }) => p.date === key(-20));
    expect(custom.body.stockValueTrend).toEqual([point]);
    expect(last90.body.range.custom).toBe(false);
  });

  it.each([
    [`from=${key(-5)}&to=${key(-10)}`, /on or before/],
    [`from=${key(-5)}&to=${key(1)}`, /future/],
    [`from=${key(-5)}`, /both/],
    [`from=${key(-200)}&to=${key(-150)}`, /at most 180 days/],
    ['from=12-01-2026&to=2026-12-05', /from/],
  ])('trends: %s is a 400', async (query, message) => {
    const res = await getAs('Planner', `/api/dashboard/trends?${query}`);
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.error)).toMatch(message);
  });

  it('product movements: custom range within the 90-day history', async () => {
    const productId = (await prisma.product.findFirstOrThrow({ where: { sku: 'GRO-001' } })).id;
    const res = await getAs('Planner', `/api/products/${productId}/movements?from=${key(-13)}&to=${key(0)}`);
    expect(res.status).toBe(200);
    expect(res.body.days).toBe(14);
    expect(res.body.range).toEqual({ from: key(-13), to: key(0), custom: true });
    expect(res.body.daily).toHaveLength(14);
    expect(res.body.recent.every((m: { timestamp: string }) => dayKey(new Date(m.timestamp)) >= key(-13))).toBe(true);
    expect((await getAs('Planner', `/api/products/${productId}/movements?from=${key(-120)}&to=${key(-100)}`)).status).toBe(400);
  });
});

describe('Stockout Rate KPI', () => {
  it('= out-of-stock positions ÷ all positions, in %, 1 decimal', async () => {
    const res = await getAs('Planner', '/api/dashboard/kpis');
    const positions = await prisma.inventoryItem.count();
    const { stockoutRate: kpi, outOfStockItems } = res.body.kpis;
    expect(kpi.value).toBe(stockoutRate(outOfStockItems.value, positions));
    expect(kpi.value).toBeGreaterThan(0);
    expect(kpi.value).toBeLessThan(100);
  });

  it('pure function: 120 of 2,253 is 5.3%, no positions is 0', () => {
    expect(stockoutRate(120, 2253)).toBe(5.3);
    expect(stockoutRate(0, 0)).toBe(0);
  });
});

describe('GET /api/health', () => {
  it('reports the version, database and uptime without signing in', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'ok', syncSource: 'off' });
    expect(res.body.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(res.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
