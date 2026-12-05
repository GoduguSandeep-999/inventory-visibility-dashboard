/**
 * routes/alerts.ts
 *   GET   /api/alerts?locationId=&status=&severity=&type=   (all roles, location-scoped)
 *   PATCH /api/alerts/:id  { status: "Acknowledged" | "Resolved" }
 *         Acknowledge: all roles (Managers only at their location)
 *         Resolve:     Planner and OpsHead only (enforced in alertService)
 */
import { Router } from 'express';
import { z } from 'zod';
import { ALERT_SEVERITIES, ALERT_STATUSES, ALERT_TYPES } from '../domain/constants';
import { getAuthUser } from '../middleware/auth';
import { resolveLocationScope } from '../services/accessScope';
import { listAlerts, updateAlertStatus } from '../services/alertService';
import { asyncHandler } from '../utils/asyncHandler';
import { idParam } from './schemas';

const listQuery = z.object({
  locationId: z.coerce.number().int().positive().optional(),
  status: z.enum(ALERT_STATUSES).optional(),
  severity: z.enum(ALERT_SEVERITIES).optional(),
  type: z.enum(ALERT_TYPES).optional(),
});

const updateBody = z.object({
  status: z.enum(['Acknowledged', 'Resolved']),
});

export const alertsRouter = Router();

alertsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const filters = listQuery.parse(req.query);
    const locationId = resolveLocationScope(getAuthUser(req), filters.locationId);
    res.json(await listAlerts({ ...filters, locationId }));
  }),
);

alertsRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { status } = updateBody.parse(req.body);
    res.json(await updateAlertStatus(id, getAuthUser(req), status));
  }),
);
