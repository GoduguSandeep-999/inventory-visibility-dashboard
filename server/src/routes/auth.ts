/**
 * routes/auth.ts
 *   POST /api/auth/login   (public)  { email, password } -> { token, user }
 *                          and sets the httpOnly `ivd_token` session cookie for the browser
 *   POST /api/auth/logout  (public)  clears the session cookie -> { ok: true }
 *   GET  /api/auth/me      (any role) -> { user }   (lets the client restore a session)
 *
 * Logout is public on purpose: an expired session must still be able to clear its cookie.
 */
import { Router, type CookieOptions } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { getAuthUser, requireAuth } from '../middleware/auth';
import { AUTH_COOKIE_MAX_AGE_MS, AUTH_COOKIE_NAME, login } from '../services/authService';
import { asyncHandler } from '../utils/asyncHandler';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required').max(200),
});

/**
 * httpOnly: JavaScript can't read it. SameSite=Strict: never sent on requests from other sites.
 * Path=/api: only sent to the API. Secure (HTTPS only) in production.
 */
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  path: '/api',
  secure: env.NODE_ENV === 'production',
};

export const authRouter = Router();

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const result = await login(email, password);
    res.cookie(AUTH_COOKIE_NAME, result.token, { ...cookieOptions, maxAge: AUTH_COOKIE_MAX_AGE_MS });
    res.json(result);
  }),
);

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: getAuthUser(req) });
});
