/**
 * routes/analytics.ts  (all roles; Managers are limited to their location)
 *   GET /api/analytics/aging?locationId=&region= -> stock ageing: DIO, tied-up value, cover buckets, slow movers
 *   GET /api/analytics/regions?locationId=       -> value, units and status counts per region
 */
import { Router } from 'express';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { getAgingReport, getRegionSummary } from '../services/analyticsService';
import { applyRegion } from '../services/referenceService';
import { asyncHandler } from '../utils/asyncHandler';
import { locationQuery, scopeQuery } from './schemas';

export const analyticsRouter = Router();

analyticsRouter.get(
  '/aging',
  asyncHandler(async (req, res) => {
    const { locationId, region } = scopeQuery.parse(req.query);
    const scope = await applyRegion(resolveLocationScope(getAuthUser(req), locationId), region);
    res.json(await getAgingReport(scope));
  }),
);

analyticsRouter.get(
  '/regions',
  asyncHandler(async (req, res) => {
    const { locationId } = locationQuery.parse(req.query);
    res.json(await getRegionSummary(resolveLocationScope(getAuthUser(req), locationId)));
  }),
);
