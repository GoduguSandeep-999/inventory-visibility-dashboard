/**
 * services/transferService.ts
 * Stock transfers between locations: suggesting them and carrying them out.
 *
 * SUGGESTIONS answer "can another location cover this shortage before we buy more?"
 *   - A RECEIVER is an item that is Out of Stock or Low.
 *     It needs enough to get back to its reorder point PLUS 14 days of its own average sales,
 *     but never more than fits under its maxStock (maxStock - onHand).
 *   - A DONOR is another location holding the same product with stock to spare: available
 *     stock above (reorder point + 14 days of its own sales). Overstocked donors are picked
 *     first (moving that stock also frees space and cash), then the largest surplus.
 *   - Quantity = min(need, donor surplus), rounded DOWN to packs of 5 (at least one pack).
 *   - One suggestion per receiver. A donor's surplus is used up as suggestions are made, so
 *     two receivers are never promised the same spare units.
 *   The numbers (available, status, average daily sales over 30 days) come from
 *   inventoryService.loadInventoryRows, so they match every other page.
 *
 * CARRYING OUT a transfer writes, in ONE transaction: two Transfer movements sharing a new
 * TRF- reference (minus at the source, plus at the destination), both stock levels, the
 * alerts of both items, and an audit row.
 */
import { prisma } from '../db/prisma';
import type { StockStatus } from '../domain/constants';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';
import { syncAlertsForItems } from './alertService';
import { recordAudit } from './auditService';
import { REORDER_PACK_SIZE } from './inventoryMetrics';
import { loadInventoryRows, type InventoryRow } from './inventoryService';
import { canResolveAlerts, resolveLocationScope } from './accessScope';
import { availableQuantity } from './stockRules';

/** Days of the receiver's own sales a transfer should cover beyond its reorder point. */
export const TRANSFER_COVER_DAYS = 14;

export const REGIONS = ['North', 'South', 'East', 'West', 'Central'] as const;
export type Region = (typeof REGIONS)[number];

export interface TransferSuggestion {
  id: string;
  productId: number;
  sku: string;
  productName: string;
  category: string;
  fromLocationId: number;
  fromLocationName: string;
  fromAvailable: number;
  fromStatus: StockStatus;
  toLocationId: number;
  toLocationName: string;
  toAvailable: number;
  toReorderPoint: number;
  toStatus: 'OutOfStock' | 'Low';
  quantity: number;
  unitCost: number;
  value: number;
  reason: string;
}

export interface TransferSuggestionList {
  items: TransferSuggestion[];
  summary: { count: number; units: number; value: number };
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const fmt = (n: number): string => Math.round(n).toLocaleString('en-IN');

// ─── Who may act, and on what ───────────────────────────────────

/**
 * Planners and Operations Heads may act (transfer stock, export orders, see the activity
 * log and notifications); Managers get a 403. Same rule as resolving alerts.
 */
export function assertMayAct(user: AuthUser, what: string): void {
  if (!canResolveAlerts(user.role)) {
    throw AppError.forbidden(`Only Planners and Operations Heads can ${what}`);
  }
}

// ─── Scope (location switcher + region) ─────────────────────────

/**
 * The location ids a request may look at, or `undefined` for "all locations".
 * Applies the usual role rule first (Managers: their store only, 403 for another), then the
 * optional region on top (locationId + region = the intersection, possibly empty).
 */
export async function resolveScopeLocationIds(
  user: AuthUser,
  requested: { locationId?: number; region?: Region },
): Promise<number[] | undefined> {
  const locationId = resolveLocationScope(user, requested.locationId);
  if (!requested.region) return locationId === undefined ? undefined : [locationId];
  const locations = await prisma.location.findMany({
    where: { region: requested.region, ...(locationId === undefined ? {} : { id: locationId }) },
    select: { id: true },
  });
  return locations.map((l) => l.id);
}

// ─── Suggestions (pure part) ────────────────────────────────────

/** Units the item could give away and still cover its reorder point plus 14 days of sales. */
function donorSurplus(row: InventoryRow): number {
  const keep = Math.max(row.reorderPoint + TRANSFER_COVER_DAYS * row.avgDailyOutbound, 0);
  return Math.floor(row.available - keep);
}

/** Units the receiver needs, capped so it never goes above its maxStock. */
function receiverNeed(row: InventoryRow): number {
  const target = row.reorderPoint + TRANSFER_COVER_DAYS * row.avgDailyOutbound;
  const need = Math.ceil(target - row.available);
  return Math.min(need, row.maxStock - row.quantityOnHand);
}

function reasonFor(to: InventoryRow, from: InventoryRow, surplus: number): string {
  const sales = to.avgDailyOutbound > 0 ? ` (${fmt(to.avgDailyOutbound)}/day)` : '';
  const shortage =
    to.status === 'OutOfStock'
      ? `${to.locationName} is out of stock${sales}`
      : `${to.locationName} is low: ${fmt(to.available)} available, reorder point ${fmt(to.reorderPoint)}${sales}`;
  const spare =
    from.status === 'Overstock'
      ? `${from.locationName} holds ${fmt(from.quantityOnHand)}, ${fmt(from.quantityOnHand - from.maxStock)} above max`
      : `${from.locationName} has ${fmt(surplus)} spare after ${TRANSFER_COVER_DAYS} days of its own sales`;
  return `${shortage}; ${spare}`;
}

/**
 * Builds every transfer suggestion from enriched inventory rows (all locations, so donors
 * outside the user's scope are still considered). Sorted Out of Stock first, then by value.
 */
export function buildTransferSuggestions(rows: InventoryRow[]): TransferSuggestion[] {
  const byProduct = new Map<number, InventoryRow[]>();
  for (const row of rows) {
    const list = byProduct.get(row.productId) ?? [];
    list.push(row);
    byProduct.set(row.productId, list);
  }

  const suggestions: TransferSuggestion[] = [];
  for (const group of byProduct.values()) {
    // Most urgent receivers first, so they get first pick of the spare stock.
    const receivers = group
      .filter((r) => r.status === 'OutOfStock' || r.status === 'Low')
      .sort(
        (a, b) =>
          Number(b.status === 'OutOfStock') - Number(a.status === 'OutOfStock') ||
          (a.daysOfCover ?? Infinity) - (b.daysOfCover ?? Infinity) ||
          a.id - b.id,
      );
    if (receivers.length === 0) continue;

    const remaining = new Map<number, number>();
    for (const r of group) {
      const surplus = donorSurplus(r);
      if (surplus > 0) remaining.set(r.id, surplus);
    }

    for (const to of receivers) {
      const need = receiverNeed(to);
      if (need <= 0) continue;
      const donors = group
        .filter((d) => d.locationId !== to.locationId && (remaining.get(d.id) ?? 0) >= REORDER_PACK_SIZE)
        .sort(
          (a, b) =>
            Number(b.status === 'Overstock') - Number(a.status === 'Overstock') ||
            (remaining.get(b.id) ?? 0) - (remaining.get(a.id) ?? 0) ||
            a.id - b.id,
        );
      const from = donors[0];
      if (!from) continue;

      const surplus = remaining.get(from.id) ?? 0;
      const quantity = Math.max(
        REORDER_PACK_SIZE,
        Math.floor(Math.min(need, surplus) / REORDER_PACK_SIZE) * REORDER_PACK_SIZE,
      );
      // A whole pack must still fit under the receiver's maxStock.
      if (quantity > to.maxStock - to.quantityOnHand) continue;
      remaining.set(from.id, surplus - quantity);

      suggestions.push({
        id: `${to.productId}-${from.locationId}-${to.locationId}`,
        productId: to.productId,
        sku: to.sku,
        productName: to.productName,
        category: to.category,
        fromLocationId: from.locationId,
        fromLocationName: from.locationName,
        fromAvailable: from.available,
        fromStatus: from.status,
        toLocationId: to.locationId,
        toLocationName: to.locationName,
        toAvailable: to.available,
        toReorderPoint: to.reorderPoint,
        toStatus: to.status === 'OutOfStock' ? 'OutOfStock' : 'Low',
        quantity,
        unitCost: to.unitCost,
        value: round2(quantity * to.unitCost),
        reason: reasonFor(to, from, surplus),
      });
    }
  }

  return suggestions.sort(
    (a, b) =>
      Number(b.toStatus === 'OutOfStock') - Number(a.toStatus === 'OutOfStock') ||
      b.value - a.value ||
      a.id.localeCompare(b.id),
  );
}

/** Every suggestion across all locations (used by the purchase-order draft too). */
export async function computeAllTransferSuggestions(now = new Date()): Promise<TransferSuggestion[]> {
  return buildTransferSuggestions(await loadInventoryRows({}, now));
}

/**
 * Suggestions touching the given locations (from OR to is in scope), at most `limit`.
 * The summary counts every matching suggestion, not only the ones returned.
 */
export async function listTransferSuggestions(
  locationIds: number[] | undefined,
  limit: number,
): Promise<TransferSuggestionList> {
  const inScope = locationIds ? new Set(locationIds) : undefined;
  const all = (await computeAllTransferSuggestions()).filter(
    (s) => !inScope || inScope.has(s.fromLocationId) || inScope.has(s.toLocationId),
  );
  return {
    items: all.slice(0, limit),
    summary: {
      count: all.length,
      units: all.reduce((sum, s) => sum + s.quantity, 0),
      value: round2(all.reduce((sum, s) => sum + s.value, 0)),
    },
  };
}

// ─── Carrying out a transfer ────────────────────────────────────

export interface TransferRequest {
  productId: number;
  fromLocationId: number;
  toLocationId: number;
  quantity: number;
}

export interface TransferResult extends TransferRequest {
  reference: string;
  movedAt: string;
}

/** "TRF-000123" -> 123; anything else -> 0. */
function referenceNumber(reference: string): number {
  const match = /^TRF-(\d+)$/.exec(reference);
  return match ? Number(match[1]) : 0;
}

export async function createTransfer(user: AuthUser, request: TransferRequest): Promise<TransferResult> {
  if (request.fromLocationId === request.toLocationId) {
    throw AppError.badRequest('Choose two different locations');
  }
  const movedAt = new Date();

  return prisma.$transaction(async (tx) => {
    const [source, destination] = await Promise.all(
      [request.fromLocationId, request.toLocationId].map((locationId) =>
        tx.inventoryItem.findUnique({
          where: { productId_locationId: { productId: request.productId, locationId } },
          include: { product: true, location: true },
        }),
      ),
    );
    if (!source || !destination) {
      throw AppError.badRequest('This product is not stocked at both locations');
    }
    const available = availableQuantity(source);
    if (request.quantity > available) {
      throw AppError.badRequest(
        `Only ${fmt(available)} ${source.product.name} available at ${source.location.name}`,
      );
    }

    // Next reference = highest TRF number so far + 1, padded like the seed's (TRF-000123).
    const transfers = await tx.stockMovement.findMany({
      where: { reference: { startsWith: 'TRF-' } },
      select: { reference: true },
      distinct: ['reference'],
    });
    const next = transfers.reduce((max, m) => Math.max(max, referenceNumber(m.reference)), 0) + 1;
    const reference = `TRF-${String(next).padStart(6, '0')}`;

    await tx.stockMovement.createMany({
      data: [
        { productId: request.productId, locationId: source.locationId, type: 'Transfer', quantity: -request.quantity, timestamp: movedAt, reference },
        { productId: request.productId, locationId: destination.locationId, type: 'Transfer', quantity: request.quantity, timestamp: movedAt, reference },
      ],
    });
    await tx.inventoryItem.update({
      where: { id: source.id },
      data: { quantityOnHand: { decrement: request.quantity }, lastUpdated: movedAt },
    });
    await tx.inventoryItem.update({
      where: { id: destination.id },
      data: { quantityOnHand: { increment: request.quantity }, lastUpdated: movedAt },
    });
    await syncAlertsForItems(tx, [source.id, destination.id], movedAt);

    await recordAudit(
      user,
      {
        action: 'transfer.create',
        entityType: 'Transfer',
        entityId: reference,
        summary: `Moved ${fmt(request.quantity)} × ${source.product.name} from ${source.location.name} to ${destination.location.name} (${reference})`,
        details: { ...request, reference, sku: source.product.sku, value: round2(request.quantity * source.product.unitCost) },
      },
      tx,
    );

    return { reference, ...request, movedAt: movedAt.toISOString() };
  });
}
