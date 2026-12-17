/**
 * pages/activity/activity.test.tsx
 * Activity log: readable action labels, the action filter sent to the API, and Managers blocked.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuditEntry } from '../../api/audit';
import { callsTo, jsonResponse, expectAccessible, renderPage } from '../reports/pageTestUtils';
import { actionLabel, ActivityPage } from './ActivityPage';

const ENTRY: AuditEntry = {
  id: 1,
  at: '2026-12-15T10:00:00.000Z',
  userName: 'Sandeep Reddy',
  role: 'Planner',
  action: 'transfer.create',
  entityType: 'Transfer',
  entityId: 'TRF-000001',
  summary: 'Moved 150 × Toor Dal 1kg from Mumbai Central Warehouse to Bengaluru Indiranagar Store',
  details: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('actionLabel', () => {
  it('maps known codes and humanises unknown ones', () => {
    expect(actionLabel('alert.resolve')).toBe('Resolved alert');
    expect(actionLabel('product.priceChange')).toBe('Product price change');
  });
});

describe('ActivityPage', () => {
  it('lists entries and filters by action', async () => {
    const { fetchMock } = renderPage(<ActivityPage />, 'OpsHead', (url) =>
      url.startsWith('/api/audit') ? jsonResponse({ items: [ENTRY], total: 1, page: 1, pageSize: 25, totalPages: 1 }) : undefined,
    );
    expect(await screen.findByText(/Moved 150 × Toor Dal 1kg/)).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Activity log' })).getByText('Transferred stock')).toBeInTheDocument();
    expect(screen.getAllByText('Inventory Planner').length).toBeGreaterThan(0);
    await expectAccessible();

    await userEvent.selectOptions(screen.getByLabelText('Action'), 'import.stock');
    await vi.waitFor(() => expect(callsTo(fetchMock, '/audit').some(([url]) => String(url).includes('action=import.stock'))).toBe(true));
  });

  it('is not available to Store Managers', () => {
    renderPage(<ActivityPage />, 'Manager', () => undefined);
    expect(screen.getByText('Not available for your role')).toBeInTheDocument();
  });
});
