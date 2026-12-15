/**
 * middleware/auth.ts
 * - requireAuth: rejects requests without a valid token (401), and otherwise puts the decoded
 *   user on `req.user`. The token may come from either place:
 *     1. an "Authorization: Bearer <token>" header (API clients, tests), or
 *     2. the httpOnly `ivd_token` cookie set at login (the browser app; JavaScript can't read
 *        it, so a cross-site script can't steal the session).
 *   The header wins when both are present.
 * - requireRole: rejects users whose role is not in the allowed list (403).
 * - getAuthUser: typed helper for handlers to read the current user.
 *
 * 401 means "we don't know who you are"; 403 means "we know, but you're not allowed".
 */
import type { Request, RequestHandler } from 'express';
import type { Role } from '../domain/constants';
import { AUTH_COOKIE_NAME, verifyToken } from '../services/authService';
import type { AuthUser } from '../types/auth';
import { AppError } from '../utils/AppError';

/** Reads one cookie from the raw Cookie header ("a=1; b=2"), without a cookie-parser dependency. */
export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return undefined;
}

/** The token from the Bearer header, else from the session cookie, else undefined. */
function tokenFrom(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length).trim();
  const cookie = readCookie(req, AUTH_COOKIE_NAME);
  return cookie || undefined;
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = tokenFrom(req);
  if (!token) {
    next(AppError.unauthorized('Please log in to continue'));
    return;
  }
  try {
    req.user = verifyToken(token);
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
