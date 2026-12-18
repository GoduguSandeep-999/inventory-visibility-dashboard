/**
 * routes/backorders.ts  (all roles; Managers see only their location)
 *   GET  /api/backorders?locationId=&region=&status=&productId=&page=&pageSize=
 *   POST /api/backorders/:id/fulfil     Planner and OpsHead only; 409 when stock doesn't cover it
 */
import { Router } from 'express';
import { z } from 'zod';
import { BACKORDER_STATUSES } from '../domain/constants';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { fulfilBackorder, listBackorders } from '../services/backorderService';
import { applyRegion } from '../services/referenceService';
import { assertMayAct } from '../services/transferService';
import { asyncHandler } from '../utils/asyncHandler';
import { idParam, scopeQuery } from './schemas';

const listQuery = scopeQuery.extend({
  status: z.enum(BACKORDER_STATUSES).optional(),
  productId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const backordersRouter = Router();

backordersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { locationId, region, ...filters } = listQuery.parse(req.query);
    const scope = await applyRegion(resolveLocationScope(getAuthUser(req), locationId), region);
    res.json(await listBackorders(scope, filters));
  }),
);

backordersRouter.post(
  '/:id/fulfil',
  asyncHandler(async (req, res) => {
    const user = getAuthUser(req);
    assertMayAct(user, 'fulfil backorders');
    const { id } = idParam.parse(req.params);
    res.json(await fulfilBackorder(user, id, resolveLocationScope(user, undefined)));
  }),
);
