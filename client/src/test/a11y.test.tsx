/**
 * test/a11y.test.tsx
 * Accessibility regression tests: runs axe-core (the standard automated accessibility checker)
 * on key screens, so a future change that breaks labels, roles, heading order or names fails
 * `npm test`. Also covers the error boundary and page titles.
 *
 * Note: jsdom has no real layout or colours, so the colour-contrast rule is turned off here.
 * Contrast was checked in a real browser (Step 8) and is set by the design tokens.
 */
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { DataTable } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { AiInsightsPage } from '../pages/ai/AiInsightsPage';
import { AlertsPage } from '../pages/alerts/AlertsPage';
import { LoginPage } from '../pages/LoginPage';
import type { AlertView } from '../lib/types';
import { LocationScopeProvider } from '../state/LocationScope';
import { jsonResponse, renderWithProviders } from './render';

async function violations(container: Element): Promise<string[]> {
  const result = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`);
}

const ALERT: AlertView = {
  id: 1, type: 'OutOfStock', severity: 'High', status: 'Open', createdAt: '2026-12-05T06:00:00.000Z', updatedAt: '2026-12-05T06:00:00.000Z',
  resolvedAt: null, inventoryItemId: 1, productId: 5, sku: 'GRO-002', productName: 'Toor Dal 1kg', category: 'Grocery',
  locationId: 3, locationName: 'Bengaluru Indiranagar Store', quantityOnHand: 0, available: 0, reorderPoint: 120, maxStock: 420,
};

function signIn() {
  window.localStorage.setItem(
    'ivd.session',
    JSON.stringify({ token: 't', user: { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null } }),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url.startsWith('/api/alerts')) return Promise.resolve(jsonResponse({ summary: { open: 1, acknowledged: 0, resolved: 0, high: 1, medium: 0, low: 0 }, alerts: [ALERT] }));
      if (url.startsWith('/api/ai/status')) return Promise.resolve(jsonResponse({ provider: 'mock', model: null, warning: null }));
      if (url.startsWith('/api/ai/summary')) {
        return Promise.resolve(jsonResponse({
          answer: 'Summary:\n- 1 item is out of stock.', provider: 'mock', model: null, usedFallback: false, notice: null,
          basedOn: { description: 'KPIs', scope: 'All locations', itemCount: 0, totalMatching: 0, metrics: [{ label: 'Out-of-stock items', value: '1' }], items: [] },
          generatedAt: '2026-12-05T08:00:00.000Z', disclaimer: 'Review before acting.',
        }));
      }
      if (url.startsWith('/api/locations')) return Promise.resolve(jsonResponse([]));
      return Promise.resolve(jsonResponse({ user: { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null } }));
    }),
  );
}

describe('automated accessibility checks (axe)', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('login page', async () => {
    const { container } = renderWithProviders(<LoginPage />, { route: '/login' });
    expect(await violations(container)).toEqual([]);
  });

  it('alerts page with an alert', async () => {
    signIn();
    const { container } = renderWithProviders(
      <LocationScopeProvider>
        <AlertsPage />
      </LocationScopeProvider>,
      { route: '/alerts' },
    );
    await screen.findByText('Toor Dal 1kg');
    expect(await violations(container)).toEqual([]);
  });

  it('AI Insights page with a summary', async () => {
    signIn();
    const { container } = renderWithProviders(
      <LocationScopeProvider>
        <AiInsightsPage />
      </LocationScopeProvider>,
      { route: '/ai' },
    );
    await screen.findByText('1 item is out of stock.');
    expect(await violations(container)).toEqual([]);
  });

  it('data table with sorting and pagination', async () => {
    const { container } = render(
      <DataTable
        caption="Items"
        columns={[
          { id: 'name', header: 'Name', cell: (r: { id: number; name: string }) => r.name, sortField: 'name' },
          { id: 'status', header: 'Status', cell: () => <StatusBadge status="Low" /> },
        ]}
        rows={[{ id: 1, name: 'Sugar' }]}
        getRowId={(r) => r.id}
        sort={{ field: 'name', order: 'asc' }}
        onSortChange={() => undefined}
        pagination={{ page: 1, pageSize: 20, total: 1, totalPages: 1, onPageChange: () => undefined }}
      />,
    );
    expect(await violations(container)).toEqual([]);
  });
});

describe('ErrorBoundary', () => {
  // These tests crash a component on purpose; stop jsdom from also printing the error.
  const swallow = (event: ErrorEvent) => event.preventDefault();
  beforeEach(() => window.addEventListener('error', swallow));
  afterEach(() => window.removeEventListener('error', swallow));

  it('shows a friendly message instead of a blank page when a page crashes', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Broken = () => {
      throw new Error('boom');
    };
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('This page ran into a problem');
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('explains a failed code download (e.g. after an update)', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Broken = () => {
      throw new Error('Failed to fetch dynamically imported module: /assets/AlertsPage.js');
    };
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByText('A new version is available')).toBeInTheDocument();
    spy.mockRestore();
  });
});

describe('page titles', () => {
  it('PageHeader sets the browser tab title', () => {
    renderWithProviders(<PageHeader title="Alerts" />);
    expect(document.title).toBe('Alerts · Inventory Visibility');
  });
});
