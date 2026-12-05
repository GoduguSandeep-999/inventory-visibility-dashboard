/**
 * routes/reference.ts  (all roles)
 *   GET /api/locations   -> locations the user may see (a Manager gets only theirs)
 *   GET /api/categories  -> product category names, for filter dropdowns
 */
import { Router } from 'express';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { listCategories, listLocations } from '../services/referenceService';
import { asyncHandler } from '../utils/asyncHandler';

export const referenceRouter = Router();

referenceRouter.get(
  '/locations',
  asyncHandler(async (req, res) => {
    res.json(await listLocations(resolveLocationScope(getAuthUser(req))));
  }),
);

referenceRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    res.json(await listCategories());
  }),
);
