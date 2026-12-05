/**
 * types/express.d.ts
 * Tells TypeScript that Express requests can carry a `user` property (set by requireAuth).
 * This is "declaration merging": we add a field to Express's own Request type
 * instead of casting, so `req.user` is fully typed everywhere.
 */
import type { AuthUser } from './auth';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
