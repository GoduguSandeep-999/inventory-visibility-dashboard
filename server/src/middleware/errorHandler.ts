/**
 * middleware/errorHandler.ts
 * The last stop for every request that fails. It guarantees that every error
 * response uses the same JSON format and the right HTTP status code:
 *   - AppError   -> its own status and code (e.g. 404 NOT_FOUND)
 *   - ZodError   -> 400 VALIDATION_ERROR, listing which fields were invalid
 *   - bad JSON   -> 400 VALIDATION_ERROR
 *   - anything else -> 500 INTERNAL_ERROR (details are logged, not sent to the client)
 */
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

/** Catches requests that matched no route. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route ${req.method} ${req.path} not found`));
};

/** Express recognises an error handler by its 4 parameters, so `_next` must stay. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  if (err instanceof ZodError) {
    // Turn Zod's detailed issues into one readable sentence, e.g. "page: Expected number".
    const message = err.issues
      .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
      .join('; ');
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message } });
    return;
  }

  // express.json() throws a SyntaxError with type 'entity.parse.failed' on malformed JSON.
  if (err instanceof SyntaxError && 'type' in err && err.type === 'entity.parse.failed') {
    res
      .status(400)
      .json({ error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON' } });
    return;
  }

  console.error('[unhandled error]', err);
  res
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side' } });
};
