/**
 * pages/purchaseOrders/purchaseOrders.test.tsx
 * Draft purchase orders: totals, supplier cards with lines, the transfers note, downloads,
 * the category filter and the empty state.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchaseOrderDraft } from '../../api/purchaseOrders';
import { callsTo, jsonResponse, expectAccessible, renderPage } from '../reports/pageTestUtils';
import { PurchaseOrdersPage } from './PurchaseOrdersPage';

const DRAFT: PurchaseOrderDraft = {
  generatedAt: '2026-12-15T10:00:00.000Z',
  totalUnits: 380,
  totalValue: 61_800,
  lineCount: 2,
  suppliers: [
    {
      supplier: 'Agro Foods Ltd',
      totalUnits: 300,
      totalValue: 33_000,
      lines: [
        { productId: 5, sku: 'GRO-002', productName: 'Toor Dal 1kg', category: 'Grocery', locationId: 3, locationName: 'Bengaluru Indiranagar Store', status: 'OutOfStock', available: 0, reorderPoint: 120, quantity: 300, unitCost: 110, lineValue: 33_000 },
      ],
    },
    {
      supplier: 'Bright Electricals',
      totalUnits: 80,
      totalValue: 28_800,
      lines: [
        { productId: 7, sku: 'ELE-010', productName: 'LED Bulb 9W', category: 'Electronics', locationId: 1, locationName: 'Mumbai Central Warehouse', status: 'Low', available: 20, reorderPoint: 60, quantity: 80, unitCost: 360, lineValue: 28_800 },
      ],
    },
  ],
};

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('PurchaseOrdersPage', () => {
  it('shows totals, one card per supplier and the transfers note', async () => {
    renderPage(<PurchaseOrdersPage />, 'Planner', (url) => (url.startsWith('/api/purchase-orders/draft?') || url === '/api/purchase-orders/draft' ? jsonResponse(DRAFT) : undefined));
    expect(await screen.findByText('Agro Foods Ltd')).toBeInTheDocument();
    expect(screen.getByText('Bright Electricals')).toBeInTheDocument();
    expect(screen.getByText('₹61.8K')).toBeInTheDocument();
    expect(screen.getByText(/already covered by suggested transfers are excluded/)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Order lines for Agro Foods Ltd' })).toBeInTheDocument();
    await expectAccessible();
  });

  it('downloads Excel and CSV for the same filters', async () => {
    const { fetchMock } = renderPage(<PurchaseOrdersPage />, 'Manager', (url) => {
      if (url.startsWith('/api/purchase-orders/draft.')) return new Response('file', { status: 200 });
      if (url.startsWith('/api/purchase-orders/draft')) return jsonResponse(DRAFT);
      return undefined;
    });
    await screen.findByText('Agro Foods Ltd');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'Grocery');
    await userEvent.click(await screen.findByRole('button', { name: 'Download Excel' }));
    await screen.findByText(/Downloaded the purchase-order draft \(Excel\)/);
    await userEvent.click(screen.getByRole('button', { name: 'Download CSV' }));
    await screen.findByText(/Downloaded the purchase-order draft \(CSV\)/);
    const xlsx = callsTo(fetchMock, '/purchase-orders/draft.xlsx');
    expect(xlsx).toHaveLength(1);
    expect(String(xlsx[0][0])).toContain('category=Grocery');
    expect(callsTo(fetchMock, '/purchase-orders/draft.csv')).toHaveLength(1);
  });

  it('shows an empty state when nothing needs ordering', async () => {
    renderPage(<PurchaseOrdersPage />, 'Planner', (url) =>
      url.startsWith('/api/purchase-orders/draft') ? jsonResponse({ ...DRAFT, suppliers: [], lineCount: 0, totalUnits: 0, totalValue: 0 }) : undefined,
    );
    expect(await screen.findByText('Nothing to order')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download Excel' })).toBeDisabled();
  });
});
