/**
 * routes/dashboard.ts  (all roles; Managers are limited to their location)
 *   GET /api/dashboard/kpis?locationId=   -> KPI cards + top 5 at-risk items
 *   GET /api/dashboard/trends?locationId= -> 90-day value trend, health by category, stock by location
 *
 * Routes stay thin: validate input -> apply role scope -> call a service -> send JSON.
 */
import { Router } from 'express';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { getKpis, getTrends } from '../services/dashboardService';
import { asyncHandler } from '../utils/asyncHandler';
import { locationQuery } from './schemas';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/kpis',
  asyncHandler(async (req, res) => {
    const { locationId } = locationQuery.parse(req.query);
    res.json(await getKpis(resolveLocationScope(getAuthUser(req), locationId)));
  }),
);

dashboardRouter.get(
  '/trends',
  asyncHandler(async (req, res) => {
    const { locationId } = locationQuery.parse(req.query);
    res.json(await getTrends(resolveLocationScope(getAuthUser(req), locationId)));
  }),
);
