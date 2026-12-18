/**
 * routes/sync.ts  (Planner and OpsHead only; Managers get 403)
 *   GET  /api/sync/status                          is the sync on, which source, how often
 *   GET  /api/sync/runs?page=&pageSize=20          run history, newest first
 *   GET  /api/sync/rejections?runId=&page=&pageSize=20   source rows the sync refused, and why
 *   POST /api/sync/run                             run a sync now (409 when switched off or busy)
 */
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { getAuthUser } from '../middleware/auth';
import { recordAudit } from '../services/auditService';
import { configuredSource } from '../services/sync/sources';
import { isSyncRunning, lastSuccessfulSyncAt, listSyncRejections, listSyncRuns, runSync } from '../services/sync/syncService';
import { assertMayAct } from '../services/transferService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const rejectionsQuery = pageQuery.extend({ runId: z.coerce.number().int().positive().optional() });

export const syncRouter = Router();

syncRouter.use((req, _res, next) => {
  try {
    assertMayAct(getAuthUser(req), 'manage the data sync');
    next();
  } catch (error) {
    next(error);
  }
});

syncRouter.get(
  '/status',
  asyncHandler(async (_req, res) => {
    const last = await lastSuccessfulSyncAt(prisma);
    res.json({
      enabled: env.SYNC_SOURCE !== 'off',
      source: env.SYNC_SOURCE,
      intervalMinutes: env.SYNC_INTERVAL_MINUTES,
      staleAfterMinutes: env.SYNC_STALE_AFTER_MINUTES,
      running: isSyncRunning(),
      lastSuccessAt: last?.toISOString() ?? null,
    });
  }),
);

syncRouter.get(
  '/runs',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = pageQuery.parse(req.query);
    res.json(await listSyncRuns(prisma, page, pageSize));
  }),
);

syncRouter.get(
  '/rejections',
  asyncHandler(async (req, res) => {
    const { page, pageSize, runId } = rejectionsQuery.parse(req.query);
    res.json(await listSyncRejections(prisma, page, pageSize, runId));
  }),
);

syncRouter.post(
  '/run',
  asyncHandler(async (req, res) => {
    const source = configuredSource();
    if (!source) throw AppError.conflict('The data sync is switched off (SYNC_SOURCE=off)');
    if (isSyncRunning()) throw AppError.conflict('A sync is already running. Try again in a minute.');
    const result = await runSync(prisma, source);
    await recordAudit(getAuthUser(req), {
      action: 'sync.run',
      entityType: 'SyncRun',
      entityId: result.id,
      summary:
        result.status === 'Succeeded'
          ? `Ran the data sync: ${result.rowsApplied} rows loaded, ${result.rowsRejected} rejected`
          : `Ran the data sync: failed (${result.error ?? 'unknown error'})`,
      details: { ...result },
    });
    res.json(result);
  }),
);
