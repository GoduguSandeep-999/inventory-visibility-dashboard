/**
 * routes/dashboard.ts  (all roles; Managers are limited to their location)
 *   GET /api/dashboard/kpis?locationId=&region=         -> KPI cards + top 5 at-risk items
 *   GET /api/dashboard/trends?locationId=&region=&days= -> value trend (default 90 days, 7-180),
 *       or &from=YYYY-MM-DD&to=YYYY-MM-DD for a custom range (Phase 2; up to 180 days back),
 *                                                          health by category, stock by location
 *
 * Routes stay thin: validate input -> apply role scope (+ region) -> call a service -> send JSON.
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { getKpis, getTrends, MAX_TREND_DAYS, MIN_TREND_DAYS, TREND_DAYS } from '../services/dashboardService';
import { applyRegion } from '../services/referenceService';
import { asyncHandler } from '../utils/asyncHandler';
import { rangeQueryFields, resolveDateRange } from '../utils/dateRange';
import { scopeQuery } from './schemas';

const trendsQuery = scopeQuery.extend({
  days: z.coerce.number().int().min(MIN_TREND_DAYS).max(MAX_TREND_DAYS).default(TREND_DAYS),
  ...rangeQueryFields,
});

export const dashboardRouter = Router();

dashboardRouter.get(
  '/kpis',
  asyncHandler(async (req, res) => {
    const { locationId, region } = scopeQuery.parse(req.query);
    const scope = await applyRegion(resolveLocationScope(getAuthUser(req), locationId), region);
    res.json(await getKpis(scope));
  }),
);

dashboardRouter.get(
  '/trends',
  asyncHandler(async (req, res) => {
    const { locationId, region, days, from, to } = trendsQuery.parse(req.query);
    const now = new Date();
    const range = resolveDateRange({ days, from, to }, now, MAX_TREND_DAYS);
    const scope = await applyRegion(resolveLocationScope(getAuthUser(req), locationId), region);
    res.json(await getTrends(scope, now, range.custom ? range : days));
  }),
);
