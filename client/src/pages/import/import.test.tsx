/**
 * pages/import/import.test.tsx
 * Stock import: file checks, Managers blocked, preview with errors (no Apply), and a clean
 * preview that applies and shows the IMP reference.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ImportResult } from '../../api/importStock';
import { callsTo, jsonResponse, expectAccessible, renderPage } from '../reports/pageTestUtils';
import { changeCount, checkImportFile, ImportPage } from './ImportPage';

const PREVIEW: ImportResult = {
  mode: 'preview',
  fileName: 'stock.csv',
  reference: null,
  summary: { rows: 3, valid: 3, errors: 0, unchanged: 1, unitsChange: 40, newItems: 1 },
  rows: [
    { line: 2, sku: 'GRO-002', location: 'Bengaluru', productName: 'Toor Dal 1kg', currentOnHand: 10, newOnHand: 30, change: 20, status: 'update', error: null },
    { line: 3, sku: 'ELE-010', location: 'Mumbai', productName: 'LED Bulb 9W', currentOnHand: null, newOnHand: 20, change: 20, status: 'new', error: null },
    { line: 4, sku: 'HOM-001', location: 'Mumbai', productName: 'Dinner Set', currentOnHand: 5, newOnHand: 5, change: 0, status: 'unchanged', error: null },
  ],
};
const WITH_ERRORS: ImportResult = {
  ...PREVIEW,
  summary: { ...PREVIEW.summary, valid: 2, errors: 1 },
  rows: [...PREVIEW.rows, { line: 5, sku: 'NOPE-1', location: 'Mumbai', productName: null, currentOnHand: null, newOnHand: null, change: null, status: 'error', error: 'Unknown SKU' }],
};

const csv = () => new File(['SKU,Location,OnHand\nGRO-002,Bengaluru,30\n'], 'stock.csv', { type: 'text/csv' });

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('import helpers', () => {
  it('accepts only .csv / .xlsx up to 2 MB', () => {
    expect(checkImportFile({ name: 'a.CSV', size: 10 })).toBeNull();
    expect(checkImportFile({ name: 'a.xlsx', size: 10 })).toBeNull();
    expect(checkImportFile({ name: 'a.pdf', size: 10 })).toMatch(/\.csv or \.xlsx/);
    expect(checkImportFile({ name: 'a.csv', size: 3 * 1024 * 1024 })).toMatch(/2 MB/);
    expect(changeCount(PREVIEW.rows)).toBe(2);
  });
});

describe('ImportPage', () => {
  it('is not available to Store Managers', async () => {
    renderPage(<ImportPage />, 'Manager', () => undefined);
    expect(screen.getByText('Not available for your role')).toBeInTheDocument();
    expect(screen.queryByText('choose a file')).not.toBeInTheDocument();
  });

  it('previews a file with errors and offers no Apply', async () => {
    const { fetchMock } = renderPage(<ImportPage />, 'Planner', (url) => (url === '/api/import/stock' ? jsonResponse(WITH_ERRORS) : undefined));
    await userEvent.upload(screen.getByLabelText('choose a file'), csv());
    expect(await screen.findByText('Unknown SKU')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Apply/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Fix the 1 error/)).toBeInTheDocument();
    await expectAccessible();
    const body = JSON.parse(String(callsTo(fetchMock, '/import/stock')[0][1]?.body)) as { mode: string; fileName: string; contentBase64: string };
    expect(body.mode).toBe('preview');
    expect(body.fileName).toBe('stock.csv');
    expect(atob(body.contentBase64)).toContain('GRO-002');
  });

  it('applies a clean preview and shows the IMP reference', async () => {
    const { fetchMock } = renderPage(<ImportPage />, 'OpsHead', (url, init) => {
      if (url !== '/api/import/stock') return undefined;
      const mode = (JSON.parse(String(init?.body)) as { mode: string }).mode;
      return jsonResponse(mode === 'apply' ? { ...PREVIEW, mode: 'apply', reference: 'IMP-000007' } : PREVIEW);
    });
    await userEvent.upload(screen.getByLabelText('choose a file'), csv());
    await userEvent.click(await screen.findByRole('button', { name: 'Apply 2 changes' }));
    expect(await screen.findByText('IMP-000007')).toBeInTheDocument();
    expect(callsTo(fetchMock, '/import/stock')).toHaveLength(2);
  });

  it('rejects a wrong file type without uploading', async () => {
    const { fetchMock } = renderPage(<ImportPage />, 'Planner', () => undefined);
    await userEvent.upload(screen.getByLabelText('choose a file'), new File(['x'], 'notes.txt', { type: 'text/plain' }), {
      applyAccept: false,
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a .csv or .xlsx file.');
    expect(callsTo(fetchMock, '/import/stock')).toHaveLength(0);
  });
});
