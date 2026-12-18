/**
 * services/sync/syncService.ts
 * The ERP/WMS data sync (Phase 2): one run reads what changed in the source system and loads
 * it into the dashboard database. Design: deliverable 03 §3.2.
 *
 *   1. Open a SyncRun row (status Running), so every run is visible, even one that crashes.
 *   2. Ask the source for changes since the last successful run's cursor.
 *   3. Validate every row: shape (Zod), known SKU and location, the product is stocked there,
 *      sign matches the type (sales take stock away, deliveries add it), not in the future,
 *      and stock never goes below zero. Bad rows go to SyncRejection with the reason.
 *   4. In ONE transaction: write each good row as a StockMovement, change on-hand stock,
 *      re-check alerts for the touched items, and fulfil backorders the new stock covers.
 *   5. Close the run (Succeeded or Failed) with the counts and the new cursor.
 *
 * Re-running is safe (idempotent): a row whose reference was already loaded for the same
 * product and location is skipped, not loaded twice.
 */
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { MOVEMENT_TYPES } from '../../domain/constants';
import { syncAlertsForItems } from '../alertService';
import { fulfilCoveredBackorders } from '../backorderService';
import { matchLocation } from '../importService';
import type { SourceRow, SyncSource } from './sources';

/** A row may be at most this far in the future (clock differences between systems). */
const FUTURE_TOLERANCE_MS = 5 * 60_000;
/** Most rows read in one run; the rest wait for the next run. */
export const MAX_ROWS_PER_RUN = 5_000;

const rowSchema = z.object({
  reference: z.string().trim().min(1).max(64),
  sku: z.string().trim().min(1).max(64),
  location: z.string().trim().min(1).max(120),
  type: z.enum(MOVEMENT_TYPES),
  quantity: z.number().int().refine((n) => n !== 0, 'quantity must not be 0'),
  timestamp: z.iso.datetime({ offset: true }),
});

export interface SyncRunResult {
  id: number;
  source: string;
  status: 'Succeeded' | 'Failed';
  rowsRead: number;
  rowsApplied: number;
  rowsSkipped: number;
  rowsRejected: number;
  backordersFulfilled: number;
  error: string | null;
}

interface Planned {
  row: SourceRow;
  reference: string;
  productId: number;
  locationId: number;
  inventoryItemId: number;
  type: string;
  quantity: number;
  timestamp: Date;
}

let running = false;

/** True while a run is in progress in this process (the scheduler skips a tick then). */
export function isSyncRunning(): boolean {
  return running;
}

export async function runSync(db: PrismaClient, source: SyncSource, now = new Date()): Promise<SyncRunResult> {
  if (running) throw new Error('A sync is already running');
  running = true;
  try {
    return await runSyncOnce(db, source, now);
  } finally {
    running = false;
  }
}

async function runSyncOnce(db: PrismaClient, source: SyncSource, now: Date): Promise<SyncRunResult> {
  const lastSuccess = await db.syncRun.findFirst({
    where: { status: 'Succeeded', source: source.name },
    orderBy: { id: 'desc' },
    select: { cursor: true },
  });
  const run = await db.syncRun.create({ data: { source: source.name, status: 'Running', startedAt: now } });
  // Finish time on the same clock as `now`, so a run's duration is right even when `now` is set.
  const started = Date.now();
  const finishedAt = () => new Date(now.getTime() + (Date.now() - started));

  try {
    const batch = await source.fetchChanges({ cursor: lastSuccess?.cursor ?? null, now, db });
    const rows = batch.rows.slice(0, MAX_ROWS_PER_RUN);
    const { planned, rejected, skipped } = await planRows(db, rows, now);

    const fulfilled = await db.$transaction(async (tx) => {
      const onHand = new Map<number, number>();
      for (const p of planned) {
        await tx.stockMovement.create({
          data: {
            productId: p.productId,
            locationId: p.locationId,
            type: p.type,
            quantity: p.quantity,
            timestamp: p.timestamp,
            reference: p.reference,
          },
        });
        const item = await tx.inventoryItem.update({
          where: { id: p.inventoryItemId },
          data: { quantityOnHand: { increment: p.quantity }, lastUpdated: now },
          select: { quantityOnHand: true, quantityReserved: true },
        });
        onHand.set(p.inventoryItemId, item.quantityOnHand);
        // Reservations can't exceed what is physically there.
        if (item.quantityReserved > item.quantityOnHand) {
          await tx.inventoryItem.update({ where: { id: p.inventoryItemId }, data: { quantityReserved: item.quantityOnHand } });
        }
      }
      if (rejected.length > 0) {
        await tx.syncRejection.createMany({
          data: rejected.map((r) => ({
            runId: run.id,
            reference: r.reference,
            rowJson: JSON.stringify(r.row).slice(0, 2000),
            reason: r.reason,
            createdAt: now,
          })),
        });
      }
      const touched = [...onHand.keys()];
      if (touched.length === 0) return 0;
      await syncAlertsForItems(tx, touched, now);
      return fulfilCoveredBackorders(tx, touched, now);
    });

    const done = await db.syncRun.update({
      where: { id: run.id },
      data: {
        status: 'Succeeded',
        finishedAt: finishedAt(),
        rowsRead: rows.length,
        rowsApplied: planned.length,
        rowsSkipped: skipped,
        rowsRejected: rejected.length,
        cursor: batch.cursor ?? lastSuccess?.cursor ?? null,
      },
    });
    return toResult(done, fulfilled);
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    const failed = await db.syncRun.update({
      where: { id: run.id },
      data: { status: 'Failed', finishedAt: finishedAt(), error: message },
    });
    return toResult(failed, 0);
  }
}

function toResult(
  run: { id: number; source: string; status: string; rowsRead: number; rowsApplied: number; rowsSkipped: number; rowsRejected: number; error: string | null },
  backordersFulfilled: number,
): SyncRunResult {
  return {
    id: run.id,
    source: run.source,
    status: run.status === 'Succeeded' ? 'Succeeded' : 'Failed',
    rowsRead: run.rowsRead,
    rowsApplied: run.rowsApplied,
    rowsSkipped: run.rowsSkipped,
    rowsRejected: run.rowsRejected,
    backordersFulfilled,
    error: run.error,
  };
}

/** Validates the rows and decides what to load. Reads only; saves nothing. */
async function planRows(db: PrismaClient, rows: SourceRow[], now: Date) {
  const [products, locations] = await Promise.all([
    db.product.findMany({ select: { id: true, sku: true } }),
    db.location.findMany({ select: { id: true, name: true, city: true } }),
  ]);
  const productBySku = new Map(products.map((p) => [p.sku.toUpperCase(), p.id]));

  const planned: Planned[] = [];
  const rejected: { row: SourceRow; reference: string; reason: string }[] = [];
  let skipped = 0;
  /** Stock as this batch changes it, so two sales in one batch can't both use the same units. */
  const runningStock = new Map<number, number>();
  const seen = new Set<string>();

  for (const row of rows) {
    const reference = typeof row.reference === 'string' && row.reference.trim() ? row.reference.trim() : '(none)';
    const reject = (reason: string) => rejected.push({ row, reference, reason });

    const parsed = rowSchema.safeParse(row);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      reject(`${issue.path.join('.') || 'row'}: ${issue.message}`);
      continue;
    }
    const r = parsed.data;
    const productId = productBySku.get(r.sku.toUpperCase());
    if (productId === undefined) {
      reject(`Unknown SKU ${r.sku}`);
      continue;
    }
    const location = matchLocation(r.location, locations);
    if (!location) {
      reject(`Unknown location "${r.location}"`);
      continue;
    }
    if (r.type === 'Inbound' && r.quantity < 0) {
      reject('A delivery (Inbound) must add stock: quantity must be positive');
      continue;
    }
    if (r.type === 'Outbound' && r.quantity > 0) {
      reject('A sale (Outbound) must take stock away: quantity must be negative');
      continue;
    }
    const timestamp = new Date(r.timestamp);
    if (timestamp.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) {
      reject('Timestamp is in the future');
      continue;
    }

    const key = `${r.reference}|${productId}|${location.id}`;
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    const already = await db.stockMovement.findFirst({
      where: { reference: r.reference, productId, locationId: location.id },
      select: { id: true },
    });
    if (already) {
      skipped++;
      continue;
    }

    const item = await db.inventoryItem.findUnique({
      where: { productId_locationId: { productId, locationId: location.id } },
      select: { id: true, quantityOnHand: true },
    });
    if (!item) {
      reject(`${r.sku} is not stocked at ${location.name}`);
      continue;
    }
    const before = runningStock.get(item.id) ?? item.quantityOnHand;
    if (before + r.quantity < 0) {
      reject(`Stock would go below zero (${before} on hand, change ${r.quantity})`);
      continue;
    }
    runningStock.set(item.id, before + r.quantity);
    planned.push({
      row,
      reference: r.reference,
      productId,
      locationId: location.id,
      inventoryItemId: item.id,
      type: r.type,
      quantity: r.quantity,
      timestamp,
    });
  }
  return { planned, rejected, skipped };
}

// ─── Reading the log ────────────────────────────────────────────

export async function listSyncRuns(db: PrismaClient, page: number, pageSize: number) {
  const [total, runs] = await Promise.all([
    db.syncRun.count(),
    db.syncRun.findMany({ orderBy: { id: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    runs: runs.map((r) => ({
      id: r.id,
      source: r.source,
      status: r.status,
      startedAt: r.startedAt.toISOString(),
      finishedAt: r.finishedAt?.toISOString() ?? null,
      rowsRead: r.rowsRead,
      rowsApplied: r.rowsApplied,
      rowsSkipped: r.rowsSkipped,
      rowsRejected: r.rowsRejected,
      error: r.error,
    })),
  };
}

export async function listSyncRejections(db: PrismaClient, page: number, pageSize: number, runId?: number) {
  const where = runId === undefined ? {} : { runId };
  const [total, rows] = await Promise.all([
    db.syncRejection.count({ where }),
    db.syncRejection.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    rejections: rows.map((r) => ({
      id: r.id,
      runId: r.runId,
      reference: r.reference,
      row: r.rowJson,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** The newest successful run's finish time, or null when none has succeeded yet. */
export async function lastSuccessfulSyncAt(db: PrismaClient): Promise<Date | null> {
  const run = await db.syncRun.findFirst({
    where: { status: 'Succeeded' },
    orderBy: { finishedAt: 'desc' },
    select: { finishedAt: true },
  });
  return run?.finishedAt ?? null;
}
