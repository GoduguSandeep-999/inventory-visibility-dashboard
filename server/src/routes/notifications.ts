/**
 * routes/notifications.ts  (Planner and OpsHead only; Managers get 403)
 *   GET  /api/notifications?page=&pageSize=20   sent / failed / outbox messages, newest first
 *   GET  /api/notifications/settings            which channels are set up (never the secrets)
 *   POST /api/notifications/test                sends a test message on every channel
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser } from '../middleware/auth';
import {
  getNotificationSettings,
  listNotifications,
  sendTestNotification,
} from '../services/notificationService';
import { assertMayAct } from '../services/transferService';
import { asyncHandler } from '../utils/asyncHandler';

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const notificationsRouter = Router();

// Every route here is for Planners and Ops Heads.
notificationsRouter.use((req, _res, next) => {
  try {
    assertMayAct(getAuthUser(req), 'manage notifications');
    next();
  } catch (error) {
    next(error);
  }
});

notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, pageSize } = listQuery.parse(req.query);
    res.json(await listNotifications(page, pageSize));
  }),
);

notificationsRouter.get('/settings', (_req, res) => {
  res.json(getNotificationSettings());
});

notificationsRouter.post(
  '/test',
  asyncHandler(async (req, res) => {
    res.json(await sendTestNotification(getAuthUser(req)));
  }),
);
