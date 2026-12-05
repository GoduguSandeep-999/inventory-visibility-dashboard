/**
 * tests/products.api.test.ts
 * Product detail and movement history.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getAs } from './helpers';

let productId: number;

beforeAll(async () => {
  const res = await getAs('Planner', '/api/inventory?search=ELE-001&pageSize=1');
  productId = res.body.items[0].productId;
});

describe('GET /api/products/:id', () => {
  it('returns the product with stock at all 6 locations for a Planner', async () => {
    const res = await getAs('Planner', `/api/products/${productId}`);
    expect(res.status).toBe(200);
    expect(res.body.product).toMatchObject({ sku: 'ELE-001', name: 'Wireless Mouse' });
    expect(res.body.locations).toHaveLength(6);
    const onHand = (res.body.locations as { quantityOnHand: number }[]).reduce(
      (s, l) => s + l.quantityOnHand,
      0,
    );
    expect(res.body.totals.quantityOnHand).toBe(onHand);
    expect(res.body.totals).toHaveProperty('daysOfCover');
    expect(res.body.totals).toHaveProperty('suggestedReorderQty');
  });

  it('shows a Manager only their own location', async () => {
    const res = await getAs('Manager', `/api/products/${productId}`);
    expect(res.status).toBe(200);
    expect(res.body.locations).toHaveLength(1);
  });

  it('returns 404 for an unknown product and 400 for a bad id', async () => {
    expect((await getAs('Planner', '/api/products/999999')).status).toBe(404);
    expect((await getAs('Planner', '/api/products/abc')).status).toBe(400);
  });
});

describe('GET /api/products/:id/movements', () => {
  it('returns 90 daily points whose last stock level equals current stock', async () => {
    const detail = (await getAs('Planner', `/api/products/${productId}`)).body;
    const res = await getAs('Planner', `/api/products/${productId}/movements`);
    expect(res.status).toBe(200);
    expect(res.body.daily).toHaveLength(90);
    expect(res.body.daily.at(-1).stockLevel).toBe(detail.totals.quantityOnHand);
  });

  it('returns recent movements newest first (max 25)', async () => {
    const res = await getAs('Planner', `/api/products/${productId}/movements`);
    const times = (res.body.recent as { timestamp: string }[]).map((m) => Date.parse(m.timestamp));
    expect(times.length).toBeGreaterThan(0);
    expect(times.length).toBeLessThanOrEqual(25);
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('supports a shorter window', async () => {
    const res = await getAs('Planner', `/api/products/${productId}/movements?days=30`);
    expect(res.body.daily).toHaveLength(30);
  });
});
