/**
 * routes/transfers.ts
 *   GET  /api/transfers/suggestions?locationId=&region=&limit=50
 *        All roles. Suggestions where the source OR the destination is in the user's scope
 *        (a Manager: their own store).
 *   POST /api/transfers  { productId, fromLocationId, toLocationId, quantity }
 *        Planner and OpsHead only (403 for Managers). Moves the stock in one transaction.
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser } from '../middleware/auth';
import {
  assertMayAct,
  createTransfer,
  listTransferSuggestions,
  REGIONS,
  resolveScopeLocationIds,
} from '../services/transferService';
import { asyncHandler } from '../utils/asyncHandler';

const suggestionsQuery = z.object({
  locationId: z.coerce.number().int().positive().optional(),
  region: z.enum(REGIONS).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});

const transferBody = z.object({
  productId: z.number().int().positive(),
  fromLocationId: z.number().int().positive(),
  toLocationId: z.number().int().positive(),
  quantity: z.number().int().positive().max(1_000_000),
});

export const transfersRouter = Router();

transfersRouter.get(
  '/suggestions',
  asyncHandler(async (req, res) => {
    const { limit, ...scope } = suggestionsQuery.parse(req.query);
    const locationIds = await resolveScopeLocationIds(getAuthUser(req), scope);
    res.json(await listTransferSuggestions(locationIds, limit));
  }),
);

transfersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const user = getAuthUser(req);
    assertMayAct(user, 'transfer stock');
    const body = transferBody.parse(req.body);
    res.status(201).json(await createTransfer(user, body));
  }),
);
