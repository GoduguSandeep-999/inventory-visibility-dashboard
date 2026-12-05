/**
 * routes/auth.ts
 *   POST /api/auth/login  (public)  { email, password } -> { token, user }
 *   GET  /api/auth/me     (any role) -> { user }   (lets the client restore a session)
 */
import { Router } from 'express';
import { z } from 'zod';
import { getAuthUser, requireAuth } from '../middleware/auth';
import { login } from '../services/authService';
import { asyncHandler } from '../utils/asyncHandler';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required').max(200),
});

export const authRouter = Router();

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    res.json(await login(email, password));
  }),
);

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: getAuthUser(req) });
});
