/**
 * services/alertService.ts
 * Keeps the Alert table in line with current stock levels ("alert generation").
 *
 * It works in two parts:
 *   1. planAlertChanges(): PURE. Given items and their active alerts, it decides what to
 *      create, what to auto-resolve and which severities to update. Unit-tested.
 *   2. syncAlerts(): reads the database, calls the planner, and writes the changes in one
 *      transaction. Called by the seed script and the 5-minute job. syncAlertsForItems() does
 *      the same for a few items inside a caller's transaction (stock transfers).
 *
 * Acknowledging or resolving an alert also writes an audit row (who did it, when).
 *
 * Rules:
 *   - An item has at most ONE active (Open or Acknowledged) alert at a time.
 *   - If an item's problem changes (e.g. Low -> OutOfStock), the old alert is resolved and
 *     a new one is created, so the history shows how the situation developed.
 *   - If the problem goes away (stock replenished), its alert is resolved automatically.
 *   - An Acknowledged alert keeps its status when only its severity changes.
 *   - 24-hour cooldown: if someone RESOLVED an alert (e.g. "PO placed, delivery on its way"),
 *     the same problem on the same item is not raised again for 24 hours, otherwise the alert
 *     would bounce straight back on the next 5-minute check while waiting for the delivery.
 *     A DIFFERENT problem (e.g. Low -> OutOfStock) is still raised immediately.
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../db/prisma';
import {
  ACTIVE_ALERT_STATUSES,
  ALERT_SEVERITIES,
  ALERT_STATUSES,
  ALERT_TYPES,
  type AlertSeverity,
  type AlertStatus,
  type AlertType,
} from '../domain/constants';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';
import { canResolveAlerts } from './accessScope';
import { recordAudit } from './auditService';
import { availableQuantity, evaluateAlert, type StockLevels } from './stockRules';

export interface ItemForAlerts extends StockLevels {
  id: number;
}

export interface ActiveAlert {
  id: number;
  inventoryItemId: number;
  type: string;
  severity: string;
}

export interface AlertPlan {
  create: { inventoryItemId: number; type: AlertType; severity: AlertSeverity }[];
  resolve: number[]; // alert ids
  updateSeverity: { id: number; severity: AlertSeverity }[];
}

/** How long a resolved alert suppresses the same alert from being raised again. */
export const RESOLVE_COOLDOWN_HOURS = 24;

export function planAlertChanges(
  items: ItemForAlerts[],
  activeAlerts: ActiveAlert[],
  /** Alerts resolved within the cooldown window (item + type). */
  recentlyResolved: { inventoryItemId: number; type: string }[] = [],
): AlertPlan {
  const plan: AlertPlan = { create: [], resolve: [], updateSeverity: [] };
  const coolingDown = new Set(recentlyResolved.map((r) => `${r.inventoryItemId}:${r.type}`));

  // Group active alerts by item so each item is checked in one pass.
  const alertsByItem = new Map<number, ActiveAlert[]>();
  for (const alert of activeAlerts) {
    const list = alertsByItem.get(alert.inventoryItemId) ?? [];
    list.push(alert);
    alertsByItem.set(alert.inventoryItemId, list);
  }

  for (const item of items) {
    const wanted = evaluateAlert(item);
    let keptOne = false;

    for (const alert of alertsByItem.get(item.id) ?? []) {
      if (wanted && alert.type === wanted.type && !keptOne) {
        // Same problem still exists: keep the alert, refresh severity if it changed.
        keptOne = true;
        if (alert.severity !== wanted.severity) {
          plan.updateSeverity.push({ id: alert.id, severity: wanted.severity });
        }
      } else {
        // Problem is gone, changed type, or this is a duplicate: resolve it.
        plan.resolve.push(alert.id);
      }
    }

    if (wanted && !keptOne && !coolingDown.has(`${item.id}:${wanted.type}`)) {
      plan.create.push({ inventoryItemId: item.id, ...wanted });
    }
  }

  return plan;
}

type Db = PrismaClient | Prisma.TransactionClient;

/** Reads the items and alerts the planner needs (all items, or only the given ones). */
async function planFromDatabase(
  db: Db,
  options: { inventoryItemIds?: number[]; now: Date },
): Promise<AlertPlan> {
  const itemFilter = options.inventoryItemIds ? { id: { in: options.inventoryItemIds } } : {};
  const itemAlertFilter = options.inventoryItemIds ? { inventoryItemId: { in: options.inventoryItemIds } } : {};
  const [items, activeAlerts, recentlyResolved] = await Promise.all([
    db.inventoryItem.findMany({
      where: itemFilter,
      select: {
        id: true,
        quantityOnHand: true,
        quantityReserved: true,
        reorderPoint: true,
        maxStock: true,
      },
    }),
    db.alert.findMany({
      where: { status: { in: [...ACTIVE_ALERT_STATUSES] }, ...itemAlertFilter },
      select: { id: true, inventoryItemId: true, type: true, severity: true },
    }),
    db.alert.findMany({
      where: {
        status: 'Resolved',
        resolvedAt: { gte: new Date(options.now.getTime() - RESOLVE_COOLDOWN_HOURS * 3_600_000) },
        ...itemAlertFilter,
      },
      select: { inventoryItemId: true, type: true },
    }),
  ]);
  return planAlertChanges(items, activeAlerts, recentlyResolved);
}

/**
 * Re-evaluate alerts for every item (or only the given items) and save the changes.
 * The Prisma client is passed in (instead of imported) so scripts and tests can supply their own.
 */
export async function syncAlerts(
  prisma: PrismaClient,
  options: { inventoryItemIds?: number[]; now?: Date } = {},
): Promise<AlertPlan> {
  const now = options.now ?? new Date();
  const plan = await planFromDatabase(prisma, { inventoryItemIds: options.inventoryItemIds, now });

  await prisma.$transaction([
    prisma.alert.createMany({
      data: plan.create.map((a) => ({ ...a, status: 'Open', createdAt: now })),
    }),
    prisma.alert.updateMany({
      where: { id: { in: plan.resolve } },
      data: { status: 'Resolved', resolvedAt: now },
    }),
    ...plan.updateSeverity.map((u) =>
      prisma.alert.update({ where: { id: u.id }, data: { severity: u.severity } }),
    ),
  ]);

  return plan;
}

/**
 * Same as syncAlerts, but for a few items INSIDE a transaction the caller already opened
 * (e.g. a stock transfer), so the stock change and its alerts are saved together.
 */
export async function syncAlertsForItems(
  tx: Prisma.TransactionClient,
  inventoryItemIds: number[],
  now = new Date(),
): Promise<AlertPlan> {
  const plan = await planFromDatabase(tx, { inventoryItemIds, now });
  if (plan.create.length > 0) {
    await tx.alert.createMany({ data: plan.create.map((a) => ({ ...a, status: 'Open', createdAt: now })) });
  }
  if (plan.resolve.length > 0) {
    await tx.alert.updateMany({ where: { id: { in: plan.resolve } }, data: { status: 'Resolved', resolvedAt: now } });
  }
  for (const u of plan.updateSeverity) {
    await tx.alert.update({ where: { id: u.id }, data: { severity: u.severity } });
  }
  return plan;
}

// ─── Alerts center: listing and status changes ──────────────────

/** An alert joined with the product and location it is about, as the UI shows it. */
export interface AlertView {
  id: number;
  type: AlertType;
  severity: AlertSeverity;
  status: AlertStatus;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
  inventoryItemId: number;
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationId: number;
  locationName: string;
  quantityOnHand: number;
  available: number;
  reorderPoint: number;
  maxStock: number;
}

export interface AlertFilters {
  locationId?: number;
  status?: AlertStatus;
  severity?: AlertSeverity;
  type?: AlertType;
}

export interface AlertSummary {
  open: number;
  acknowledged: number;
  resolved: number;
  /** Active (Open + Acknowledged) alerts by severity. */
  high: number;
  medium: number;
  low: number;
}

const alertInclude = {
  inventoryItem: { include: { product: true, location: true } },
} satisfies Prisma.AlertInclude;

type AlertWithItem = Prisma.AlertGetPayload<{ include: typeof alertInclude }>;

// Values are stored as strings in SQLite; narrow them back to our union types.
const pick = <T extends string>(allowed: readonly T[], value: string, fallback: T): T =>
  allowed.find((v) => v === value) ?? fallback;

function toAlertView(alert: AlertWithItem): AlertView {
  const item = alert.inventoryItem;
  return {
    id: alert.id,
    type: pick(ALERT_TYPES, alert.type, 'LowStock'),
    severity: pick(ALERT_SEVERITIES, alert.severity, 'Medium'),
    status: pick(ALERT_STATUSES, alert.status, 'Open'),
    createdAt: alert.createdAt,
    updatedAt: alert.updatedAt,
    resolvedAt: alert.resolvedAt,
    inventoryItemId: item.id,
    productId: item.productId,
    sku: item.product.sku,
    productName: item.product.name,
    category: item.product.category,
    locationId: item.locationId,
    locationName: item.location.name,
    quantityOnHand: item.quantityOnHand,
    available: availableQuantity(item),
    reorderPoint: item.reorderPoint,
    maxStock: item.maxStock,
  };
}

const SEVERITY_RANK: Record<AlertSeverity, number> = { High: 0, Medium: 1, Low: 2 };
const STATUS_RANK: Record<AlertStatus, number> = { Open: 0, Acknowledged: 1, Resolved: 2 };

/**
 * List alerts in the user's location scope. Sorted by what needs attention first:
 * status (Open, Acknowledged, Resolved), then severity (High -> Low), then newest.
 * The summary counts ignore the status/severity/type filters, so the filter chips can
 * always show totals.
 */
export async function listAlerts(
  filters: AlertFilters,
): Promise<{ summary: AlertSummary; alerts: AlertView[] }> {
  const all = (
    await defaultPrisma.alert.findMany({
      where:
        filters.locationId !== undefined
          ? { inventoryItem: { is: { locationId: filters.locationId } } }
          : {},
      include: alertInclude,
    })
  ).map(toAlertView);

  const summary: AlertSummary = { open: 0, acknowledged: 0, resolved: 0, high: 0, medium: 0, low: 0 };
  for (const a of all) {
    if (a.status === 'Open') summary.open += 1;
    else if (a.status === 'Acknowledged') summary.acknowledged += 1;
    else summary.resolved += 1;
    if (a.status !== 'Resolved') {
      if (a.severity === 'High') summary.high += 1;
      else if (a.severity === 'Medium') summary.medium += 1;
      else summary.low += 1;
    }
  }

  const alerts = all
    .filter(
      (a) =>
        (!filters.status || a.status === filters.status) &&
        (!filters.severity || a.severity === filters.severity) &&
        (!filters.type || a.type === filters.type),
    )
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );

  return { summary, alerts };
}

/** How each alert type reads in a sentence (audit summaries, notification digests). */
export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  OutOfStock: 'Out of stock',
  LowStock: 'Low stock',
  Overstock: 'Overstock',
};

/** Allowed status changes. Resolved is final. */
const ALLOWED_TRANSITIONS: Record<AlertStatus, AlertStatus[]> = {
  Open: ['Acknowledged', 'Resolved'],
  Acknowledged: ['Resolved'],
  Resolved: [],
};

/**
 * Acknowledge or resolve an alert.
 *   - Only Planners and Operations Heads may resolve (403 otherwise).
 *   - Managers may only touch alerts at their own location. Others' alerts look like 404,
 *     so a Manager can't even confirm that an alert id exists elsewhere.
 *   - Invalid changes (e.g. anything after Resolved) return 409 Conflict.
 */
export async function updateAlertStatus(
  alertId: number,
  user: AuthUser,
  newStatus: Exclude<AlertStatus, 'Open'>,
): Promise<AlertView> {
  if (newStatus === 'Resolved' && !canResolveAlerts(user.role)) {
    throw AppError.forbidden('Only Planners and Operations Heads can resolve alerts');
  }

  const alert = await defaultPrisma.alert.findUnique({ where: { id: alertId }, include: alertInclude });
  if (!alert || (user.role === 'Manager' && alert.inventoryItem.locationId !== user.locationId)) {
    throw AppError.notFound('Alert not found');
  }

  const current = pick(ALERT_STATUSES, alert.status, 'Open');
  if (!ALLOWED_TRANSITIONS[current].includes(newStatus)) {
    throw AppError.conflict(`Alert is already ${current} and cannot be changed to ${newStatus}`);
  }

  // The status change and its audit row are saved together, or not at all.
  const updated = await defaultPrisma.$transaction(async (tx) => {
    const row = await tx.alert.update({
      where: { id: alertId },
      data: { status: newStatus, resolvedAt: newStatus === 'Resolved' ? new Date() : null },
      include: alertInclude,
    });
    const verb = newStatus === 'Resolved' ? 'Resolved' : 'Acknowledged';
    await recordAudit(
      user,
      {
        action: newStatus === 'Resolved' ? 'alert.resolve' : 'alert.acknowledge',
        entityType: 'Alert',
        entityId: alertId,
        summary: `${verb}: ${row.inventoryItem.product.name} at ${row.inventoryItem.location.name} (${ALERT_TYPE_LABELS[pick(ALERT_TYPES, row.type, 'LowStock')]})`,
        details: { alertId, from: current, to: newStatus, type: row.type, severity: row.severity },
      },
      tx,
    );
    return row;
  });
  return toAlertView(updated);
}
