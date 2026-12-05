/**
 * middleware/rateLimit.ts
 * A simple per-user limit (N requests per rolling minute) for the AI endpoints. A real LLM costs
 * money per call and has its own rate limits, so one user shouldn't be able to flood it.
 * In-memory is fine for a single server; several servers would need a shared store (e.g. Redis).
 */
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

export function perUserRateLimit(maxPerMinute: number): RequestHandler {
  const hits = new Map<number, number[]>();
  return (req, res, next) => {
    const userId = req.user?.id;
    if (userId === undefined) {
      next();
      return;
    }
    const now = Date.now();
    const recent = (hits.get(userId) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= maxPerMinute) {
      const retryAfter = Math.ceil((60_000 - (now - recent[0])) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      next(new AppError(429, 'RATE_LIMITED', `Too many AI requests. Please wait ${retryAfter} seconds and try again.`));
      return;
    }
    recent.push(now);
    hits.set(userId, recent);
    next();
  };
}
