/**
 * tests/dashboard.api.test.ts
 * Dashboard API: KPI shape, consistency with the inventory API, trends and role scope.
 */
import { describe, expect, it } from 'vitest';
import { getAs } from './helpers';

describe('GET /api/dashboard/kpis', () => {
  it('returns every KPI with value, previous and change', async () => {
    const res = await getAs('OpsHead', '/api/dashboard/kpis');
    expect(res.status).toBe(200);
    for (const key of [
      'totalSkus',
      'totalStockValue',
      'lowStockItems',
      'outOfStockItems',
      'overstockItems',
      'inventoryTurnover',
    ]) {
      expect(res.body.kpis[key]).toEqual({
        value: expect.any(Number),
        previous: expect.any(Number),
        change: expect.any(Number),
        changePercent: expect.toSatisfy((v: unknown) => v === null || typeof v === 'number'),
      });
    }
    expect(res.body.kpis.inventoryTurnover.value).toBeGreaterThan(0);
  });

  it('status counts match the inventory API', async () => {
    const kpis = (await getAs('Planner', '/api/dashboard/kpis')).body.kpis;
    const low = (await getAs('Planner', '/api/inventory?status=Low')).body.total;
    const out = (await getAs('Planner', '/api/inventory?status=OutOfStock')).body.total;
    const over = (await getAs('Planner', '/api/inventory?status=Overstock')).body.total;
    expect(kpis.lowStockItems.value).toBe(low);
    expect(kpis.outOfStockItems.value).toBe(out);
    expect(kpis.overstockItems.value).toBe(over);
  });

  it('lists up to 5 at-risk items, out of stock first', async () => {
    const res = await getAs('Planner', '/api/dashboard/kpis');
    const risk = res.body.topAtRisk as { status: string }[];
    expect(risk.length).toBeGreaterThan(0);
    expect(risk.length).toBeLessThanOrEqual(5);
    expect(risk.every((r) => r.status === 'OutOfStock' || r.status === 'Low')).toBe(true);
    const firstLow = risk.findIndex((r) => r.status === 'Low');
    if (firstLow >= 0) expect(risk.slice(firstLow).every((r) => r.status === 'Low')).toBe(true);
  });

  it('scopes Managers to their location', async () => {
    const all = (await getAs('Planner', '/api/dashboard/kpis')).body.kpis.totalStockValue.value;
    const mine = (await getAs('Manager', '/api/dashboard/kpis')).body.kpis.totalStockValue.value;
    expect(mine).toBeGreaterThan(0);
    expect(mine).toBeLessThan(all);
  });
});

describe('GET /api/dashboard/trends', () => {
  it('returns 90 daily points ending at the current stock value', async () => {
    const trends = (await getAs('Planner', '/api/dashboard/trends')).body;
    const kpis = (await getAs('Planner', '/api/dashboard/kpis')).body.kpis;
    expect(trends.stockValueTrend).toHaveLength(90);
    const last = trends.stockValueTrend.at(-1);
    expect(last.value).toBe(Math.round(kpis.totalStockValue.value));
    expect(trends.stockValueTrend.every((p: { value: number }) => p.value >= 0)).toBe(true);
  });

  it('health by category covers all 2,253 items across 6 categories', async () => {
    const { healthByCategory } = (await getAs('Planner', '/api/dashboard/trends')).body;
    expect(healthByCategory).toHaveLength(6);
    const total = (healthByCategory as Record<string, number>[]).reduce(
      (sum, c) => sum + c.Healthy + c.Low + c.OutOfStock + c.Overstock,
      0,
    );
    expect(total).toBe(2253);
  });

  it('stock by location: 18 for Planner, 1 for Manager', async () => {
    expect((await getAs('Planner', '/api/dashboard/trends')).body.stockByLocation).toHaveLength(18);
    expect((await getAs('Manager', '/api/dashboard/trends')).body.stockByLocation).toHaveLength(1);
  });
});

describe('dashboard: region and trend length', () => {
  it('?days= sets the trend length (7-180) and rejects values outside it', async () => {
    expect((await getAs('Planner', '/api/dashboard/trends?days=30')).body.stockValueTrend).toHaveLength(30);
    expect((await getAs('Planner', '/api/dashboard/trends?days=180')).body.stockValueTrend).toHaveLength(180);
    expect((await getAs('Planner', '/api/dashboard/trends?days=6')).status).toBe(400);
    expect((await getAs('Planner', '/api/dashboard/trends?days=181')).status).toBe(400);
  });

  it('?region= limits KPIs and trends to that region, matching the inventory API', async () => {
    const kpis = (await getAs('Planner', '/api/dashboard/kpis?region=North')).body.kpis;
    const all = (await getAs('Planner', '/api/dashboard/kpis')).body.kpis;
    const low = (await getAs('Planner', '/api/inventory?region=North&status=Low')).body.total;
    expect(kpis.lowStockItems.value).toBe(low);
    expect(kpis.totalStockValue.value).toBeLessThan(all.totalStockValue.value);

    const trends = (await getAs('Planner', '/api/dashboard/trends?region=North')).body;
    expect(trends.stockByLocation).toHaveLength(4); // Delhi, Lucknow, Jaipur, Chandigarh
    expect(trends.stockValueTrend.at(-1).value).toBe(Math.round(kpis.totalStockValue.value));
  });
});
