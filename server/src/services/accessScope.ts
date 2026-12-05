/**
 * services/accessScope.ts
 * Role-based data access rules, in one place:
 *   - Managers only ever see THEIR location. If they ask for another one, it's a 403.
 *     If they don't ask for any, they get their own location anyway.
 *   - Planners and Operations Heads see every location, or the one they pick in the
 *     location switcher.
 *   - Only Planners and Operations Heads may resolve alerts.
 *
 * Every route that reads stock data passes the requested locationId through
 * resolveLocationScope() BEFORE querying, so a Manager can never read another location's data,
 * even by editing the URL.
 */
import type { Role } from '../domain/constants';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';

/**
 * Returns the locationId to filter by, or `undefined` meaning "all locations".
 */
export function resolveLocationScope(
  user: AuthUser,
  requestedLocationId?: number,
): number | undefined {
  if (user.role === 'Manager') {
    if (user.locationId === null) {
      throw AppError.forbidden('Your manager account has no location assigned');
    }
    if (requestedLocationId !== undefined && requestedLocationId !== user.locationId) {
      throw AppError.forbidden('Managers can only view their own location');
    }
    return user.locationId;
  }
  return requestedLocationId;
}

export function canResolveAlerts(role: Role): boolean {
  return role === 'Planner' || role === 'OpsHead';
}
