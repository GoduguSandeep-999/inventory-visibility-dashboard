/**
 * routes/dashboard.ts  (all roles; Managers are limited to their location)
 *   GET /api/dashboard/kpis?locationId=&region=         -> KPI cards + top 5 at-risk items
 *   GET /api/dashboard/trends?locationId=&region=&days= -> value trend (default 90 days, 7-180),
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
import { scopeQuery } from './schemas';

const trendsQuery = scopeQuery.extend({
  days: z.coerce.number().int().min(MIN_TREND_DAYS).max(MAX_TREND_DAYS).default(TREND_DAYS),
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
    const { locationId, region, days } = trendsQuery.parse(req.query);
    const scope = await applyRegion(resolveLocationScope(getAuthUser(req), locationId), region);
    res.json(await getTrends(scope, new Date(), days));
  }),
);
