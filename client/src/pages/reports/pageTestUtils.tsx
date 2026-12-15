/**
 * pages/reports/pageTestUtils.tsx
 * Test helper for the v1.4 pages: signs a user in (remembered profile; the session cookie is
 * the server's job), fakes fetch per URL, and renders a page inside LocationScopeProvider.
 * Not a test file itself.
 */
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import type { Role } from '../../lib/types';
import { LocationScopeProvider } from '../../state/LocationScope';
import { jsonResponse, renderWithProviders } from '../../test/render';

export type Handler = (url: string, init?: RequestInit) => Response | undefined;

export function testUser(role: Role) {
  return { id: 9, name: 'Test User', email: 't@x', role, locationId: role === 'Manager' ? 3 : null };
}

/** Renders `ui` signed in as `role`. `handler` answers API calls; unknown URLs get sensible defaults. */
export function renderPage(ui: ReactElement, role: Role, handler: Handler, route = '/') {
  const user = testUser(role);
  window.localStorage.setItem('ivd.session', JSON.stringify({ user }));
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const answer = handler(url, init);
    if (answer) return Promise.resolve(answer);
    if (url.startsWith('/api/auth/me')) return Promise.resolve(jsonResponse({ user }));
    if (url.startsWith('/api/locations')) {
      return Promise.resolve(
        jsonResponse([
          { id: 1, name: 'Mumbai Central Warehouse', type: 'Warehouse', city: 'Mumbai', region: 'West' },
          { id: 3, name: 'Bengaluru Indiranagar Store', type: 'Store', city: 'Bengaluru', region: 'South' },
        ]),
      );
    }
    if (url.startsWith('/api/categories')) return Promise.resolve(jsonResponse(['Grocery', 'Electronics']));
    return Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  const view = renderWithProviders(<LocationScopeProvider>{ui}</LocationScopeProvider>, { route });
  return { fetchMock, ...view };
}

/** Calls to a path (ignoring the query string). */
export function callsTo(fetchMock: ReturnType<typeof vi.fn>, path: string) {
  return fetchMock.mock.calls.filter(([url]) => String(url).split('?')[0] === `/api${path}`);
}

export { jsonResponse };
