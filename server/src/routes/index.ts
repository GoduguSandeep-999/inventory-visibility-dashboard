/**
 * routes/index.ts
 * Mounts every feature router under /api. The ORDER matters:
 *   1. /auth is mounted first, so POST /auth/login works without a token.
 *   2. requireAuth then guards EVERYTHING mounted after it. A new router added below is
 *      protected automatically; you can't forget to add auth.
 *   3. requireRole lists the roles allowed to use the API at all. Finer rules (location scope,
 *      who may resolve alerts) live in services/accessScope.ts.
 */
import { Router } from 'express';
import { ROLES } from '../domain/constants';
import { requireAuth, requireRole } from '../middleware/auth';
import { aiRouter } from './ai';
import { alertsRouter } from './alerts';
import { authRouter } from './auth';
import { dashboardRouter } from './dashboard';
import { inventoryRouter } from './inventory';
import { productsRouter } from './products';
import { referenceRouter } from './reference';

export function createApiRouter(): Router {
  const api = Router();

  api.use('/auth', authRouter);

  api.use(requireAuth, requireRole(...ROLES));
  api.use('/dashboard', dashboardRouter);
  api.use('/inventory', inventoryRouter);
  api.use('/products', productsRouter);
  api.use('/alerts', alertsRouter);
  api.use('/ai', aiRouter);
  api.use('/', referenceRouter);

  return api;
}
