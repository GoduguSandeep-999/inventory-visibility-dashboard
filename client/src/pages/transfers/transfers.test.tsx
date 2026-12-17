/**
 * pages/transfers/transfers.test.tsx
 * Suggested transfers: list + summary, filtering, the approve dialog (quantity limits, POST,
 * toast with the TRF reference), Managers without Approve, and the error state.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TransferSuggestion, TransferSuggestionList } from '../../api/transfers';
import { callsTo, jsonResponse, expectAccessible, renderPage } from '../reports/pageTestUtils';
import { maxTransferQuantity, validateTransferQuantity } from './ApproveTransferDialog';
import { filterSuggestions, TransfersPage } from './TransfersPage';

const S1: TransferSuggestion = {
  id: '5-1-3',
  productId: 5,
  sku: 'GRO-002',
  productName: 'Toor Dal 1kg',
  category: 'Grocery',
  fromLocationId: 1,
  fromLocationName: 'Mumbai Central Warehouse',
  fromAvailable: 600,
  fromStatus: 'Overstock',
  toLocationId: 3,
  toLocationName: 'Bengaluru Indiranagar Store',
  toAvailable: 0,
  toReorderPoint: 120,
  toStatus: 'OutOfStock',
  quantity: 200,
  unitCost: 110,
  value: 22_000,
  reason: 'Bengaluru Indiranagar Store is out of stock (12/day); Mumbai Central Warehouse holds 600, 180 above max',
};
const S2: TransferSuggestion = { ...S1, id: '7-1-3', productId: 7, sku: 'ELE-010', productName: 'LED Bulb 9W', category: 'Electronics', toStatus: 'Low', quantity: 50, value: 5_000 };
const LIST: TransferSuggestionList = { items: [S1, S2], summary: { count: 2, units: 250, value: 27_000 } };

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('transfer helpers', () => {
  it('caps the quantity at the source’s available stock', () => {
    expect(maxTransferQuantity({ quantity: 200, fromAvailable: 600 })).toBe(200);
    expect(maxTransferQuantity({ quantity: 200, fromAvailable: 80 })).toBe(80);
  });

  it('validates the typed quantity', () => {
    expect(validateTransferQuantity('', 10)).toMatch(/Enter/);
    expect(validateTransferQuantity('0', 10)).toMatch(/at least 1/);
    expect(validateTransferQuantity('2.5', 10)).toMatch(/whole/);
    expect(validateTransferQuantity('11', 10)).toMatch(/more than 10/);
    expect(validateTransferQuantity('10', 10)).toBeNull();
  });

  it('filters by category and search', () => {
    expect(filterSuggestions([S1, S2], 'Electronics', '')).toEqual([S2]);
    expect(filterSuggestions([S1, S2], '', 'gro-0')).toEqual([S1]);
  });
});

describe('TransfersPage', () => {
  it('shows the summary and suggestions, and approves a transfer with an edited quantity', async () => {
    const { fetchMock } = renderPage(<TransfersPage />, 'Planner', (url, init) => {
      if (url.startsWith('/api/transfers/suggestions')) return jsonResponse(LIST);
      if (url === '/api/transfers' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { quantity: number };
        return jsonResponse({ reference: 'TRF-000042', productId: 5, fromLocationId: 1, toLocationId: 3, quantity: body.quantity, movedAt: '2026-12-15T10:00:00.000Z' });
      }
      return undefined;
    });

    expect(await screen.findByText('Toor Dal 1kg')).toBeInTheDocument();
    expect(screen.getByText('₹27K')).toBeInTheDocument();
    expect(screen.getByText('250')).toBeInTheDocument();
    await expectAccessible();

    await userEvent.click(screen.getByRole('button', { name: /Approve transfer of Toor Dal 1kg/ }));
    const dialog = screen.getByRole('dialog', { name: 'Approve transfer' });
    const qty = within(dialog).getByLabelText('Quantity to move');
    expect(qty).toHaveValue(200);
    await expectAccessible();

    await userEvent.clear(qty);
    await userEvent.type(qty, '500');
    await userEvent.click(within(dialog).getByRole('button', { name: /Move/ }));
    expect(within(dialog).getByText(/can’t be more than 200/)).toBeInTheDocument();
    expect(callsTo(fetchMock, '/transfers')).toHaveLength(0);

    await userEvent.clear(qty);
    await userEvent.type(qty, '150');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move 150 units' }));

    expect(await screen.findByText(/TRF-000042: moved 150 × Toor Dal 1kg/)).toBeInTheDocument();
    const [, init] = callsTo(fetchMock, '/transfers')[0];
    expect(JSON.parse(String(init?.body))).toEqual({ productId: 5, fromLocationId: 1, toLocationId: 3, quantity: 150 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('filters the list by search', async () => {
    renderPage(<TransfersPage />, 'OpsHead', (url) => (url.startsWith('/api/transfers/suggestions') ? jsonResponse(LIST) : undefined));
    await screen.findByText('Toor Dal 1kg');
    await userEvent.type(screen.getByLabelText('Search'), 'LED');
    expect(screen.queryByText('Toor Dal 1kg')).not.toBeInTheDocument();
    expect(screen.getByText('LED Bulb 9W')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 suggestions match your filters')).toBeInTheDocument();
  });

  it('shows Managers the suggestions without an Approve button', async () => {
    renderPage(<TransfersPage />, 'Manager', (url) => (url.startsWith('/api/transfers/suggestions') ? jsonResponse(LIST) : undefined));
    await screen.findByText('Toor Dal 1kg');
    expect(screen.queryByRole('button', { name: /Approve transfer/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Approving them is done by Inventory Planners/)).toBeInTheDocument();
  });

  it('shows an empty state when nothing needs moving', async () => {
    renderPage(<TransfersPage />, 'Planner', (url) =>
      url.startsWith('/api/transfers/suggestions') ? jsonResponse({ items: [], summary: { count: 0, units: 0, value: 0 } }) : undefined,
    );
    expect(await screen.findByText('No transfers needed')).toBeInTheDocument();
  });

  it('shows the server’s error with a retry button', async () => {
    renderPage(<TransfersPage />, 'Planner', (url) =>
      url.startsWith('/api/transfers/suggestions') ? jsonResponse({ error: { code: 'INTERNAL', message: 'Database unavailable' } }, 500) : undefined,
    );
    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
