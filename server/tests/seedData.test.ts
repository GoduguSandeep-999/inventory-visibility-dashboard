/**
 * tests/seedData.test.ts
 * Rules for the demo catalogue in prisma/seed-data.ts: 18 locations (5 warehouses, 13 stores),
 * 180 products, and no product name used twice.
 */
import { describe, expect, it } from 'vitest';
import { CATEGORIES, LOCATIONS, MIN_STORES_PER_PRODUCT } from '../prisma/seed-data';

const products = CATEGORIES.flatMap((c) => c.products.map(([name]) => ({ category: c.name, name })));

describe('seed catalogue', () => {
  it('has 5 warehouses and 13 stores, listed warehouses first', () => {
    expect(LOCATIONS).toHaveLength(18);
    expect(LOCATIONS.filter((l) => l.type === 'Warehouse')).toHaveLength(5);
    expect(LOCATIONS.filter((l) => l.type === 'Store')).toHaveLength(13);
    const firstStore = LOCATIONS.findIndex((l) => l.type === 'Store');
    expect(LOCATIONS.slice(firstStore).every((l) => l.type === 'Store')).toBe(true);
  });

  it('uses unique location names and codes', () => {
    expect(new Set(LOCATIONS.map((l) => l.name)).size).toBe(LOCATIONS.length);
    expect(new Set(LOCATIONS.map((l) => l.code)).size).toBe(LOCATIONS.length);
  });

  it('gives every store a partial range, and every product enough stores', () => {
    const stores = LOCATIONS.filter((l) => l.type === 'Store');
    expect(stores.every((s) => s.rangeShare !== undefined && s.rangeShare > 0 && s.rangeShare < 1)).toBe(true);
    expect(MIN_STORES_PER_PRODUCT).toBeGreaterThanOrEqual(1);
    expect(MIN_STORES_PER_PRODUCT).toBeLessThanOrEqual(stores.length);
  });

  it('has 180 products, 30 per category', () => {
    expect(products).toHaveLength(180);
    for (const c of CATEGORIES) expect(c.products).toHaveLength(30);
  });

  it('never repeats a product name (case-insensitive)', () => {
    const names = products.map((p) => p.name.trim().toLowerCase());
    const duplicates = names.filter((n, i) => names.indexOf(n) !== i);
    expect(duplicates).toEqual([]);
  });

  it('prices every product above its cost', () => {
    for (const c of CATEGORIES) {
      for (const [name, cost, price, demand] of c.products) {
        expect(price, name).toBeGreaterThan(cost);
        expect(demand, name).toBeGreaterThan(0);
      }
    }
  });
});
