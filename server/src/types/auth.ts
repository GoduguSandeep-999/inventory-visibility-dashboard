/**
 * types/auth.ts
 * The logged-in user as the server sees it. It is decoded from the JWT on every request
 * and attached to `req.user` by the requireAuth middleware.
 * It never contains the password hash.
 */
import type { Role } from '../domain/constants';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  /** Set for Managers (the one location they may see); null for Planner and OpsHead. */
  locationId: number | null;
}
