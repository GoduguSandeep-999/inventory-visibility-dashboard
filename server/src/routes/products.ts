/**
 * routes/products.ts  (all roles; Managers see only their location's stock of the product)
 *   GET /api/products/:id                    -> product, totals, stock per location
 *   GET /api/products/:id/movements?days=90  -> daily movement chart + recent movements
 *       or ?from=YYYY-MM-DD&to=YYYY-MM-DD for a custom range within the 90-day history (Phase 2)
 *   GET /api/products/:id/forecast?locationId= -> 28-day demand forecast + suggested stock levels
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { getProductForecast } from '../services/forecastService';
import { getProductDetail, getProductMovements } from '../services/productService';
import { asyncHandler } from '../utils/asyncHandler';
import { rangeQueryFields, resolveDateRange } from '../utils/dateRange';
import { idParam, locationQuery } from './schemas';

/** Movement history kept for the product charts. */
const MOVEMENT_HISTORY_DAYS = 90;

const movementsQuery = locationQuery.extend({
  days: z.coerce.number().int().min(7).max(MOVEMENT_HISTORY_DAYS).default(MOVEMENT_HISTORY_DAYS),
  ...rangeQueryFields,
});

export const productsRouter = Router();

productsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { locationId } = locationQuery.parse(req.query);
    res.json(await getProductDetail(id, resolveLocationScope(getAuthUser(req), locationId)));
  }),
);

productsRouter.get(
  '/:id/movements',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { locationId, days, from, to } = movementsQuery.parse(req.query);
    const now = new Date();
    const range = resolveDateRange({ days, from, to }, now, MOVEMENT_HISTORY_DAYS);
    res.json(await getProductMovements(id, resolveLocationScope(getAuthUser(req), locationId), range.custom ? range : days, now));
  }),
);

productsRouter.get(
  '/:id/forecast',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { locationId } = locationQuery.parse(req.query);
    res.json(await getProductForecast(id, resolveLocationScope(getAuthUser(req), locationId)));
  }),
);
