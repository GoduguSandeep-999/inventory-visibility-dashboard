/**
 * tests/backorders.api.test.ts  (Phase 2: FR-14 / US-19)
 * Listing and scope by role, manual fulfilment rules, and automatic first-in-first-out
 * fulfilment once stock covers an order. Test orders and their stock changes are undone.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db/prisma';
import { fulfilCoveredBackorders } from '../src/services/backorderService';
import { getAs, loginAs, postAs } from './helpers';

const REF = 'CO-TEST-';
let item: { id: number; productId: number; locationId: number; onHand: number; available: number };

beforeAll(async () => {
  const items = await prisma.inventoryItem.findMany({ orderBy: { id: 'asc' } });
  const healthy = items.find(
    (i) => i.quantityOnHand - i.quantityReserved > i.reorderPoint + 20 && i.quantityOnHand < i.maxStock,
  );
  if (!healthy) throw new Error('No healthy item to test with');
  item = {
    id: healthy.id,
    productId: healthy.productId,
    locationId: healthy.locationId,
    onHand: healthy.quantityOnHand,
    available: healthy.quantityOnHand - healthy.quantityReserved,
  };
});

afterAll(async () => {
  const test = await prisma.backorder.findMany({ where: { customerRef: { startsWith: REF } }, select: { id: true } });
  await prisma.stockMovement.deleteMany({
    where: { reference: { in: test.map((b) => `BO-${String(b.id).padStart(6, '0')}`) } },
  });
  await prisma.backorder.deleteMany({ where: { customerRef: { startsWith: REF } } });
  await prisma.inventoryItem.update({ where: { id: item.id }, data: { quantityOnHand: item.onHand } });
  await prisma.auditLog.deleteMany({ where: { action: 'backorder.fulfil' } });
});

function order(quantity: number, n: number, minutesAgo: number) {
  return prisma.backorder.create({
    data: {
      productId: item.productId,
      locationId: item.locationId,
      quantity,
      customerRef: `${REF}${n}`,
      createdAt: new Date(Date.now() - minutesAgo * 60_000),
    },
  });
}

describe('GET /api/backorders', () => {
  it('lists every backorder for a Planner, open first, with a summary that matches the database', async () => {
    const res = await getAs('Planner', '/api/backorders?pageSize=100');
    expect(res.status).toBe(200);
    const [total, open] = await Promise.all([prisma.backorder.count(), prisma.backorder.count({ where: { status: 'Open' } })]);
    expect(res.body.total).toBe(total);
    expect(res.body.summary.open).toBe(open);
    expect(open).toBeGreaterThan(0);
    const statuses: string[] = res.body.backorders.map((b: { status: string }) => b.status);
    expect(statuses.indexOf('Fulfilled') === -1 || statuses.lastIndexOf('Open') < statuses.indexOf('Fulfilled')).toBe(true);
    // Seeded open orders are always for more than is available, so none can be fulfilled yet.
    const seededOpen = res.body.backorders.filter((b: { status: string }) => b.status === 'Open');
    expect(seededOpen.every((b: { canFulfil: boolean }) => !b.canFulfil)).toBe(true);
  });

  it('a Store Manager sees only their own location, and 403 for another', async () => {
    const { user } = await loginAs('Manager');
    const res = await getAs('Manager', '/api/backorders?pageSize=100');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(await prisma.backorder.count({ where: { locationId: user.locationId! } }));
    expect(res.body.backorders.every((b: { location: { id: number } }) => b.location.id === user.locationId)).toBe(true);
    const other = user.locationId === 1 ? 2 : 1;
    expect((await getAs('Manager', `/api/backorders?locationId=${other}`)).status).toBe(403);
  });

  it('filters by status and validates input', async () => {
    const res = await getAs('OpsHead', '/api/backorders?status=Fulfilled&pageSize=100');
    expect(res.body.backorders.every((b: { status: string }) => b.status === 'Fulfilled')).toBe(true);
    expect((await getAs('OpsHead', '/api/backorders?status=Lost')).status).toBe(400);
  });

  it('a product filter narrows the summary too, not only the rows', async () => {
    const top = await prisma.backorder.groupBy({ by: ['productId'], where: { status: 'Open' }, _count: true, _sum: { quantity: true } });
    const one = top[0];
    const res = await getAs('Planner', `/api/backorders?productId=${one.productId}&status=Open`);
    expect(res.body.summary.open).toBe(one._count);
    expect(res.body.summary.openUnits).toBe(one._sum.quantity);
    expect(res.body.backorders.every((b: { product: { id: number } }) => b.product.id === one.productId)).toBe(true);
  });
});

describe('POST /api/backorders/:id/fulfil', () => {
  it('Store Managers may not fulfil (403)', async () => {
    const b = await order(1, 1, 5);
    expect((await postAs('Manager', `/api/backorders/${b.id}/fulfil`)).status).toBe(403);
  });

  it('409 when available stock does not cover the order', async () => {
    const b = await order(item.available + 500, 2, 4);
    const res = await postAs('Planner', `/api/backorders/${b.id}/fulfil`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/Not enough stock/);
    await prisma.backorder.delete({ where: { id: b.id } });
  });

  it('ships the order: Outbound movement BO-<id>, stock down, audit row', async () => {
    const b = await order(2, 3, 3);
    const before = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
    const res = await postAs('Planner', `/api/backorders/${b.id}/fulfil`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Fulfilled');
    const after = await prisma.inventoryItem.findUniqueOrThrow({ where: { id: item.id } });
    expect(after.quantityOnHand).toBe(before.quantityOnHand - 2);
    const movement = await prisma.stockMovement.findFirst({ where: { reference: `BO-${String(b.id).padStart(6, '0')}` } });
    expect(movement).toMatchObject({ type: 'Outbound', quantity: -2 });
    expect(await prisma.auditLog.count({ where: { action: 'backorder.fulfil', entityId: String(b.id) } })).toBe(1);
    expect((await postAs('Planner', `/api/backorders/${b.id}/fulfil`)).status).toBe(409); // already fulfilled
  });
});

describe('automatic fulfilment', () => {
  it('fulfils covered orders first in, first out, and never lets a newer order jump an older one', async () => {
    await prisma.backorder.deleteMany({ where: { customerRef: { startsWith: REF }, status: 'Open' } });
    const small = await order(1, 10, 30);
    const tooBig = await order(item.available + 500, 11, 20);
    const newer = await order(1, 12, 10);
    const fulfilled = await prisma.$transaction((tx) => fulfilCoveredBackorders(tx, [item.id]));
    expect(fulfilled).toBe(1);
    const statuses = await prisma.backorder.findMany({
      where: { id: { in: [small.id, tooBig.id, newer.id] } },
      orderBy: { id: 'asc' },
      select: { status: true },
    });
    expect(statuses.map((s) => s.status)).toEqual(['Fulfilled', 'Open', 'Open']);
    await prisma.backorder.deleteMany({ where: { id: { in: [tooBig.id, newer.id] } } });
  });
});
