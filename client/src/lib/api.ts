/**
 * lib/api.ts
 * The one place the client talks to the server.
 *   - Authentication rides on the httpOnly session cookie the server sets at login
 *     (`credentials: 'same-origin'`, so the browser sends it with every /api request and page
 *     scripts can never read it). As a fallback for the current tab only, the token returned by
 *     the login call is kept IN MEMORY and sent as "Authorization: Bearer <token>". It is never
 *     written to localStorage/sessionStorage, so a reload relies on the cookie alone.
 *   - Builds query strings, skipping empty filters (?search=&status= -> nothing).
 *   - Turns the server's { error: { code, message } } into a typed ApiError, so screens can
 *     show the server's friendly message.
 *   - On a 401 from any authenticated call (expired or invalid token), it calls the
 *     "unauthorized" handler registered by AuthProvider, which logs the user out.
 * Requests go to /api/...; in development Vite proxies them to the Express server.
 */
import type { ApiErrorBody } from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Called by AuthProvider when the user logs in or out (in-memory only, never persisted). */
export function setAuthToken(token: string | null): void {
  authToken = token;
}

/** Called by AuthProvider: what to do when the server says the token is no longer valid. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export function buildUrl(path: string, query?: QueryParams): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return `/api${path}${qs ? `?${qs}` : ''}`;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const error: unknown = value.error;
  return typeof error === 'object' && error !== null && 'message' in error && 'code' in error;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
  /** false for the login call: a 401 there means "wrong password", not "session expired". */
  auth?: boolean;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (authToken && options.auth !== false) headers.Authorization = `Bearer ${authToken}`;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      credentials: 'same-origin', // send the httpOnly session cookie
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check that it is running.');
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const apiError = isApiErrorBody(body)
      ? new ApiError(response.status, body.error.code, body.error.message)
      : new ApiError(response.status, 'HTTP_ERROR', `Request failed (${response.status})`);
    if (response.status === 401 && options.auth !== false) onUnauthorized?.();
    throw apiError;
  }
  return response;
}

/** JSON request. `T` is the expected response shape (see lib/types.ts). */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  return (await response.json()) as T;
}

/** Download a file (e.g. the CSV export) with the session cookie, then save it in the browser. */
export async function apiDownload(path: string, query: QueryParams, fallbackName: string): Promise<void> {
  const response = await send(path, { query, auth: true });
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
