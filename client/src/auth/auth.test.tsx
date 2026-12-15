/**
 * auth/auth.test.tsx
 * Cookie-based sessions on the client:
 *   - no remembered profile: protected pages wait for GET /auth/me, then show (cookie valid) or
 *     redirect to /login (no cookie), without an "expired" message
 *   - a remembered old-style { token, user } entry loses its token
 *   - sign-out calls POST /auth/logout and forgets the profile
 *   - a 401 from any call signs the user out
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router';
import { apiFetch } from '../lib/api';
import { jsonResponse, renderWithProviders } from '../test/render';
import { useAuth } from './AuthContext';
import { RequireAuth } from './RequireAuth';

const USER = { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null };

function Home() {
  const { user, logout } = useAuth();
  return (
    <div>
      <p>Hello {user?.name}</p>
      <button type="button" onClick={logout}>
        Sign out
      </button>
      <button type="button" onClick={() => void apiFetch('/inventory').catch(() => undefined)}>
        Load
      </button>
    </div>
  );
}

function renderApp() {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<p>Login screen</p>} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Home />
          </RequireAuth>
        }
      />
    </Routes>,
  );
}

describe('cookie session', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('restores the session from the cookie via /auth/me when nothing is remembered', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ user: USER }))));
    renderApp();
    expect(screen.getByText('Loading page…')).toBeInTheDocument(); // waits, no redirect yet
    expect(await screen.findByText('Hello Priya Sharma')).toBeInTheDocument();
    expect(window.localStorage.getItem('ivd.session')).not.toContain('token');
  });

  it('goes to the login page when there is no cookie session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Sign in' } }, 401))),
    );
    renderApp();
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument();
  });

  it('drops a token left in storage by an older version', async () => {
    window.localStorage.setItem('ivd.session', JSON.stringify({ token: 'secret-token', user: USER }));
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(jsonResponse({ user: USER })));
    vi.stubGlobal('fetch', fetchMock);
    renderApp();
    expect(screen.getByText('Hello Priya Sharma')).toBeInTheDocument(); // shown straight away
    expect(window.localStorage.getItem('ivd.session')).not.toContain('secret-token');
    await screen.findByText('Hello Priya Sharma');
    const headers = (fetchMock.mock.calls[0]?.[1]?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it('signs out through POST /auth/logout and forgets the profile', async () => {
    window.localStorage.setItem('ivd.session', JSON.stringify({ user: USER }));
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(url === '/api/auth/logout' ? jsonResponse({ ok: true }) : jsonResponse({ user: USER })),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderApp();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }));
    expect(window.localStorage.getItem('ivd.session')).toBeNull();
  });

  it('signs out when any request comes back 401', async () => {
    window.localStorage.setItem('ivd.session', JSON.stringify({ user: USER }));
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.startsWith('/api/inventory')
            ? jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }, 401)
            : jsonResponse({ user: USER }),
        ),
      ),
    );
    renderApp();
    await userEvent.click(screen.getByRole('button', { name: 'Load' }));
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(await screen.findByText(/session has expired/)).toBeInTheDocument();
  });
});
