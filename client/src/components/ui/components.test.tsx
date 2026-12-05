/**
 * components/ui/components.test.tsx
 * Behaviour of the reusable components: accessible labels, sorting, pagination, KPI deltas.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, type Column } from './DataTable';
import { KpiCard } from './KpiCard';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('always shows a text label, not just a colour', () => {
    render(
      <>
        <StatusBadge status="Healthy" />
        <StatusBadge status="Low" />
        <StatusBadge status="OutOfStock" />
        <StatusBadge status="Overstock" />
      </>,
    );
    for (const label of ['Healthy', 'Low stock', 'Out of stock', 'Overstock']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });
});

describe('KpiCard', () => {
  it('shows the value and a signed % change', () => {
    render(<KpiCard label="Stock value" value="₹1.56 Cr" change={{ value: 100, percent: 21 }} />);
    expect(screen.getByText('₹1.56 Cr')).toBeInTheDocument();
    expect(screen.getByText('+21%')).toBeInTheDocument();
    expect(screen.getByText(/Stock value is up \+21% vs last 30 days/)).toBeInTheDocument();
  });

  it('colours an increase red when down is good', () => {
    render(<KpiCard label="Out of stock" value="14" change={{ value: 12, percent: 600 }} trend="down-is-good" />);
    expect(screen.getByText('+600%').parentElement).toHaveClass('text-red-700');
  });

  it('falls back to the absolute change when % is unavailable', () => {
    render(<KpiCard label="Out of stock" value="5" change={{ value: 5, percent: null }} formatChange={(v) => `+${v}`} />);
    expect(screen.getByText('+5')).toBeInTheDocument();
  });

  it('shows "No change" for zero', () => {
    render(<KpiCard label="SKUs" value="60" change={{ value: 0, percent: 0 }} />);
    expect(screen.getByText('No change')).toBeInTheDocument();
  });
});

interface Row {
  id: number;
  name: string;
  qty: number;
}

const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', cell: (r) => r.name, sortField: 'name' },
  { id: 'qty', header: 'Qty', cell: (r) => r.qty, align: 'right' },
];

describe('DataTable', () => {
  it('renders rows inside a captioned table', () => {
    render(<DataTable caption="Things" columns={columns} rows={[{ id: 1, name: 'Mouse', qty: 3 }]} getRowId={(r) => r.id} />);
    const table = screen.getByRole('table', { name: 'Things' });
    expect(within(table).getByText('Mouse')).toBeInTheDocument();
  });

  it('announces sort state and reports sort clicks', async () => {
    const onSortChange = vi.fn();
    render(
      <DataTable
        caption="Things"
        columns={columns}
        rows={[]}
        getRowId={(r) => r.id}
        sort={{ field: 'name', order: 'asc' }}
        onSortChange={onSortChange}
        empty={<p>Nothing here</p>}
      />,
    );
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(onSortChange).toHaveBeenCalledWith('name');
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('paginates', async () => {
    const onPageChange = vi.fn();
    render(
      <DataTable
        caption="Things"
        columns={columns}
        rows={[{ id: 1, name: 'A', qty: 1 }]}
        getRowId={(r) => r.id}
        pagination={{ page: 1, pageSize: 20, total: 45, totalPages: 3, onPageChange }}
      />,
    );
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Previous/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});
