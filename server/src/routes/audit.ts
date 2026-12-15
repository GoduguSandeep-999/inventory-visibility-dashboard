/**
 * routes/audit.ts  (Planner and OpsHead only; Managers get 403)
 *   GET /api/audit?action=&page=&pageSize=25   the activity log, newest first
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser } from '../middleware/auth';
import { AUDIT_ACTIONS, listAudit } from '../services/auditService';
import { assertMayAct } from '../services/transferService';
import { asyncHandler } from '../utils/asyncHandler';

const auditQuery = z.object({
  action: z.enum(AUDIT_ACTIONS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const auditRouter = Router();

auditRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    assertMayAct(getAuthUser(req), 'view the activity log');
    res.json(await listAudit(auditQuery.parse(req.query)));
  }),
);
