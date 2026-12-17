/**
 * pages/reports/pageTestUtils.tsx
 * Test helper for the v1.4 pages: signs a user in (remembered profile; the session cookie is
 * the server's job), fakes fetch per URL, and renders a page inside LocationScopeProvider.
 * Not a test file itself.
 */
import axe from 'axe-core';
import type { ReactElement } from 'react';
import { expect, vi } from 'vitest';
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

/**
 * Runs axe-core (the automated accessibility checker) on what is on screen and fails on any
 * violation. Colour contrast and landmark rules are off, as in test/a11y.test.tsx: jsdom has
 * no real colours or page layout (contrast is checked in a real browser).
 */
export async function expectAccessible(root: Element = document.body) {
  const result = await axe.run(root, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)).toEqual([]);
}

export { jsonResponse };
