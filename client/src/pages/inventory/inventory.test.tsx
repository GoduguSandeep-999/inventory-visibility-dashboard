/**
 * pages/inventory/inventory.test.tsx
 * Inventory explorer additions: the region filter (global scope, mirrored as ?region= in the
 * URL and sent to the API) and "Export Excel" with the same query as the CSV export.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InventoryRow } from '../../lib/types';
import { callsTo, jsonResponse, renderPage } from '../reports/pageTestUtils';
import { InventoryPage } from './InventoryPage';

const ROW = {
  id: 1, productId: 5, sku: 'GRO-002', productName: 'Toor Dal 1kg', category: 'Grocery', supplier: 'Agro', locationId: 3,
  locationName: 'Bengaluru Indiranagar Store', locationType: 'Store', quantityOnHand: 10, quantityReserved: 0, available: 10,
  reorderPoint: 120, maxStock: 420, unitCost: 110, unitPrice: 140, stockValue: 1100, status: 'Low', avgDailyOutbound: 12,
  daysOfCover: 1, suggestedReorderQty: 410, lastUpdated: '2026-12-15T10:00:00.000Z',
} satisfies InventoryRow;
const PAGE = { items: [ROW], page: 1, pageSize: 20, total: 1, totalPages: 1 };

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

const handler = (url: string) => {
  if (url.startsWith('/api/inventory/export')) return new Response('file', { status: 200 });
  if (url.startsWith('/api/inventory')) return jsonResponse(PAGE);
  return undefined;
};

describe('InventoryPage region + Excel', () => {
  it('applies ?region= from the URL and sends it to the API and both exports', async () => {
    const { fetchMock } = renderPage(<InventoryPage />, 'Planner', handler, '/inventory?region=South');
    expect(await screen.findByText('Toor Dal 1kg')).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getByLabelText('Region')).toHaveValue('South'));
    await vi.waitFor(() =>
      expect(callsTo(fetchMock, '/inventory').some(([url]) => String(url).includes('region=South'))).toBe(true),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Export Excel' }));
    expect(await screen.findByText('Exported 1 items to Excel')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(await screen.findByText('Exported 1 items to CSV')).toBeInTheDocument();
    const xlsx = String(callsTo(fetchMock, '/inventory/export.xlsx')[0][0]);
    const csv = String(callsTo(fetchMock, '/inventory/export')[0][0]);
    expect(xlsx).toContain('region=South');
    expect(xlsx.split('?')[1]).toBe(csv.split('?')[1]);
  });

  it('hides the region filter for Store Managers', async () => {
    renderPage(<InventoryPage />, 'Manager', handler, '/inventory');
    await screen.findByText('Toor Dal 1kg');
    expect(screen.queryByLabelText('Region')).not.toBeInTheDocument();
  });
});
