/**
 * middleware/auth.ts
 * - requireAuth: rejects requests without a valid "Authorization: Bearer <token>" header
 *   (401), and otherwise puts the decoded user on `req.user`.
 * - requireRole: rejects users whose role is not in the allowed list (403).
 * - getAuthUser: typed helper for handlers to read the current user.
 *
 * 401 means "we don't know who you are"; 403 means "we know, but you're not allowed".
 */
import type { Request, RequestHandler } from 'express';
import type { Role } from '../domain/constants';
import { verifyToken } from '../services/authService';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(AppError.unauthorized('Please log in to continue'));
    return;
  }
  try {
    req.user = verifyToken(header.slice('Bearer '.length).trim());
    next();
  } catch (error) {
    next(error);
  }
};

export function requireRole(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(AppError.unauthorized());
    } else if (!allowed.includes(req.user.role)) {
      next(AppError.forbidden());
    } else {
      next();
    }
  };
}

/** The current user. Only call this behind requireAuth. */
export function getAuthUser(req: Request): AuthUser {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
}
