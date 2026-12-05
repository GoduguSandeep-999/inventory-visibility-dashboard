/**
 * utils/asyncHandler.ts
 * Express 4 does not catch errors thrown inside `async` route handlers: a rejected
 * promise would leave the request hanging. This wrapper catches the rejection and
 * passes it to `next()`, so the central error handler always sends a proper response.
 *
 * Usage: router.get('/x', asyncHandler(async (req, res) => { ... }))
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}
