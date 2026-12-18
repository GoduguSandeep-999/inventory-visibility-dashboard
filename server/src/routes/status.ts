/**
 * routes/status.ts  (all roles)
 *   GET /api/status/freshness -> when the stock data last changed:
 *     lastMovementAt      newest stock movement (sale, delivery, transfer, adjustment)
 *     lastImportAt        newest stock file import (from the audit trail)
 *     lastUpdatedAt       the later of the two
 *     minutesSinceUpdate  whole minutes since lastUpdatedAt
 *     stale               true when nothing changed for more than 24 hours
 *   and, for the ERP/WMS data sync (Phase 2):
 *     syncEnabled         false when SYNC_SOURCE=off (the demo default)
 *     lastSyncAt          when the newest successful sync run finished
 *     minutesSinceSync    whole minutes since lastSyncAt
 *     syncStaleAfterMinutes, syncStale   true when the sync is on and its last success is older
 *                         than SYNC_STALE_AFTER_MINUTES (30 by default): every page shows a banner
 * The header shows this so users know whether they can trust the numbers.
 */
import { Router } from 'express';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { lastSuccessfulSyncAt } from '../services/sync/syncService';
import { asyncHandler } from '../utils/asyncHandler';

/** Data older than this is flagged as stale. */
export const STALE_AFTER_HOURS = 24;

export const statusRouter = Router();

statusRouter.get(
  '/freshness',
  asyncHandler(async (_req, res) => {
    const [movement, lastImport, lastSync] = await Promise.all([
      prisma.stockMovement.aggregate({ _max: { timestamp: true } }),
      prisma.auditLog.findFirst({
        where: { action: 'import.stock' },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      lastSuccessfulSyncAt(prisma),
    ]);
    const lastMovementAt = movement._max.timestamp ?? null;
    const lastImportAt = lastImport?.createdAt ?? null;
    const candidates = [lastMovementAt, lastImportAt].filter((d): d is Date => d !== null);
    const lastUpdatedAt = candidates.length > 0 ? new Date(Math.max(...candidates.map((d) => d.getTime()))) : null;
    const minutesSinceUpdate =
      lastUpdatedAt === null ? null : Math.max(0, Math.floor((Date.now() - lastUpdatedAt.getTime()) / 60_000));

    const syncEnabled = env.SYNC_SOURCE !== 'off';
    const minutesSinceSync =
      lastSync === null ? null : Math.max(0, Math.floor((Date.now() - lastSync.getTime()) / 60_000));

    res.json({
      lastMovementAt: lastMovementAt?.toISOString() ?? null,
      lastImportAt: lastImportAt?.toISOString() ?? null,
      lastUpdatedAt: lastUpdatedAt?.toISOString() ?? null,
      minutesSinceUpdate,
      stale: minutesSinceUpdate === null || minutesSinceUpdate > STALE_AFTER_HOURS * 60,
      syncEnabled,
      lastSyncAt: lastSync?.toISOString() ?? null,
      minutesSinceSync,
      syncStaleAfterMinutes: env.SYNC_STALE_AFTER_MINUTES,
      syncStale: syncEnabled && (minutesSinceSync === null || minutesSinceSync > env.SYNC_STALE_AFTER_MINUTES),
    });
  }),
);
