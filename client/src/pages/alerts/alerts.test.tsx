/**
 * pages/alerts/alerts.test.tsx
 * Alerts center: filter/group logic, and the page's role rules and actions.
 *   - Planners see Resolve (with a confirm step); Managers don't, and get an explanation.
 *   - Acknowledge sends PATCH /api/alerts/:id and confirms with a toast.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AlertList, AlertView, Role } from '../../lib/types';
import { LocationScopeProvider } from '../../state/LocationScope';
import { jsonResponse, renderWithProviders } from '../../test/render';
import { countBySeverity, filterByTabAndType, groupBySeverity, tabCount } from './alertFilters';
import { AlertsPage } from './AlertsPage';

const base: AlertView = {
  id: 1,
  type: 'OutOfStock',
  severity: 'High',
  status: 'Open',
  createdAt: '2026-12-05T06:00:00.000Z',
  updatedAt: '2026-12-05T06:00:00.000Z',
  resolvedAt: null,
  inventoryItemId: 10,
  productId: 5,
  sku: 'GRO-002',
  productName: 'Toor Dal 1kg',
  category: 'Grocery',
  locationId: 3,
  locationName: 'Bengaluru Indiranagar Store',
  quantityOnHand: 0,
  available: 0,
  reorderPoint: 120,
  maxStock: 420,
};

const ALERTS: AlertView[] = [
  base,
  { ...base, id: 2, type: 'LowStock', severity: 'Medium', status: 'Acknowledged', productName: 'Sugar 1kg', available: 80 },
  { ...base, id: 3, type: 'Overstock', severity: 'Low', status: 'Open', productName: 'Dinner Set', quantityOnHand: 300 },
  { ...base, id: 4, type: 'LowStock', severity: 'Medium', status: 'Resolved', productName: 'Honey 500g', resolvedAt: '2026-12-04T06:00:00.000Z' },
];

describe('alert filters', () => {
  it('"Active" means Open + Acknowledged', () => {
    expect(filterByTabAndType(ALERTS, { tab: 'Active', type: 'All' }).map((a) => a.id)).toEqual([1, 2, 3]);
    expect(tabCount(ALERTS, 'Resolved')).toBe(1);
    expect(tabCount(ALERTS, 'All')).toBe(4);
  });

  it('filters by type', () => {
    expect(filterByTabAndType(ALERTS, { tab: 'All', type: 'LowStock' }).map((a) => a.id)).toEqual([2, 4]);
  });

  it('groups by severity, High first, skipping empty groups', () => {
    const groups = groupBySeverity([ALERTS[2], ALERTS[0]]);
    expect(groups.map((g) => g.severity)).toEqual(['High', 'Low']);
    expect(countBySeverity(ALERTS)).toEqual({ High: 1, Medium: 2, Low: 1 });
  });
});

function setup(role: Role) {
  window.localStorage.setItem(
    'ivd.session',
    JSON.stringify({ token: 't', user: { id: 9, name: 'Test User', email: 't@x', role, locationId: role === 'Manager' ? 3 : null } }),
  );
  const list: AlertList = {
    summary: { open: 2, acknowledged: 1, resolved: 1, high: 1, medium: 1, low: 1 },
    alerts: ALERTS,
  };
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url.startsWith('/api/alerts/') && init?.method === 'PATCH') {
      return Promise.resolve(jsonResponse({ ...base, status: 'Acknowledged' }));
    }
    if (url.startsWith('/api/alerts')) return Promise.resolve(jsonResponse(list));
    if (url.startsWith('/api/locations')) return Promise.resolve(jsonResponse([]));
    return Promise.resolve(jsonResponse({ user: { id: 9, name: 'Test User', email: 't@x', role, locationId: null } }));
  });
  vi.stubGlobal('fetch', fetchMock);
  renderWithProviders(
    <LocationScopeProvider>
      <AlertsPage />
    </LocationScopeProvider>,
    { route: '/alerts' },
  );
  return fetchMock;
}

describe('AlertsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('groups active alerts by severity', async () => {
    setup('Planner');
    expect(await screen.findByRole('heading', { name: /High severity/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Medium severity/ })).toBeInTheDocument();
    expect(screen.getByText('Toor Dal 1kg')).toBeInTheDocument();
    expect(screen.queryByText('Honey 500g')).not.toBeInTheDocument(); // resolved: not in "Active"
  });

  it('lets Planners resolve, with a confirmation step', async () => {
    const fetchMock = setup('Planner');
    await userEvent.click(await screen.findByRole('button', { name: 'Resolve alert for Toor Dal 1kg at Bengaluru Indiranagar Store' }));
    const confirm = screen.getByRole('button', { name: /Confirm resolve: alert for Toor Dal 1kg/ });
    expect(confirm).toHaveFocus();
    await userEvent.click(confirm);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/alerts/1',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'Resolved' }) }),
    );
  });

  it('hides Resolve from Managers and explains why', async () => {
    setup('Manager');
    await screen.findByText('Toor Dal 1kg');
    expect(screen.queryByRole('button', { name: /^Resolve alert/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Resolving alerts is done by Inventory Planners/)).toBeInTheDocument();
  });

  it('acknowledges an alert and shows a confirmation toast', async () => {
    const fetchMock = setup('Manager');
    await userEvent.click(await screen.findByRole('button', { name: 'Acknowledge alert for Toor Dal 1kg at Bengaluru Indiranagar Store' }));
    expect(fetchMock).toHaveBeenCalledWith('/api/alerts/1', expect.objectContaining({ method: 'PATCH' }));
    const toast = await screen.findByRole('status', { name: '' });
    expect(within(toast).getByText(/Acknowledged: Toor Dal 1kg/)).toBeInTheDocument();
  });
});
