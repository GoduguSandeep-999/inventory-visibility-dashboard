/**
 * pages/DashboardPage.test.tsx
 * The Dashboard renders API data: KPI values with the right change format, and the at-risk
 * list. fetch is faked per URL; a logged-in Planner session is placed in localStorage.
 */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardKpis, DashboardTrends, InventoryRow, KpiValue } from '../lib/types';
import { LocationScopeProvider } from '../state/LocationScope';
import { jsonResponse, renderWithProviders } from '../test/render';
import { DashboardPage } from './DashboardPage';

const kpi = (value: number, previous: number, changePercent: number | null): KpiValue => ({
  value,
  previous,
  change: value - previous,
  changePercent,
});

const riskRow: InventoryRow = {
  id: 1,
  productId: 7,
  sku: 'GRO-002',
  productName: 'Toor Dal 1kg',
  category: 'Grocery',
  supplier: 'Sunrise Staples',
  locationId: 4,
  locationName: 'Chennai T. Nagar Store',
  locationType: 'Store',
  quantityOnHand: 0,
  quantityReserved: 0,
  available: 0,
  reorderPoint: 120,
  maxStock: 420,
  unitCost: 110,
  unitPrice: 165,
  stockValue: 0,
  status: 'OutOfStock',
  avgDailyOutbound: 16,
  daysOfCover: 0,
  suggestedReorderQty: 420,
  lastUpdated: '2026-12-05T08:00:00.000Z',
};

const KPIS: DashboardKpis = {
  asOf: new Date().toISOString(),
  periodDays: 30,
  kpis: {
    totalSkus: kpi(60, 60, 0),
    totalStockValue: kpi(15_556_237, 12_853_441, 21),
    lowStockItems: kpi(39, 69, -43.5),
    outOfStockItems: kpi(14, 2, 600),
    overstockItems: kpi(46, 16, 187.5),
    inventoryTurnover: kpi(20.6, 27.3, -24.5),
  },
  topAtRisk: [riskRow],
};

const TRENDS: DashboardTrends = {
  stockValueTrend: [
    { date: '2026-12-04', value: 15_000_000, units: 50_000 },
    { date: '2026-12-05', value: 15_556_237, units: 52_000 },
  ],
  healthByCategory: [{ category: 'Grocery', Healthy: 50, Low: 6, OutOfStock: 3, Overstock: 13 }],
  stockByLocation: [{ locationId: 1, locationName: 'Mumbai Central Warehouse', locationType: 'Warehouse', units: 20_000, value: 6_000_000 }],
};

describe('DashboardPage', () => {
  beforeEach(() => {
    window.localStorage.setItem(
      'ivd.session',
      JSON.stringify({ token: 't', user: { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null } }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.startsWith('/api/dashboard/kpis')) return Promise.resolve(jsonResponse(KPIS));
        if (url.startsWith('/api/dashboard/trends')) return Promise.resolve(jsonResponse(TRENDS));
        if (url.startsWith('/api/locations')) return Promise.resolve(jsonResponse([]));
        if (url.startsWith('/api/auth/me')) return Promise.resolve(jsonResponse({ user: { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null } }));
        return Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND', message: 'nope' } }, 404));
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('shows KPI values, using absolute change for counts and % for money', async () => {
    renderWithProviders(
      <LocationScopeProvider>
        <DashboardPage />
      </LocationScopeProvider>,
    );

    expect(await screen.findByText('₹1.56 Cr')).toBeInTheDocument();
    expect(screen.getByText('+21%')).toBeInTheDocument(); // stock value: percent
    expect(screen.getByText('+12')).toBeInTheDocument(); // out of stock: 2 -> 14, absolute
    expect(screen.getByText('−30')).toBeInTheDocument(); // low stock: 69 -> 39
    expect(screen.getByText('20.6× / yr')).toBeInTheDocument();
  });

  it('lists at-risk items with a link to the product', async () => {
    renderWithProviders(
      <LocationScopeProvider>
        <DashboardPage />
      </LocationScopeProvider>,
    );
    const link = await screen.findByRole('link', { name: 'Toor Dal 1kg' });
    expect(link).toHaveAttribute('href', '/products/7');
    expect(screen.getByRole('button', { name: /Copy reorder line for Toor Dal 1kg/ })).toBeInTheDocument();
  });
});
