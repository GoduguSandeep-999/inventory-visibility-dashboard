/**
 * tests/analytics.api.test.ts
 * Stock ageing (DIO, cover buckets, tied-up value, slow movers) and the region summary,
 * checked against the inventory API so the numbers agree across pages.
 */
import { describe, expect, it } from 'vitest';
import { agingBucketFor, daysOfInventory } from '../src/services/analyticsService';
import { getAs, loginAs } from './helpers';

interface Bucket {
  key: string;
  label: string;
  items: number;
  value: number;
}

describe('aging helpers', () => {
  it('puts cover into the right bucket', () => {
    expect(agingBucketFor(null)).toBe('no-sales');
    expect(agingBucketFor(0)).toBe('0-7');
    expect(agingBucketFor(7)).toBe('0-7');
    expect(agingBucketFor(7.1)).toBe('8-30');
    expect(agingBucketFor(60)).toBe('31-60');
    expect(agingBucketFor(90)).toBe('61-90');
    expect(agingBucketFor(90.1)).toBe('90+');
  });

  it('DIO = stock value ÷ average daily cost of goods sold', () => {
    expect(daysOfInventory(3_000_000, 300_000)).toBe(300); // ₹10,000/day sold -> 300 days
    expect(daysOfInventory(1000, 0)).toBeNull();
  });
});

describe('GET /api/analytics/aging', () => {
  it('returns DIO, six buckets covering every in-stock item, and slow movers', async () => {
    const res = await getAs('Planner', '/api/analytics/aging');
    expect(res.status).toBe(200);
    expect(res.body.dio).toBeGreaterThan(0);

    const buckets = res.body.buckets as Bucket[];
    expect(buckets.map((b) => b.key)).toEqual(['0-7', '8-30', '31-60', '61-90', '90+', 'no-sales']);
    expect(buckets.map((b) => b.label)).toEqual(['0–7 days', '8–30 days', '31–60 days', '61–90 days', 'Over 90 days', 'No sales (30 d)']);

    const all = (await getAs('Planner', '/api/inventory?pageSize=1')).body.total as number;
    const out = (await getAs('Planner', '/api/inventory?status=OutOfStock&pageSize=1')).body.total as number;
    expect(buckets.reduce((s, b) => s + b.items, 0)).toBe(all - out); // out-of-stock items excluded

    const slow = buckets.filter((b) => b.key === '90+' || b.key === 'no-sales').reduce((s, b) => s + b.value, 0);
    expect(Math.abs(res.body.tiedUpValue - slow)).toBeLessThanOrEqual(2); // rounding only

    const movers = res.body.slowMovers as { value: number; daysOfCover: number | null; daysSinceLastSale: number | null }[];
    expect(movers.length).toBeLessThanOrEqual(10);
    expect(movers.map((m) => m.value)).toEqual([...movers.map((m) => m.value)].sort((a, b) => b - a));
    expect(movers.every((m) => m.daysOfCover === null || m.daysOfCover > 90)).toBe(true);
  });

  it('applies region and Manager scope', async () => {
    const all = (await getAs('Planner', '/api/analytics/aging')).body.buckets as Bucket[];
    const south = (await getAs('Planner', '/api/analytics/aging?region=South')).body.buckets as Bucket[];
    const count = (b: Bucket[]) => b.reduce((s, x) => s + x.items, 0);
    expect(count(south)).toBeGreaterThan(0);
    expect(count(south)).toBeLessThan(count(all));

    const { user } = await loginAs('Manager');
    const mine = await getAs('Manager', '/api/analytics/aging');
    expect(mine.status).toBe(200);
    expect((mine.body.slowMovers as { locationId: number }[]).every((m) => m.locationId === user.locationId)).toBe(true);
    const other = user.locationId === 1 ? 2 : 1;
    expect((await getAs('Manager', `/api/analytics/aging?locationId=${other}`)).status).toBe(403);
    expect((await getAs('Planner', '/api/analytics/aging?region=Mars')).status).toBe(400);
  });
});

describe('GET /api/analytics/regions', () => {
  it('lists the five regions by value, adding up to the inventory totals', async () => {
    const res = await getAs('OpsHead', '/api/analytics/regions');
    expect(res.status).toBe(200);
    const regions = res.body.regions as { region: string; locations: number; value: number; healthy: number; low: number; outOfStock: number; overstock: number }[];
    expect(regions.map((r) => r.region).sort()).toEqual(['Central', 'East', 'North', 'South', 'West']);
    expect(regions.reduce((s, r) => s + r.locations, 0)).toBe(18);
    expect(regions.map((r) => r.value)).toEqual([...regions.map((r) => r.value)].sort((a, b) => b - a));

    const total = (await getAs('OpsHead', '/api/inventory?pageSize=1')).body.total as number;
    expect(regions.reduce((s, r) => s + r.healthy + r.low + r.outOfStock + r.overstock, 0)).toBe(total);
  });

  it('shows a Manager only their own region and location', async () => {
    const res = await getAs('Manager', '/api/analytics/regions');
    expect(res.body.regions).toHaveLength(1);
    expect(res.body.regions[0]).toMatchObject({ region: 'South', locations: 1 });
  });
});
