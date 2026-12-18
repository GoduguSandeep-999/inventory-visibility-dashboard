/**
 * services/backorderService.ts
 * Backorders (Phase 2, FR-14 / US-19): customer orders we could not fill because the item was
 * out of stock at that location. They tell planners which reorders customers are waiting for.
 *
 * Fulfilling a backorder ships the goods, so it writes an Outbound stock movement
 * (reference BO-<id>) and lowers on-hand stock, exactly like a sale. It happens:
 *   - automatically, oldest first, once AVAILABLE stock (on hand - reserved) covers the order:
 *     after every data sync and every alert check (every 5 minutes);
 *   - by hand, from the Backorders page (Planner / Operations Head), when stock covers it.
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../db/prisma';
import type { BackorderStatus } from '../domain/constants';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';
import { syncAlertsForItems } from './alertService';
import { recordAudit } from './auditService';
import { locationWhere, type LocationFilter } from './inventoryService';
import { availableQuantity } from './stockRules';

type Tx = Prisma.TransactionClient;

export interface BackorderView {
  id: number;
  customerRef: string;
  status: BackorderStatus;
  quantity: number;
  createdAt: string;
  fulfilledAt: string | null;
  ageDays: number;
  /** Available stock at the location right now. */
  available: number;
  /** True when available stock already covers the order. */
  canFulfil: boolean;
  product: { id: number; sku: string; name: string; category: string; unitPrice: number };
  location: { id: number; name: string; type: string };
}

export interface BackorderList {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  summary: { open: number; openUnits: number; openValue: number; fulfilledLast30Days: number };
  backorders: BackorderView[];
}

const DAY_MS = 86_400_000;

export async function listBackorders(
  scope: LocationFilter,
  filters: { status?: BackorderStatus; productId?: number; page: number; pageSize: number },
  now = new Date(),
): Promise<BackorderList> {
  const where: Prisma.BackorderWhereInput = {
    ...locationWhere(scope),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.productId ? { productId: filters.productId } : {}),
  };
  // The summary follows the same location and product filters as the table (not the status one).
  const productWhere = filters.productId ? { productId: filters.productId } : {};
  const openWhere: Prisma.BackorderWhereInput = { ...locationWhere(scope), ...productWhere, status: 'Open' };
  const [total, rows, openRows, fulfilledLast30Days] = await Promise.all([
    prisma.backorder.count({ where }),
    prisma.backorder.findMany({
      where,
      // Open first, then oldest first: the ones customers have waited longest for.
      orderBy: [{ status: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
      include: {
        product: { select: { id: true, sku: true, name: true, category: true, unitPrice: true } },
        location: { select: { id: true, name: true, type: true } },
      },
    }),
    prisma.backorder.findMany({ where: openWhere, select: { quantity: true, product: { select: { unitPrice: true } } } }),
    prisma.backorder.count({
      where: { ...locationWhere(scope), ...productWhere, status: 'Fulfilled', fulfilledAt: { gte: new Date(now.getTime() - 30 * DAY_MS) } },
    }),
  ]);

  const items = await prisma.inventoryItem.findMany({
    where: { OR: rows.map((r) => ({ productId: r.productId, locationId: r.locationId })) },
    select: { productId: true, locationId: true, quantityOnHand: true, quantityReserved: true, reorderPoint: true, maxStock: true },
  });
  const availableByKey = new Map(items.map((i) => [`${i.productId}|${i.locationId}`, availableQuantity(i)]));

  return {
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    summary: {
      open: openRows.length,
      openUnits: openRows.reduce((sum, r) => sum + r.quantity, 0),
      openValue: Math.round(openRows.reduce((sum, r) => sum + r.quantity * r.product.unitPrice, 0)),
      fulfilledLast30Days,
    },
    backorders: rows.map((r) => {
      const available = availableByKey.get(`${r.productId}|${r.locationId}`) ?? 0;
      return {
        id: r.id,
        customerRef: r.customerRef,
        status: r.status as BackorderStatus,
        quantity: r.quantity,
        createdAt: r.createdAt.toISOString(),
        fulfilledAt: r.fulfilledAt?.toISOString() ?? null,
        ageDays: Math.max(0, Math.floor((now.getTime() - r.createdAt.getTime()) / DAY_MS)),
        available,
        canFulfil: r.status === 'Open' && available >= r.quantity,
        product: r.product,
        location: r.location,
      };
    }),
  };
}

/** Open backorder count and units per product at one location scope (Product page, Home). */
export async function openBackorderTotals(scope: LocationFilter, productId?: number) {
  const agg = await prisma.backorder.aggregate({
    where: { ...locationWhere(scope), status: 'Open', ...(productId ? { productId } : {}) },
    _count: { _all: true },
    _sum: { quantity: true },
  });
  return { open: agg._count._all, units: agg._sum.quantity ?? 0 };
}

/** Ships one backorder inside a transaction: Outbound movement, lower stock, mark Fulfilled. */
async function shipBackorder(tx: Tx, backorder: { id: number; productId: number; locationId: number; quantity: number }, now: Date) {
  await tx.stockMovement.create({
    data: {
      productId: backorder.productId,
      locationId: backorder.locationId,
      type: 'Outbound',
      quantity: -backorder.quantity,
      timestamp: now,
      reference: `BO-${String(backorder.id).padStart(6, '0')}`,
    },
  });
  const item = await tx.inventoryItem.update({
    where: { productId_locationId: { productId: backorder.productId, locationId: backorder.locationId } },
    data: { quantityOnHand: { decrement: backorder.quantity }, lastUpdated: now },
    select: { id: true },
  });
  await tx.backorder.update({ where: { id: backorder.id }, data: { status: 'Fulfilled', fulfilledAt: now } });
  return item.id;
}

/**
 * Fulfils, oldest first, every open backorder that available stock now covers, for the given
 * inventory items (or all items with open backorders when none are given).
 * Returns how many were fulfilled. Runs inside the caller's transaction.
 */
export async function fulfilCoveredBackorders(tx: Tx, inventoryItemIds?: number[], now = new Date()): Promise<number> {
  const items = await tx.inventoryItem.findMany({
    where: inventoryItemIds ? { id: { in: inventoryItemIds } } : {},
    select: { id: true, productId: true, locationId: true, quantityOnHand: true, quantityReserved: true },
  });
  if (items.length === 0) return 0;
  const open = await tx.backorder.findMany({
    where: {
      status: 'Open',
      OR: items.map((i) => ({ productId: i.productId, locationId: i.locationId })),
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  if (open.length === 0) return 0;

  const available = new Map(items.map((i) => [`${i.productId}|${i.locationId}`, i.quantityOnHand - i.quantityReserved]));
  const touched = new Set<number>();
  let count = 0;
  for (const b of open) {
    const key = `${b.productId}|${b.locationId}`;
    const left = available.get(key) ?? 0;
    // Strictly first in, first out: a newer order never jumps an older one it can't be filled before.
    if (left < b.quantity) {
      available.set(key, -1);
      continue;
    }
    touched.add(await shipBackorder(tx, b, now));
    available.set(key, left - b.quantity);
    count++;
  }
  if (touched.size > 0) await syncAlertsForItems(tx, [...touched], now);
  return count;
}

/** The scheduled check: fulfil every covered backorder (called by the alert job). */
export async function fulfilAllCoveredBackorders(db: PrismaClient, now = new Date()): Promise<number> {
  return db.$transaction((tx) => fulfilCoveredBackorders(tx, undefined, now));
}

/** Fulfil one backorder by hand. 404 outside the user's scope, 409 when stock doesn't cover it. */
export async function fulfilBackorder(user: AuthUser, id: number, scope: LocationFilter, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const backorder = await tx.backorder.findFirst({
      where: { id, ...locationWhere(scope) },
      include: { product: { select: { name: true } }, location: { select: { name: true } } },
    });
    if (!backorder) throw AppError.notFound('Backorder not found');
    if (backorder.status !== 'Open') throw AppError.conflict('This backorder is already fulfilled');
    const item = await tx.inventoryItem.findUnique({
      where: { productId_locationId: { productId: backorder.productId, locationId: backorder.locationId } },
      select: { quantityOnHand: true, quantityReserved: true },
    });
    const available = item ? item.quantityOnHand - item.quantityReserved : 0;
    if (available < backorder.quantity) {
      throw AppError.conflict(
        `Not enough stock: ${available} available, the order needs ${backorder.quantity}`,
      );
    }
    const itemId = await shipBackorder(tx, backorder, now);
    await syncAlertsForItems(tx, [itemId], now);
    await recordAudit(
      user,
      {
        action: 'backorder.fulfil',
        entityType: 'Backorder',
        entityId: backorder.id,
        summary: `Fulfilled backorder ${backorder.customerRef}: ${backorder.quantity} × ${backorder.product.name} at ${backorder.location.name}`,
        details: { quantity: backorder.quantity, productId: backorder.productId, locationId: backorder.locationId },
      },
      tx,
    );
    return { id: backorder.id, status: 'Fulfilled' as const, fulfilledAt: now.toISOString() };
  });
}
