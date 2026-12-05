/**
 * components/ui/DataTable.tsx
 * A reusable, accessible table with sorting, pagination and loading/empty/error states.
 * You describe the columns once and pass rows:
 *
 *   <DataTable columns={[{ id: 'name', header: 'Product', cell: r => r.productName, sortField: 'productName' }]}
 *              rows={items} getRowId={r => r.id} caption="Inventory items" />
 *
 * Accessibility:
 *   - a real <table> with a (visually hidden) <caption> naming the table
 *   - sortable headers are <button>s, and the <th> has aria-sort so screen readers announce
 *     "sorted ascending"
 *   - on narrow screens the table scrolls sideways INSIDE its card (the page never does), and
 *     less important columns can be hidden with `hideBelow`
 * The table doesn't sort or page by itself: it reports clicks (onSortChange / onPageChange)
 * and the page asks the server for the right data. That keeps it correct for large datasets.
 */
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import type { SortOrder } from '../../lib/types';
import { Button } from './Button';
import { Skeleton } from './Skeleton';

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Set to make the column sortable; the value sent to onSortChange. */
  sortField?: string;
  align?: 'left' | 'right';
  /** Hide this column on screens narrower than the breakpoint. */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string | number;
  /** Describes the table for screen readers, e.g. "Inventory items". */
  caption: string;
  loading?: boolean;
  skeletonRows?: number;
  /** Shown instead of rows when there is an error (e.g. <ErrorState/>). */
  error?: ReactNode;
  /** Shown when there are no rows (e.g. <EmptyState/>). */
  empty?: ReactNode;
  sort?: { field: string; order: SortOrder };
  onSortChange?: (field: string) => void;
  pagination?: Pagination;
  className?: string;
}

// Full class names (not built from strings) so Tailwind can find them.
const HIDE_BELOW = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
};

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  caption,
  loading = false,
  skeletonRows = 8,
  error,
  empty,
  sort,
  onSortChange,
  pagination,
  className,
}: DataTableProps<T>) {
  const cellClass = (col: Column<T>) =>
    cn(
      'px-4 py-3',
      col.align === 'right' ? 'text-right' : 'text-left', // <th> is centred by default in browsers
      col.hideBelow && HIDE_BELOW[col.hideBelow],
      col.className,
    );

  const body = (() => {
    if (loading) {
      return Array.from({ length: skeletonRows }, (_, i) => (
        <tr key={`skeleton-${i}`}>
          {columns.map((col) => (
            <td key={col.id} className={cellClass(col)}>
              <Skeleton className={cn('h-4', col.align === 'right' ? 'ml-auto w-12' : 'w-3/4')} />
            </td>
          ))}
        </tr>
      ));
    }
    if (error || rows.length === 0) {
      return (
        <tr>
          <td colSpan={columns.length}>{error ?? empty}</td>
        </tr>
      );
    }
    return rows.map((row) => (
      <tr key={getRowId(row)} className="transition-colors hover:bg-slate-50">
        {columns.map((col) => (
          <td key={col.id} className={cellClass(col)}>
            {col.cell(row)}
          </td>
        ))}
      </tr>
    ));
  })();

  return (
    <div className={cn('overflow-hidden rounded-card border border-slate-200/80 bg-white shadow-card', className)}>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm" aria-busy={loading || undefined}>
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-slate-50">
            <tr>
              {columns.map((col) => {
                const active = sort?.field === col.sortField;
                const SortIcon = !active ? ArrowUpDown : sort?.order === 'asc' ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={col.id}
                    scope="col"
                    aria-sort={
                      col.sortField ? (active ? (sort?.order === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
                    }
                    className={cn(
                      cellClass(col),
                      'whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-600',
                    )}
                  >
                    {col.sortField && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => col.sortField && onSortChange(col.sortField)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded uppercase hover:text-slate-900',
                          active && 'text-slate-900',
                        )}
                      >
                        {col.header}
                        <SortIcon className={cn('h-3.5 w-3.5', !active && 'text-slate-400')} aria-hidden="true" />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">{body}</tbody>
        </table>
      </div>

      {pagination && pagination.total > 0 && !error && (
        <nav
          aria-label="Pagination"
          className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:flex-row"
        >
          <p className="tabular-nums">
            Showing <span className="font-medium text-slate-900">{formatNumber((pagination.page - 1) * pagination.pageSize + 1)}</span>
            {'–'}
            <span className="font-medium text-slate-900">
              {formatNumber(Math.min(pagination.page * pagination.pageSize, pagination.total))}
            </span>{' '}
            of <span className="font-medium text-slate-900">{formatNumber(pagination.total)}</span>
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={ChevronLeft}
              disabled={pagination.page <= 1 || loading}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
            >
              Previous
            </Button>
            <span className="px-1 tabular-nums" aria-live="polite">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.totalPages || loading}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
