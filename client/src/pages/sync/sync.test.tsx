/**
 * pages/sync/sync.test.tsx  (Phase 2)
 * Data sync page: status, run history, rejected rows with the source row, Sync now, and the
 * role rule. Plus the stale-data banner shown on every page.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SyncRun } from '../../api/sync';
import { StaleDataBanner } from '../../components/layout/StaleDataBanner';
import { callsTo, expectAccessible, jsonResponse, renderPage } from '../reports/pageTestUtils';
import { SyncPage } from './SyncPage';

const RUN: SyncRun = {
  id: 7,
  source: 'simulated',
  status: 'Succeeded',
  startedAt: '2026-12-18T09:00:00.000Z',
  finishedAt: '2026-12-18T09:00:01.200Z',
  rowsRead: 12,
  rowsApplied: 10,
  rowsSkipped: 0,
  rowsRejected: 2,
  error: null,
};

const page = <T,>(key: string, rows: T[]) => ({ page: 1, pageSize: 15, total: rows.length, totalPages: 1, [key]: rows });

function freshness(over: object = {}) {
  return {
    lastMovementAt: null,
    lastImportAt: null,
    lastUpdatedAt: null,
    minutesSinceUpdate: null,
    stale: false,
    syncEnabled: true,
    lastSyncAt: '2026-12-18T09:00:01.200Z',
    minutesSinceSync: 5,
    syncStaleAfterMinutes: 30,
    syncStale: false,
    ...over,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('SyncPage', () => {
  it('shows the source, run history and rejected rows, and runs a sync on demand', async () => {
    const { fetchMock } = renderPage(<SyncPage />, 'Planner', (url, init) => {
      if (url === '/api/sync/run' && init?.method === 'POST') {
        return jsonResponse({ ...RUN, id: 8, backordersFulfilled: 1 });
      }
      if (url.startsWith('/api/sync/status')) {
        return jsonResponse({ enabled: true, source: 'simulated', intervalMinutes: 15, staleAfterMinutes: 30, running: false, lastSuccessAt: RUN.finishedAt });
      }
      if (url.startsWith('/api/sync/runs')) return jsonResponse(page('runs', [RUN, { ...RUN, id: 6, status: 'Failed', rowsApplied: 0, rowsRejected: 0, error: 'ERP answered 503' }]));
      if (url.startsWith('/api/sync/rejections')) {
        return jsonResponse(
          page('rejections', [
            { id: 1, runId: 7, reference: 'ERP-1-901', row: '{"sku":"UNKNOWN-999"}', reason: 'Unknown SKU UNKNOWN-999', createdAt: RUN.startedAt },
          ]),
        );
      }
      if (url.startsWith('/api/status/freshness')) return jsonResponse(freshness());
      return undefined;
    });

    expect(await screen.findByText('Simulated ERP feed')).toBeInTheDocument();
    expect(await screen.findByText('ERP answered 503')).toBeInTheDocument();
    const rejected = await screen.findByRole('button', { name: /Unknown SKU UNKNOWN-999/ });
    await expectAccessible();
    await userEvent.click(rejected);
    expect(screen.getByText(/"sku": "UNKNOWN-999"/)).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    expect(await screen.findByText(/Sync done: 10 loaded, 2 rejected, 1 backorders fulfilled/)).toBeInTheDocument();
    expect(callsTo(fetchMock, '/sync/run')).toHaveLength(1);
  });

  it('Sync now is disabled while the sync is switched off', async () => {
    renderPage(<SyncPage />, 'OpsHead', (url) => {
      if (url.startsWith('/api/sync/status')) {
        return jsonResponse({ enabled: false, source: 'off', intervalMinutes: 15, staleAfterMinutes: 30, running: false, lastSuccessAt: null });
      }
      if (url.startsWith('/api/sync/runs')) return jsonResponse(page('runs', []));
      if (url.startsWith('/api/sync/rejections')) return jsonResponse(page('rejections', []));
      if (url.startsWith('/api/status/freshness')) return jsonResponse(freshness({ syncEnabled: false, lastSyncAt: null, minutesSinceSync: null }));
      return undefined;
    });
    expect(await screen.findByText('Switched off')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeDisabled();
    expect(await screen.findByText(/The sync is switched off\. Runs appear here once it is on\./)).toBeInTheDocument();
  });

  it('is not available to Store Managers', () => {
    const { fetchMock } = renderPage(<SyncPage />, 'Manager', () => undefined);
    expect(screen.getByText('Not available for your role')).toBeInTheDocument();
    expect(callsTo(fetchMock, '/sync')).toHaveLength(0);
  });
});

describe('StaleDataBanner', () => {
  it('warns on every page when the sync is behind, with a link for Planners', async () => {
    renderPage(<StaleDataBanner />, 'Planner', (url) =>
      url.startsWith('/api/status/freshness') ? jsonResponse(freshness({ minutesSinceSync: 95, syncStale: true })) : undefined,
    );
    expect(await screen.findByText(/Data last synced/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('(1 h 35 min ago). Numbers may be out of date.');
    expect(screen.getByRole('link', { name: 'Check the data sync' })).toHaveAttribute('href', '/sync');
  });

  it('Store Managers get the warning without the admin link', async () => {
    renderPage(<StaleDataBanner />, 'Manager', (url) =>
      url.startsWith('/api/status/freshness') ? jsonResponse(freshness({ lastSyncAt: null, minutesSinceSync: null, syncStale: true })) : undefined,
    );
    expect(await screen.findByText('The data sync hasn’t completed yet.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('stays hidden when the sync is up to date or switched off', async () => {
    const { fetchMock } = renderPage(<StaleDataBanner />, 'Planner', (url) =>
      url.startsWith('/api/status/freshness') ? jsonResponse(freshness({ syncEnabled: false, syncStale: false })) : undefined,
    );
    await vi.waitFor(() => expect(callsTo(fetchMock, '/status/freshness').length).toBeGreaterThan(0));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
