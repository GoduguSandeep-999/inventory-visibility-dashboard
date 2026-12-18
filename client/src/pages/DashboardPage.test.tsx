/**
 * pages/DashboardPage.test.tsx
 * Home renders API data: greeting, KPI values with the right change format, the at-risk list,
 * the "Needs action today" tiles (with empty and error states), stock ageing callouts and the
 * region summary. fetch is faked per URL; a logged-in Planner session is placed in localStorage.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgingReport, RegionSummary } from '../api/analytics';
import type { PurchaseOrderDraft } from '../api/purchaseOrders';
import type { TransferSuggestionList } from '../api/transfers';
import type { AlertList, DashboardKpis, DashboardTrends, InventoryRow, KpiValue, Location } from '../lib/types';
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
    stockoutRate: kpi(5.3, 4.9, 8.2),
  },
  topAtRisk: [riskRow],
};

const TRENDS: DashboardTrends = {
  range: { from: '2026-12-04', to: '2026-12-05', days: 2, custom: false },
  stockValueTrend: [
    { date: '2026-12-04', value: 15_000_000, units: 50_000 },
    { date: '2026-12-05', value: 15_556_237, units: 52_000 },
  ],
  healthByCategory: [{ category: 'Grocery', Healthy: 50, Low: 6, OutOfStock: 3, Overstock: 13 }],
  stockByLocation: Array.from({ length: 12 }, (_, i) => ({
    locationId: i + 1,
    locationName: `City ${i + 1} ${i % 2 ? 'Store' : 'Warehouse'}`,
    locationType: i % 2 ? ('Store' as const) : ('Warehouse' as const),
    units: 1000 * (i + 1),
    value: 100_000 * (i + 1),
  })),
};

const TRANSFERS: TransferSuggestionList = {
  items: [
    {
      id: '7-1-4', productId: 7, sku: 'GRO-002', productName: 'Toor Dal 1kg', category: 'Grocery',
      fromLocationId: 1, fromLocationName: 'Mumbai Central Warehouse', fromAvailable: 900, fromStatus: 'Overstock',
      toLocationId: 4, toLocationName: 'Chennai T. Nagar Store', toAvailable: 0, toReorderPoint: 120, toStatus: 'OutOfStock',
      quantity: 340, unitCost: 110, value: 37_400, reason: 'Chennai is out of stock',
    },
  ],
  summary: { count: 1, units: 340, value: 37_400 },
};

const EMPTY_DRAFT: PurchaseOrderDraft = { generatedAt: new Date().toISOString(), totalUnits: 0, totalValue: 0, lineCount: 0, suppliers: [] };

const AGING: AgingReport = {
  dio: 42.4,
  tiedUpValue: 2_500_000,
  buckets: [
    { key: '0-7', label: '0–7 days', items: 10, value: 1_000_000 },
    { key: '8-30', label: '8–30 days', items: 20, value: 5_000_000 },
    { key: '90+', label: 'Over 90 days', items: 5, value: 2_000_000 },
    { key: 'no-sales', label: 'No sales (30 d)', items: 2, value: 500_000 },
  ],
  slowMovers: [],
};

const REGIONS: RegionSummary[] = [
  { region: 'West', locations: 4, value: 6_000_000, units: 20_000, healthy: 300, low: 20, outOfStock: 5, overstock: 30 },
  { region: 'South', locations: 4, value: 4_000_000, units: 15_000, healthy: 250, low: 25, outOfStock: 8, overstock: 12 },
];

const ALERTS: AlertList = {
  summary: { open: 1, acknowledged: 0, resolved: 0, high: 1, medium: 0, low: 0 },
  alerts: [
    {
      id: 1, type: 'OutOfStock', severity: 'High', status: 'Open', createdAt: '2026-12-05T06:00:00.000Z', updatedAt: '2026-12-05T06:00:00.000Z',
      resolvedAt: null, inventoryItemId: 1, productId: 9, sku: 'GRO-009', productName: 'Sugar 1kg', category: 'Grocery',
      locationId: 3, locationName: 'Delhi North Warehouse', quantityOnHand: 0, available: 0, reorderPoint: 120, maxStock: 420,
    },
  ],
};

const LOCATIONS: Location[] = [{ id: 3, name: 'Delhi North Warehouse', type: 'Warehouse', city: 'Delhi', region: 'North' }];

const USER = { id: 1, name: 'Priya Sharma', email: 'p@x', role: 'Planner', locationId: null };

function stubApi(overrides: Record<string, () => Response> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      for (const [prefix, make] of Object.entries(overrides)) if (url.startsWith(prefix)) return Promise.resolve(make());
      if (url.startsWith('/api/dashboard/kpis')) return Promise.resolve(jsonResponse(KPIS));
      if (url.startsWith('/api/dashboard/trends')) return Promise.resolve(jsonResponse(TRENDS));
      if (url.startsWith('/api/transfers/suggestions')) return Promise.resolve(jsonResponse(TRANSFERS));
      if (url.startsWith('/api/purchase-orders/draft')) return Promise.resolve(jsonResponse(EMPTY_DRAFT));
      if (url.startsWith('/api/analytics/aging')) return Promise.resolve(jsonResponse(AGING));
      if (url.startsWith('/api/analytics/regions')) return Promise.resolve(jsonResponse({ regions: REGIONS }));
      if (url.startsWith('/api/alerts')) return Promise.resolve(jsonResponse(ALERTS));
      if (url.startsWith('/api/status/freshness')) {
        return Promise.resolve(jsonResponse({ lastMovementAt: null, lastImportAt: null, lastUpdatedAt: new Date(Date.now() - 5 * 60_000).toISOString(), minutesSinceUpdate: 5, stale: false }));
      }
      if (url.startsWith('/api/locations')) return Promise.resolve(jsonResponse(LOCATIONS));
      if (url.startsWith('/api/auth/me')) return Promise.resolve(jsonResponse({ user: USER }));
      return Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND', message: 'nope' } }, 404));
    }),
  );
}

function renderHome() {
  return renderWithProviders(
    <LocationScopeProvider>
      <DashboardPage />
    </LocationScopeProvider>,
  );
}

describe('DashboardPage (Home)', () => {
  beforeEach(() => {
    window.localStorage.setItem('ivd.session', JSON.stringify({ token: 't', user: USER }));
    stubApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('greets the user by first name and shows the scope and data freshness', async () => {
    renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Good (morning|afternoon|evening), Priya/);
    expect(screen.getByText('All locations')).toBeInTheDocument();
    expect(await screen.findByText(/Data updated 5 min ago/)).toBeInTheDocument();
  });

  it('shows KPI values, using absolute change for counts and % for money', async () => {
    renderHome();
    expect(await screen.findByText('₹1.56 Cr')).toBeInTheDocument();
    expect(screen.getByText('+21%')).toBeInTheDocument(); // stock value: percent
    expect(screen.getByText('+12')).toBeInTheDocument(); // out of stock: 2 -> 14, absolute
    expect(screen.getByText('−30')).toBeInTheDocument(); // low stock: 69 -> 39
    expect(screen.getByText('20.6× / yr')).toBeInTheDocument();
  });

  it('lists at-risk items with a link to the product', async () => {
    renderHome();
    const link = await screen.findByRole('link', { name: 'Toor Dal 1kg' });
    expect(link).toHaveAttribute('href', '/products/7');
    expect(screen.getByRole('button', { name: /Copy reorder line for Toor Dal 1kg/ })).toBeInTheDocument();
  });

  it('shows what needs action today, with empty states', async () => {
    renderHome();
    const panel = screen.getByRole('region', { name: 'Needs action today' });
    expect(await within(panel).findByText('₹37.4K')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /Review transfer of Toor Dal 1kg/ })).toHaveAttribute('href', '/transfers');
    expect(await within(panel).findByText('Nothing to reorder today')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /Open purchase-order draft/ })).toHaveAttribute('href', '/purchase-orders');
    expect(await within(panel).findByRole('link', { name: 'Sugar 1kg' })).toHaveAttribute('href', '/products/9');
  });

  it('keeps the other tiles working when one endpoint fails', async () => {
    stubApi({ '/api/transfers/suggestions': () => jsonResponse({ error: { code: 'INTERNAL', message: 'Transfers are down' } }, 500) });
    renderHome();
    const panel = screen.getByRole('region', { name: 'Needs action today' });
    expect(await within(panel).findByText('Transfers are down')).toBeInTheDocument();
    expect(await within(panel).findByText('Nothing to reorder today')).toBeInTheDocument();
  });

  it('shows stock ageing callouts and the region summary', async () => {
    renderHome();
    expect(await screen.findByText('42.4 days')).toBeInTheDocument();
    expect(screen.getByText('₹25 L')).toBeInTheDocument();
    const west = await screen.findByRole('button', { name: /West/ });
    expect(west).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(west);
    expect(screen.getByRole('button', { name: /West/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('All locations · West region')).toBeInTheDocument();
  });

  it('offers the top 10 locations with a toggle to show all', async () => {
    renderHome();
    const toggle = await screen.findByRole('button', { name: 'Show all 12' });
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Show top 10' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches the trend range', async () => {
    renderHome();
    const range = await screen.findByRole('radiogroup', { name: 'Trend range' });
    await userEvent.click(within(range).getByRole('radio', { name: '30d' }));
    expect(within(range).getByRole('radio', { name: '30d' })).toHaveAttribute('aria-checked', 'true');
    await vi.waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some((c) => String(c[0]).includes('/api/dashboard/trends') && String(c[0]).includes('days=30'))).toBe(true),
    );
  });

  it('has no automated accessibility violations', async () => {
    const { container } = renderHome();
    await screen.findByText('42.4 days');
    await screen.findByRole('link', { name: 'Sugar 1kg' });
    const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
});
