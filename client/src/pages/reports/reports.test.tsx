/**
 * pages/reports/reports.test.tsx
 * The printable stock report: KPIs, at-risk items, transfers / PO / ageing blocks, the scope
 * label, the region sent to the API, Print, and one failing block not blanking the rest.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AgingReport } from '../../api/analytics';
import type { DashboardKpis, InventoryRow } from '../../lib/types';
import { callsTo, jsonResponse, expectAccessible, renderPage } from './pageTestUtils';
import { ReportsPage } from './ReportsPage';

const kpi = (value: number) => ({ value, previous: value, change: 0, changePercent: 0 });
const ROW = {
  id: 1, productId: 5, sku: 'GRO-002', productName: 'Toor Dal 1kg', category: 'Grocery', supplier: 'Agro', locationId: 3,
  locationName: 'Bengaluru Indiranagar Store', locationType: 'Store', quantityOnHand: 0, quantityReserved: 0, available: 0,
  reorderPoint: 120, maxStock: 420, unitCost: 110, unitPrice: 140, stockValue: 0, status: 'OutOfStock', avgDailyOutbound: 12,
  daysOfCover: 0, suggestedReorderQty: 420, lastUpdated: '2026-12-15T10:00:00.000Z',
} satisfies InventoryRow;
const KPIS: DashboardKpis = {
  asOf: '2026-12-15T10:00:00.000Z',
  periodDays: 30,
  kpis: {
    totalSkus: kpi(180), totalStockValue: kpi(15_600_000), lowStockItems: kpi(21), outOfStockItems: kpi(7),
    overstockItems: kpi(12), inventoryTurnover: kpi(1.4), stockoutRate: kpi(5.3),
  },
  topAtRisk: [ROW],
};
const AGING: AgingReport = {
  dio: 42.5,
  tiedUpValue: 850_000,
  buckets: [
    { key: '0-7', label: '0–7 days', items: 10, value: 50_000 },
    { key: '90+', label: 'Over 90 days', items: 4, value: 800_000 },
  ],
  slowMovers: [
    { productId: 9, sku: 'HOM-001', productName: 'Dinner Set', category: 'Home', locationId: 1, locationName: 'Mumbai Central Warehouse', onHand: 300, value: 600_000, daysOfCover: 240, lastSaleAt: null, daysSinceLastSale: null },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('ReportsPage', () => {
  it('shows KPIs, at-risk items, actions and ageing, and prints', async () => {
    window.localStorage.setItem('ivd.region.9', JSON.stringify('South'));
    const print = vi.fn();
    vi.spyOn(window, 'print').mockImplementation(print);
    const { fetchMock } = renderPage(<ReportsPage />, 'Planner', (url) => {
      if (url.startsWith('/api/dashboard/kpis')) return jsonResponse(KPIS);
      if (url.startsWith('/api/transfers/suggestions')) return jsonResponse({ items: [], summary: { count: 3, units: 450, value: 40_000 } });
      if (url.startsWith('/api/purchase-orders/draft')) return jsonResponse({ generatedAt: KPIS.asOf, totalUnits: 900, totalValue: 120_000, lineCount: 9, suppliers: [{ supplier: 'Agro Foods Ltd', totalUnits: 900, totalValue: 120_000, lines: [] }] });
      if (url.startsWith('/api/analytics/aging')) return jsonResponse(AGING);
      return undefined;
    });

    expect(await screen.findByText('₹1.56 Cr')).toBeInTheDocument();
    expect(screen.getByText('Toor Dal 1kg')).toBeInTheDocument();
    expect(await screen.findByText('Agro Foods Ltd')).toBeInTheDocument();
    expect(await screen.findByText('Dinner Set')).toBeInTheDocument();
    expect(screen.getByText('₹8.5 L')).toBeInTheDocument();
    expect(screen.getAllByText('All locations · South region').length).toBeGreaterThan(0);
    expect(String(callsTo(fetchMock, '/dashboard/kpis')[0][0])).toContain('region=South');
    await expectAccessible();

    await userEvent.click(screen.getByRole('button', { name: 'Print / Save as PDF' }));
    expect(print).toHaveBeenCalled();
  });

  it('keeps the other blocks when one fails', async () => {
    renderPage(<ReportsPage />, 'Manager', (url) => {
      if (url.startsWith('/api/dashboard/kpis')) return jsonResponse(KPIS);
      if (url.startsWith('/api/analytics/aging')) return jsonResponse({ error: { code: 'INTERNAL', message: 'Ageing failed' } }, 500);
      if (url.startsWith('/api/transfers/suggestions')) return jsonResponse({ items: [], summary: { count: 0, units: 0, value: 0 } });
      if (url.startsWith('/api/purchase-orders/draft')) return jsonResponse({ generatedAt: KPIS.asOf, totalUnits: 0, totalValue: 0, lineCount: 0, suppliers: [] });
      return undefined;
    });
    expect(await screen.findByText('Ageing failed')).toBeInTheDocument();
    expect(screen.getByText('Toor Dal 1kg')).toBeInTheDocument();
  });
});
