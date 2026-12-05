/**
 * routes/products.ts  (all roles; Managers see only their location's stock of the product)
 *   GET /api/products/:id                    -> product, totals, stock per location
 *   GET /api/products/:id/movements?days=90  -> daily movement chart + recent movements
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { getProductDetail, getProductMovements } from '../services/productService';
import { asyncHandler } from '../utils/asyncHandler';
import { idParam, locationQuery } from './schemas';

const movementsQuery = locationQuery.extend({
  days: z.coerce.number().int().min(7).max(90).default(90),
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
    const { locationId, days } = movementsQuery.parse(req.query);
    res.json(await getProductMovements(id, resolveLocationScope(getAuthUser(req), locationId), days));
  }),
);
