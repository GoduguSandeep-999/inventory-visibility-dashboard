/**
 * tests/forecast.test.ts  (Phase 2: demand forecasting)
 * The maths (pure functions) and the API: forecast per location, role rules, and Apply.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import {
  COVER_AFTER_REORDER_DAYS,
  SERVICE_LEVEL_Z,
  fitDemandModel,
  forecastDays,
  suggestLevels,
  type DemandDay,
} from '../src/services/forecast';
import { getAs, loginAs, postAs } from './helpers';

/** 12 weeks of a perfect weekly pattern: 10 a day, 20 on Saturdays and Sundays. */
function weeklyPattern(weeks = 12): DemandDay[] {
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const weekday = i % 7;
    return { weekday, units: weekday === 0 || weekday === 6 ? 20 : 10 };
  });
}

describe('forecast maths', () => {
  it('learns the level and the weekday pattern, with no error on a perfect pattern', () => {
    const model = fitDemandModel(weeklyPattern());
    const avg = (5 * 10 + 2 * 20) / 7; // 12.86
    expect(model.level).toBeCloseTo(avg, 2);
    expect(model.weekdayIndex[6]).toBeCloseTo(20 / avg, 2);
    expect(model.weekdayIndex[3]).toBeCloseTo(10 / avg, 2);
    expect(model.sigma).toBeCloseTo(0, 1);
    expect(forecastDays(model, [3, 6])).toEqual([10, 20]);
  });

  it('suggests reorder point = lead-time demand + safety stock, and max = ROP + 14 days, in packs of 5', () => {
    const model = { level: 10, weekdayIndex: [1, 1, 1, 1, 1, 1, 1], sigma: 4 };
    const upcoming = forecastDays(model, [1, 2, 3, 4, 5, 6, 0]);
    const levels = suggestLevels(model, upcoming, 7)!;
    const safety = SERVICE_LEVEL_Z * 4 * Math.sqrt(7); // 17.46
    expect(levels.leadTimeDemand).toBe(70);
    expect(levels.safetyStock).toBeCloseTo(safety, 1);
    expect(levels.reorderPoint).toBe(Math.ceil(70 + safety)); // 88
    expect(levels.maxStock).toBe(Math.ceil((88 + COVER_AFTER_REORDER_DAYS * 10) / 5) * 5); // 230
  });

  it('returns no suggestion when nothing sold', () => {
    const model = fitDemandModel(Array.from({ length: 90 }, (_, i) => ({ weekday: i % 7, units: 0 })));
    expect(model.weekdayIndex).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(suggestLevels(model, forecastDays(model, [1, 2, 3]), 3)).toBeNull();
  });
});

describe('GET /api/products/:id/forecast', () => {
  it('forecasts every location carrying the product: 28 days of actuals then 28 days ahead', async () => {
    const productId = (await prisma.product.findFirstOrThrow({ where: { sku: 'GRO-001' } })).id;
    const res = await getAs('Planner', `/api/products/${productId}/forecast`);
    expect(res.status).toBe(200);
    expect(res.body.locations).toHaveLength(await prisma.inventoryItem.count({ where: { productId } }));
    expect(res.body.series).toHaveLength(56);
    expect(res.body.series[27].forecast).toBeNull();
    expect(res.body.series[28].actual).toBeNull();
    const warehouse = res.body.locations.find((l: { locationType: string }) => l.locationType === 'Warehouse');
    expect(warehouse.leadTimeDays).toBe(7);
    expect(warehouse.avgDailyDemand).toBeGreaterThan(0);
    expect(warehouse.suggested.reorderPoint).toBeGreaterThan(0);
    expect(warehouse.suggested.maxStock).toBeGreaterThan(warehouse.suggested.reorderPoint);
  });

  it('a Store Manager gets only their location; unknown product is 404', async () => {
    const { user } = await loginAs('Manager');
    const item = await prisma.inventoryItem.findFirstOrThrow({ where: { locationId: user.locationId! } });
    const res = await getAs('Manager', `/api/products/${item.productId}/forecast`);
    expect(res.status).toBe(200);
    expect(res.body.locations.map((l: { locationId: number }) => l.locationId)).toEqual([user.locationId]);
    expect((await getAs('Planner', '/api/products/999999/forecast')).status).toBe(404);
  });
});

describe('POST /api/inventory/:id/apply-forecast', () => {
  let restore: (() => Promise<void>) | undefined;
  afterAll(async () => restore?.());

  it('Store Managers get 403; a Planner sets the suggested levels, logged in the activity log', async () => {
    const product = await prisma.product.findFirstOrThrow({ where: { sku: 'GRO-001' } });
    const item = await prisma.inventoryItem.findFirstOrThrow({
      where: { productId: product.id, location: { type: 'Warehouse' } },
      orderBy: { id: 'asc' },
    });
    const alerts = await prisma.alert.findMany({ where: { inventoryItemId: item.id } });
    restore = async () => {
      await prisma.inventoryItem.update({ where: { id: item.id }, data: { reorderPoint: item.reorderPoint, maxStock: item.maxStock } });
      await prisma.alert.deleteMany({ where: { inventoryItemId: item.id } });
      await prisma.alert.createMany({ data: alerts });
      await prisma.auditLog.deleteMany({ where: { action: 'inventory.applyForecast' } });
    };

    expect((await postAs('Manager', `/api/inventory/${item.id}/apply-forecast`)).status).toBe(403);

    const forecast = await getAs('Planner', `/api/products/${product.id}/forecast?locationId=${item.locationId}`);
    const suggested = forecast.body.locations[0].suggested;
    const res = await postAs('Planner', `/api/inventory/${item.id}/apply-forecast`);
    expect(res.status).toBe(200);
    expect(res.body.before).toEqual({ reorderPoint: item.reorderPoint, maxStock: item.maxStock });
    expect(res.body.after).toEqual({ reorderPoint: suggested.reorderPoint, maxStock: suggested.maxStock });
    const saved = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
    expect([saved.reorderPoint, saved.maxStock]).toEqual([suggested.reorderPoint, suggested.maxStock]);
    expect(await prisma.auditLog.count({ where: { action: 'inventory.applyForecast', entityId: String(item.id) } })).toBe(1);
    expect((await postAs('Planner', '/api/inventory/99999999/apply-forecast')).status).toBe(404);
  });
});
