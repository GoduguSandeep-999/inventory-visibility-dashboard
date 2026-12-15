/**
 * tests/transfers.api.test.ts
 * Transfer suggestions (the matching rule, sorting, role scope) and carrying out a transfer
 * (movements, stock, TRF reference, audit row, validation, Manager 403).
 * The transfer test moves stock and then moves it straight back, between two Healthy items,
 * so stock levels and alerts are left exactly as the other test files expect them.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import type { InventoryRow } from '../src/services/inventoryService';
import { buildTransferSuggestions, type TransferSuggestion } from '../src/services/transferService';
import { getStockStatus } from '../src/services/stockRules';
import { app, getAs, loginAs } from './helpers';

async function postAs(role: 'Planner' | 'Manager' | 'OpsHead', path: string, body: object) {
  const { token } = await loginAs(role);
  return request(app).post(path).set('Authorization', `Bearer ${token}`).send(body);
}

/** A synthetic inventory row for the pure rule tests. */
function row(partial: Partial<InventoryRow> & Pick<InventoryRow, 'id' | 'locationId'>): InventoryRow {
  const base = {
    productId: 1,
    sku: 'SKU-1',
    productName: 'Sugar 1kg',
    category: 'Staples',
    supplier: 'Acme',
    locationName: `Loc ${partial.locationId}`,
    locationType: 'Store' as const,
    quantityOnHand: 0,
    quantityReserved: 0,
    reorderPoint: 40,
    maxStock: 200,
    unitCost: 10,
    unitPrice: 12,
    avgDailyOutbound: 0,
    daysOfCover: null,
    suggestedReorderQty: 0,
    lastUpdated: new Date(),
    ...partial,
  };
  const available = Math.max(0, base.quantityOnHand - base.quantityReserved);
  return { ...base, available, stockValue: base.quantityOnHand * base.unitCost, status: getStockStatus(base) };
}

describe('buildTransferSuggestions (the rule)', () => {
  it('covers reorder point + 14 days of sales, capped by maxStock, in packs of 5 from the best donor', () => {
    const rows = [
      row({ id: 1, locationId: 1, quantityOnHand: 0, avgDailyOutbound: 2 }), // out: needs 40 + 28 = 68
      row({ id: 2, locationId: 2, quantityOnHand: 150 }), // healthy, surplus 110
      row({ id: 3, locationId: 3, quantityOnHand: 260 }), // overstock, surplus 220 -> preferred
    ];
    const [s] = buildTransferSuggestions(rows);
    expect(s.fromLocationId).toBe(3);
    expect(s.toLocationId).toBe(1);
    expect(s.quantity).toBe(65); // 68 rounded down to a pack of 5
    expect(s.value).toBe(650);
    expect(s.id).toBe('1-3-1');
    expect(s.reason).toMatch(/out of stock \(2\/day\); Loc 3 holds 260, 60 above max/);
  });

  it('never promises the same spare units twice and skips receivers with no donor', () => {
    const rows = [
      row({ id: 1, locationId: 1, quantityOnHand: 0 }),
      row({ id: 2, locationId: 2, quantityOnHand: 0 }),
      row({ id: 3, locationId: 3, quantityOnHand: 90 }), // surplus 50
    ];
    const list = buildTransferSuggestions(rows);
    expect(list.reduce((sum, s) => sum + s.quantity, 0)).toBeLessThanOrEqual(50);
    expect(buildTransferSuggestions([row({ id: 1, locationId: 1, quantityOnHand: 0 })])).toHaveLength(0);
  });

  it('sorts Out of Stock first, then by value', () => {
    const rows = [
      row({ id: 1, locationId: 1, quantityOnHand: 30 }), // low
      row({ id: 2, locationId: 2, quantityOnHand: 500, maxStock: 1000 }),
      row({ id: 3, productId: 2, locationId: 1, quantityOnHand: 0 }), // out, other product
      row({ id: 4, productId: 2, locationId: 2, quantityOnHand: 300, maxStock: 1000 }),
    ];
    expect(buildTransferSuggestions(rows).map((s) => s.toStatus)).toEqual(['OutOfStock', 'Low']);
  });
});

describe('GET /api/transfers/suggestions', () => {
  it('returns scoped suggestions in the contract shape, Out of Stock first', async () => {
    const res = await getAs('Planner', '/api/transfers/suggestions?limit=200');
    expect(res.status).toBe(200);
    const items = res.body.items as TransferSuggestion[];
    expect(items.length).toBeGreaterThan(0);
    expect(res.body.summary.count).toBeGreaterThanOrEqual(items.length);
    for (const s of items) {
      expect(s.quantity % 5).toBe(0);
      expect(s.quantity).toBeGreaterThan(0);
      expect(s.value).toBeCloseTo(s.quantity * s.unitCost, 2);
      expect(s.fromLocationId).not.toBe(s.toLocationId);
      expect(['OutOfStock', 'Low']).toContain(s.toStatus);
      expect(s.id).toBe(`${s.productId}-${s.fromLocationId}-${s.toLocationId}`);
      expect(s.reason.length).toBeGreaterThan(10);
    }
    const out = items.map((s) => (s.toStatus === 'OutOfStock' ? 0 : 1));
    expect(out).toEqual([...out].sort((a, b) => a - b));

    // fromAvailable matches the database.
    const first = items[0];
    const source = await prisma.inventoryItem.findUniqueOrThrow({
      where: { productId_locationId: { productId: first.productId, locationId: first.fromLocationId } },
    });
    expect(first.fromAvailable).toBe(source.quantityOnHand - source.quantityReserved);
  });

  it('respects limit', async () => {
    const res = await getAs('Planner', '/api/transfers/suggestions?limit=3');
    expect(res.body.items.length).toBeLessThanOrEqual(3);
  });

  it('Managers only see suggestions to or from their store; another store is 403', async () => {
    const { user } = await loginAs('Manager');
    const res = await getAs('Manager', '/api/transfers/suggestions');
    expect(res.status).toBe(200);
    for (const s of res.body.items as TransferSuggestion[]) {
      expect([s.fromLocationId, s.toLocationId]).toContain(user.locationId);
    }
    const other = await prisma.location.findFirstOrThrow({ where: { id: { not: user.locationId ?? 0 } } });
    expect((await getAs('Manager', `/api/transfers/suggestions?locationId=${other.id}`)).status).toBe(403);
  });

  it('filters by region and validates the query', async () => {
    const loc = await prisma.location.findFirstOrThrow();
    const inRegion = new Set(
      (await prisma.location.findMany({ where: { region: loc.region } })).map((l) => l.id),
    );
    const res = await getAs('Planner', `/api/transfers/suggestions?region=${loc.region}`);
    expect(res.status).toBe(200);
    for (const s of res.body.items as TransferSuggestion[]) {
      expect(inRegion.has(s.fromLocationId) || inRegion.has(s.toLocationId)).toBe(true);
    }
    expect((await getAs('Planner', '/api/transfers/suggestions?region=Mars')).status).toBe(400);
    expect((await getAs('Planner', '/api/transfers/suggestions?limit=0')).status).toBe(400);
  });
});

describe('POST /api/transfers', () => {
  /** Two Healthy items of one product that stay Healthy after moving 5 units either way. */
  async function healthyPair() {
    const items = await prisma.inventoryItem.findMany({ orderBy: { id: 'asc' } });
    const safe = items.filter(
      (i) => getStockStatus(i) === 'Healthy' && i.quantityOnHand - i.quantityReserved - 5 > i.reorderPoint && i.quantityOnHand + 5 <= i.maxStock,
    );
    for (const a of safe) {
      const b = safe.find((x) => x.productId === a.productId && x.locationId !== a.locationId);
      if (b) return { from: a, to: b };
    }
    throw new Error('No healthy pair found in the seed');
  }

  it('Managers cannot transfer (403)', async () => {
    const { from, to } = await healthyPair();
    const res = await postAs('Manager', '/api/transfers', {
      productId: from.productId,
      fromLocationId: from.locationId,
      toLocationId: to.locationId,
      quantity: 5,
    });
    expect(res.status).toBe(403);
  });

  it('rejects same location, too much, unknown product and bad bodies (400)', async () => {
    const { from, to } = await healthyPair();
    const base = { productId: from.productId, fromLocationId: from.locationId, toLocationId: to.locationId };
    const cases = [
      { ...base, toLocationId: from.locationId, quantity: 5 },
      { ...base, quantity: from.quantityOnHand - from.quantityReserved + 1 },
      { ...base, productId: 999999, quantity: 5 },
      { ...base, quantity: 0 },
      { ...base, quantity: '5' },
    ];
    for (const body of cases) {
      const res = await postAs('Planner', '/api/transfers', body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('moves stock with two movements, the next TRF reference and an audit row; then back', async () => {
    const { from, to } = await healthyPair();
    const refs = await prisma.stockMovement.findMany({
      where: { reference: { startsWith: 'TRF-' } },
      select: { reference: true },
      distinct: ['reference'],
    });
    const highest = Math.max(0, ...refs.map((r) => Number(r.reference.slice(4)) || 0));
    const alertsBefore = await prisma.alert.count();

    const res = await postAs('Planner', '/api/transfers', {
      productId: from.productId,
      fromLocationId: from.locationId,
      toLocationId: to.locationId,
      quantity: 5,
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ productId: from.productId, fromLocationId: from.locationId, toLocationId: to.locationId, quantity: 5 });
    expect(res.body.reference).toBe(`TRF-${String(highest + 1).padStart(6, '0')}`);
    expect(new Date(res.body.movedAt).toString()).not.toBe('Invalid Date');

    const movements = await prisma.stockMovement.findMany({ where: { reference: res.body.reference } });
    expect(movements.map((m) => m.quantity).sort((a, b) => a - b)).toEqual([-5, 5]);
    expect(movements.every((m) => m.type === 'Transfer')).toBe(true);
    expect((await prisma.inventoryItem.findUniqueOrThrow({ where: { id: from.id } })).quantityOnHand).toBe(from.quantityOnHand - 5);
    expect((await prisma.inventoryItem.findUniqueOrThrow({ where: { id: to.id } })).quantityOnHand).toBe(to.quantityOnHand + 5);

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'transfer.create', entityId: res.body.reference } });
    expect(audit.userName).not.toBe('System');
    expect(audit.summary).toMatch(/^Moved 5 × .+ from .+ to .+ \(TRF-\d{6}\)$/);

    // Move it back so other test files see the seeded stock.
    const back = await postAs('OpsHead', '/api/transfers', {
      productId: from.productId,
      fromLocationId: to.locationId,
      toLocationId: from.locationId,
      quantity: 5,
    });
    expect(back.status).toBe(201);
    expect(back.body.reference).toBe(`TRF-${String(highest + 2).padStart(6, '0')}`);
    expect((await prisma.inventoryItem.findUniqueOrThrow({ where: { id: from.id } })).quantityOnHand).toBe(from.quantityOnHand);
    expect((await prisma.inventoryItem.findUniqueOrThrow({ where: { id: to.id } })).quantityOnHand).toBe(to.quantityOnHand);
    expect(await prisma.alert.count()).toBe(alertsBefore);
  });
});
