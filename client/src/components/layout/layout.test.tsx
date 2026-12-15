/**
 * components/layout/layout.test.tsx
 * The app shell: the logo links to Home everywhere, the menu is grouped and filtered by role,
 * and the top bar offers the region filter (not to Managers) and shows data freshness.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Location, User } from '../../lib/types';
import { LocationScopeProvider } from '../../state/LocationScope';
import { jsonResponse, renderWithProviders } from '../../test/render';
import { HOME_LINK_LABEL } from './Logo';
import { navItemsFor } from './navigation';
import { MobileDrawer, Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

const PLANNER: User = { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null };
const MANAGER: User = { id: 2, name: 'Arjun Rao', email: 'a@x', role: 'Manager', locationId: 2 };

const LOCATIONS: Location[] = [
  { id: 1, name: 'Delhi North Warehouse', type: 'Warehouse', city: 'Delhi', region: 'North' },
  { id: 2, name: 'Chennai T. Nagar Store', type: 'Store', city: 'Chennai', region: 'South' },
];

function signIn(user: User, { stale = false } = {}) {
  window.localStorage.setItem('ivd.session', JSON.stringify({ token: 't', user }));
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url.startsWith('/api/locations')) return Promise.resolve(jsonResponse(user.role === 'Manager' ? [LOCATIONS[1]] : LOCATIONS));
      if (url.startsWith('/api/alerts')) {
        return Promise.resolve(jsonResponse({ summary: { open: 3, acknowledged: 0, resolved: 0, high: 1, medium: 1, low: 1 }, alerts: [] }));
      }
      if (url.startsWith('/api/status/freshness')) {
        const at = new Date(Date.now() - (stale ? 30 * 3_600_000 : 5 * 60_000)).toISOString();
        return Promise.resolve(jsonResponse({ lastMovementAt: at, lastImportAt: null, lastUpdatedAt: at, minutesSinceUpdate: stale ? 1800 : 5, stale }));
      }
      return Promise.resolve(jsonResponse({ user }));
    }),
  );
}

function renderShell(route = '/inventory') {
  return renderWithProviders(
    <LocationScopeProvider>
      <Sidebar collapsed={false} onToggle={() => undefined} />
      <TopBar onOpenMenu={() => undefined} />
    </LocationScopeProvider>,
    { route },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('navigation', () => {
  it('hides admin items from Managers', () => {
    expect(navItemsFor('Manager').map((i) => i.to)).not.toContain('/import');
    expect(navItemsFor('Planner').map((i) => i.to)).toContain('/activity');
  });
});

describe('app shell', () => {
  it('links the logo to Home in the sidebar and the top bar', () => {
    signIn(PLANNER);
    renderShell();
    const links = screen.getAllByRole('link', { name: HOME_LINK_LABEL });
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) expect(link).toHaveAttribute('href', '/');
  });

  it('links the logo to Home when the sidebar is collapsed', () => {
    signIn(PLANNER);
    renderWithProviders(
      <LocationScopeProvider>
        <Sidebar collapsed onToggle={() => undefined} />
      </LocationScopeProvider>,
    );
    expect(screen.getByRole('link', { name: HOME_LINK_LABEL })).toHaveAttribute('href', '/');
  });

  it('groups the menu and shows the admin group to Planners', async () => {
    signIn(PLANNER);
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('list', { name: 'Overview' })).toBeInTheDocument();
    expect(within(nav).getByRole('list', { name: 'Act' })).toBeInTheDocument();
    const admin = within(nav).getByRole('list', { name: 'Admin' });
    expect(within(admin).getByRole('link', { name: 'Activity log' })).toBeInTheDocument();
    expect(await within(nav).findByText(', 3 open alerts')).toBeInTheDocument();
  });

  it('hides the admin group and the region filter from Managers', async () => {
    signIn(MANAGER);
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByRole('list', { name: 'Admin' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Import stock' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Region' })).not.toBeInTheDocument();
    expect(await screen.findByText('Chennai T. Nagar Store')).toBeInTheDocument();
  });

  it('filters locations by the chosen region', async () => {
    signIn(PLANNER);
    renderShell();
    const location = screen.getByRole('combobox', { name: 'Location' });
    await within(location).findByRole('option', { name: 'Delhi North Warehouse' });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Region' }), 'South');
    expect(within(location).queryByRole('option', { name: 'Delhi North Warehouse' })).not.toBeInTheDocument();
    expect(within(location).getByRole('option', { name: 'Chennai T. Nagar Store' })).toBeInTheDocument();
    expect(within(location).getByRole('option', { name: 'All South locations' })).toBeInTheDocument();
  });

  it('shows how fresh the data is, with a warning when stale', async () => {
    signIn(PLANNER, { stale: true });
    renderShell();
    expect(await screen.findByText(/Data updated 1 day ago/)).toBeInTheDocument();
    expect(screen.getByText(/more than a day old/)).toBeInTheDocument();
  });

  it('closes the mobile drawer when its logo is clicked, and offers the region filter', async () => {
    signIn(PLANNER);
    const onClose = vi.fn();
    renderWithProviders(
      <LocationScopeProvider>
        <MobileDrawer open onClose={onClose} />
      </LocationScopeProvider>,
      { route: '/' },
    );
    const dialog = screen.getByRole('dialog', { name: 'Navigation' });
    expect(within(dialog).getByRole('combobox', { name: 'Region' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('link', { name: HOME_LINK_LABEL }));
    expect(onClose).toHaveBeenCalled();
  });

  it('has no automated accessibility violations', async () => {
    signIn(PLANNER);
    const { container } = renderShell();
    await screen.findByText(/Data updated/);
    const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
});
