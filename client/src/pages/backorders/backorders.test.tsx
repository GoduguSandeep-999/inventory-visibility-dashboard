/**
 * pages/backorders/backorders.test.tsx  (Phase 2)
 * Backorders: summary and table, Fulfil only when stock covers the order, the status filter,
 * and Store Managers seeing the list without the Fulfil action.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Backorder, BackorderList } from '../../api/backorders';
import { callsTo, expectAccessible, jsonResponse, renderPage } from '../reports/pageTestUtils';
import { BackordersPage } from './BackordersPage';

const base: Backorder = {
  id: 1,
  customerRef: 'CO-20261210-0001',
  status: 'Open',
  quantity: 12,
  createdAt: '2026-12-10T10:00:00.000Z',
  fulfilledAt: null,
  ageDays: 8,
  available: 0,
  canFulfil: false,
  product: { id: 5, sku: 'GRO-002', name: 'Toor Dal 1kg', category: 'Grocery', unitPrice: 140 },
  location: { id: 3, name: 'Bengaluru Indiranagar Store', type: 'Store' },
};
const coverable: Backorder = { ...base, id: 2, customerRef: 'CO-20261211-0002', quantity: 3, available: 40, canFulfil: true, ageDays: 7 };

function list(rows: Backorder[]): BackorderList {
  return {
    page: 1,
    pageSize: 20,
    total: rows.length,
    totalPages: 1,
    summary: { open: 2, openUnits: 15, openValue: 2100, fulfilledLast30Days: 4 },
    backorders: rows,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('BackordersPage', () => {
  it('lists open orders with a summary; Fulfil only works when stock covers the order', async () => {
    const { fetchMock } = renderPage(<BackordersPage />, 'Planner', (url, init) => {
      if (url === '/api/backorders/2/fulfil' && init?.method === 'POST') return jsonResponse({ id: 2, status: 'Fulfilled' });
      if (url.startsWith('/api/backorders')) return jsonResponse(list([base, coverable]));
      return undefined;
    });

    expect(await screen.findByText('CO-20261210-0001')).toBeInTheDocument();
    expect(screen.getByText('Open backorders').parentElement).toHaveTextContent('2');
    expect(screen.getByText('waiting 8 days')).toBeInTheDocument();
    await expectAccessible();

    const blocked = screen.getByRole('button', { name: /Fulfil CO-20261210-0001/ });
    expect(blocked).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Fulfil CO-20261211-0002/ }));
    expect(await screen.findByText(/Fulfilled CO-20261211-0002: 3 × Toor Dal 1kg/)).toBeInTheDocument();
    expect(callsTo(fetchMock, '/backorders/2/fulfil')).toHaveLength(1);
  });

  it('switching to Fulfilled asks the server for fulfilled orders', async () => {
    const { fetchMock } = renderPage(<BackordersPage />, 'OpsHead', (url) =>
      url.startsWith('/api/backorders') ? jsonResponse(list([])) : undefined,
    );
    expect(await screen.findByText('No customer is waiting')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Fulfilled' }));
    expect(await screen.findByText('No backorders here')).toBeInTheDocument();
    expect(callsTo(fetchMock, '/backorders').some((c) => String(c[0]).includes('status=Fulfilled'))).toBe(true);
  });

  it('Store Managers see their orders but no Fulfil button', async () => {
    renderPage(<BackordersPage />, 'Manager', (url) => (url.startsWith('/api/backorders') ? jsonResponse(list([coverable])) : undefined));
    const table = await screen.findByRole('table');
    expect(within(table).getByText('CO-20261211-0002')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Fulfil/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Planners and the Operations Head can also fulfil them/)).toBeInTheDocument();
  });
});
