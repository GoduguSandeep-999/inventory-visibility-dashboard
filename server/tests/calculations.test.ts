/**
 * tests/calculations.test.ts
 * Unit tests for KPI maths, planning metrics (days of cover, reorder quantity), the
 * at-risk ranking, role scoping and CSV escaping. Pure functions, no database.
 */
import { describe, expect, it } from 'vitest';
import type { StockStatus } from '../src/domain/constants';
import { canResolveAlerts, resolveLocationScope } from '../src/services/accessScope';
import {
  averageDailyOutbound,
  daysOfCover,
  suggestedReorderQuantity,
} from '../src/services/inventoryMetrics';
import {
  inventoryTurnover,
  kpiChange,
  rankAtRisk,
  summarizeInventory,
} from '../src/services/kpiCalculations';
import type { AuthUser } from '../src/types/auth';
import { escapeCsvValue, toCsv } from '../src/utils/csv';

describe('summarizeInventory', () => {
  it('counts statuses, SKUs in stock and stock value at cost', () => {
    const base = { quantityReserved: 0, reorderPoint: 10, maxStock: 100, unitCost: 2 };
    const summary = summarizeInventory([
      { ...base, productId: 1, quantityOnHand: 50 }, // healthy, value 100
      { ...base, productId: 1, quantityOnHand: 5 }, // low (same product, other location)
      { ...base, productId: 2, quantityOnHand: 0 }, // out
      { ...base, productId: 3, quantityOnHand: 150 }, // overstock, value 300
    ]);
    expect(summary).toEqual({
      skusInStock: 2, // products 1 and 3 (product 1 counted once)
      stockValue: 410,
      healthy: 1,
      low: 1,
      outOfStock: 1,
      overstock: 1,
    });
  });
});

describe('kpiChange', () => {
  it('computes absolute and percentage change', () => {
    expect(kpiChange(120, 100)).toEqual({ value: 120, previous: 100, change: 20, changePercent: 20 });
    expect(kpiChange(90, 120).changePercent).toBe(-25);
  });

  it('returns null percentage when the previous value was 0', () => {
    expect(kpiChange(5, 0).changePercent).toBeNull();
  });
});

describe('inventoryTurnover', () => {
  it('annualises cost of goods sold ÷ average inventory value', () => {
    // 30-day COGS 50,000 on average stock of 100,000 -> 0.5 per 30 days -> ~6.1 per year
    expect(inventoryTurnover(50_000, 100_000, 30)).toBe(6.1);
  });

  it('is 0 when there is no inventory (no division by zero)', () => {
    expect(inventoryTurnover(1000, 0, 30)).toBe(0);
  });
});

describe('days of cover', () => {
  it('= available ÷ average daily outbound', () => {
    expect(daysOfCover(120, 8)).toBe(15);
    expect(daysOfCover(10, 3)).toBe(3.3);
  });

  it('is null (unlimited) when nothing is selling', () => {
    expect(daysOfCover(50, 0)).toBeNull();
  });

  it('average daily outbound uses a 30-day window', () => {
    expect(averageDailyOutbound(240)).toBe(8);
    expect(averageDailyOutbound(0)).toBe(0);
  });
});

describe('suggestedReorderQuantity', () => {
  const levels = { quantityReserved: 0, reorderPoint: 40, maxStock: 200 };

  it('is 0 while stock is above the reorder point', () => {
    expect(suggestedReorderQuantity({ ...levels, quantityOnHand: 41 })).toBe(0);
  });

  it('refills to max stock, rounded down to packs of 5', () => {
    expect(suggestedReorderQuantity({ ...levels, quantityOnHand: 37 })).toBe(160); // 163 -> 160
    expect(suggestedReorderQuantity({ ...levels, quantityOnHand: 0 })).toBe(200);
  });

  it('accounts for reserved stock (uses available)', () => {
    expect(suggestedReorderQuantity({ ...levels, quantityOnHand: 50, quantityReserved: 20 })).toBe(170);
  });
});

describe('rankAtRisk', () => {
  const row = (id: number, status: StockStatus, cover: number | null, avg = 1) => ({
    id,
    status,
    daysOfCover: cover,
    avgDailyOutbound: avg,
    available: 5,
    reorderPoint: 10,
  });

  it('puts out-of-stock first (fastest sellers first), then low by days of cover', () => {
    const ranked = rankAtRisk([
      row(1, 'Low', 6),
      row(2, 'Healthy', 30),
      row(3, 'OutOfStock', 0, 2),
      row(4, 'Low', 2),
      row(5, 'OutOfStock', 0, 9),
      row(6, 'Overstock', 99),
    ]);
    expect(ranked.map((r) => r.id)).toEqual([5, 3, 4, 1]);
  });

  it('respects the limit', () => {
    const many = Array.from({ length: 10 }, (_, i) => row(i, 'Low', i));
    expect(rankAtRisk(many, 5)).toHaveLength(5);
  });
});

describe('role scoping', () => {
  const manager: AuthUser = { id: 2, name: 'M', email: 'm@x', role: 'Manager', locationId: 3 };
  const planner: AuthUser = { id: 1, name: 'P', email: 'p@x', role: 'Planner', locationId: null };

  it('forces Managers to their own location', () => {
    expect(resolveLocationScope(manager)).toBe(3);
    expect(resolveLocationScope(manager, 3)).toBe(3);
  });

  it('blocks Managers from other locations', () => {
    expect(() => resolveLocationScope(manager, 1)).toThrow(/own location/);
  });

  it('lets Planners see all locations or pick one', () => {
    expect(resolveLocationScope(planner)).toBeUndefined();
    expect(resolveLocationScope(planner, 5)).toBe(5);
  });

  it('only Planner and OpsHead can resolve alerts', () => {
    expect(canResolveAlerts('Planner')).toBe(true);
    expect(canResolveAlerts('OpsHead')).toBe(true);
    expect(canResolveAlerts('Manager')).toBe(false);
  });
});

describe('CSV escaping', () => {
  it('quotes values with commas, quotes or newlines', () => {
    expect(escapeCsvValue('plain')).toBe('plain');
    expect(escapeCsvValue('27" LED Monitor')).toBe('"27"" LED Monitor"');
    expect(escapeCsvValue('a,b')).toBe('"a,b"');
  });

  it('neutralises spreadsheet formulas in text but not negative numbers', () => {
    expect(escapeCsvValue('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(escapeCsvValue(-5)).toBe('-5');
  });

  it('builds a document with a header row', () => {
    const csv = toCsv([{ header: 'Name', value: (r: { n: string }) => r.n }], [{ n: 'A' }]);
    expect(csv).toBe('Name\r\nA\r\n');
  });
});
