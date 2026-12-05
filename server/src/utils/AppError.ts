/**
 * utils/AppError.ts
 * One error class for every "expected" failure (bad input, not logged in, not allowed,
 * not found). Code anywhere in the server can `throw new AppError(...)`, and the
 * central error handler turns it into the standard JSON shape:
 *   { "error": { "code": "NOT_FOUND", "message": "Product not found" } }
 */

/** Machine-readable error codes. The client can switch on these. */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }

  // Small factory helpers keep route code short and the status codes consistent.
  static badRequest(message: string): AppError {
    return new AppError(400, 'VALIDATION_ERROR', message);
  }
  static unauthorized(message = 'Authentication required'): AppError {
    return new AppError(401, 'UNAUTHORIZED', message);
  }
  static forbidden(message = 'You do not have permission to do this'): AppError {
    return new AppError(403, 'FORBIDDEN', message);
  }
  static notFound(message = 'Resource not found'): AppError {
    return new AppError(404, 'NOT_FOUND', message);
  }
  static conflict(message: string): AppError {
    return new AppError(409, 'CONFLICT', message);
  }
}
