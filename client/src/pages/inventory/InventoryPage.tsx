/**
 * pages/inventory/InventoryPage.tsx
 * The Inventory explorer: every product at every location, with
 *   - search (product name or SKU, as you type, debounced 300 ms)
 *   - filters: region and location (the global switchers), category, status
 *   - sortable columns and pagination (both done by the API)
 *   - "Export CSV" / "Export Excel" of the current filtered view (all pages, not just this one)
 * Filters live in the URL (see inventoryParams.ts); the region is mirrored there too.
 */
import { Download, FileSpreadsheet, PackageSearch, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { exportInventoryCsv, useInventory, type InventoryFilters, type InventoryQuery, type InventorySortField } from '../../api/inventory';
import { useCategories } from '../../api/queries';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { SelectField, TextField } from '../../components/ui/Fields';
import { PageHeader } from '../../components/ui/PageHeader';
import { STATUS_META, STATUS_ORDER, StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { apiDownload, ApiError } from '../../lib/api';
import { formatCurrency, formatDaysOfCover, formatNumber } from '../../lib/format';
import type { InventoryRow, StockStatus } from '../../lib/types';
import { REGIONS, isRegion, useLocationScope, type Region } from '../../state/LocationScope';
import {
  DEFAULT_INVENTORY_STATE,
  hasActiveFilters,
  PAGE_SIZES,
  parseInventoryParams,
  toInventoryParams,
  type InventoryUrlState,
} from './inventoryParams';

/** Numbers are most useful biggest-first, text A-Z. */
const DESC_FIRST: InventorySortField[] = ['quantityOnHand', 'available', 'stockValue', 'lastUpdated'];

const num = (value: number) => <span className="tabular-nums">{formatNumber(value)}</span>;

const COLUMNS: Column<InventoryRow>[] = [
  {
    id: 'product',
    header: 'Product',
    sortField: 'productName',
    cell: (r) => (
      <div className="min-w-[7.5rem]">
        <Link to={`/products/${r.productId}`} className="rounded font-medium text-slate-900 hover:text-primary hover:underline">
          {r.productName}
        </Link>
        <p className="font-mono text-xs text-slate-500">{r.sku}</p>
      </div>
    ),
  },
  { id: 'category', header: 'Category', sortField: 'category', hideBelow: 'xl', cell: (r) => r.category },
  {
    id: 'location',
    header: 'Location',
    sortField: 'locationName',
    hideBelow: 'md',
    cell: (r) => <span className="whitespace-nowrap">{r.locationName}</span>,
  },
  { id: 'onHand', header: 'On hand', sortField: 'quantityOnHand', align: 'right', hideBelow: 'lg', cell: (r) => num(r.quantityOnHand) },
  { id: 'available', header: 'Available', sortField: 'available', align: 'right', cell: (r) => num(r.available) },
  { id: 'reorder', header: 'Reorder pt', align: 'right', hideBelow: 'xl', cell: (r) => num(r.reorderPoint) },
  {
    id: 'cover',
    header: 'Days of cover',
    sortField: 'daysOfCover',
    align: 'right',
    hideBelow: 'md',
    cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatDaysOfCover(r.daysOfCover)}</span>,
  },
  {
    id: 'value',
    header: 'Stock value',
    sortField: 'stockValue',
    align: 'right',
    hideBelow: 'xl',
    cell: (r) => <span className="tabular-nums">{formatCurrency(r.stockValue)}</span>,
  },
  { id: 'status', header: 'Status', sortField: 'status', cell: (r) => <StatusBadge status={r.status} /> },
];

export function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseInventoryParams(params), [params]);
  const { locationId, setLocationId, locations, isLocked, currentLocation, region, setRegion } = useLocationScope();
  const { data: categories = [] } = useCategories();
  const toast = useToast();
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null);
  const visibleLocations = region ? locations.filter((l) => l.region === region) : locations;

  const update = (patch: Partial<InventoryUrlState>, replace = false) => {
    setParams(toInventoryParams({ ...state, ...patch }), { replace });
  };

  // Search box: local text for instant typing, pushed to the URL after a 300 ms pause.
  const [searchText, setSearchText] = useState(state.search);
  const debouncedSearch = useDebouncedValue(searchText, 300);
  useEffect(() => setSearchText(state.search), [state.search]); // e.g. top-bar search, back button
  useEffect(() => {
    if (debouncedSearch.trim() !== state.search) update({ search: debouncedSearch.trim(), page: 1 }, true);
    // Intentionally depends only on the debounced text: we react when the user pauses typing.
  }, [debouncedSearch]);

  // Changing location or region in the top bar starts again from page 1.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (state.page !== 1) update({ page: 1 }, true);
    // Intentionally depends only on the scope: reset paging when it changes.
  }, [locationId, region]);

  // Region <-> URL. A shared link with ?region=South sets the global region once on arrival;
  // after that the global switcher is the source of truth and the URL follows it.
  const regionFromUrlApplied = useRef(false);
  useEffect(() => {
    if (!regionFromUrlApplied.current) {
      regionFromUrlApplied.current = true;
      if (state.region && !isLocked && state.region !== region) {
        setRegion(state.region);
        return;
      }
    }
    if (state.region !== (region ?? '')) update({ region: region ?? '' }, true);
    // Intentionally depends only on the scope's region.
  }, [region]);

  // `region` is sent to the API as well (the shared InventoryFilters type predates it).
  const filters: InventoryFilters & { region?: Region } = {
    search: state.search || undefined,
    locationId,
    region,
    category: state.category || undefined,
    status: state.status || undefined,
    sort: state.sort,
    order: state.order,
  };
  const query: InventoryQuery & { region?: Region } = { ...filters, page: state.page, pageSize: state.pageSize };
  const inventory = useInventory(query);
  const data = inventory.data;

  const onSort = (field: string) => {
    const sortField = field as InventorySortField;
    const order =
      state.sort === sortField ? (state.order === 'asc' ? 'desc' : 'asc') : DESC_FIRST.includes(sortField) ? 'desc' : 'asc';
    update({ sort: sortField, order, page: 1 });
  };

  const onExport = async (format: 'csv' | 'xlsx') => {
    setExporting(format);
    try {
      if (format === 'csv') await exportInventoryCsv(filters);
      else await apiDownload('/inventory/export.xlsx', { ...filters }, 'inventory.xlsx');
      toast.success(`Exported ${formatNumber(data?.total ?? 0)} items to ${format === 'csv' ? 'CSV' : 'Excel'}`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Export failed. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const clearFilters = () => {
    setSearchText('');
    update({ ...DEFAULT_INVENTORY_STATE, region: state.region, sort: state.sort, order: state.order, pageSize: state.pageSize });
  };

  return (
    <>
      <PageHeader
        title="Inventory explorer"
        description="Search, filter and export stock levels across locations."
        actions={
          <>
            <Button
              variant="secondary"
              icon={Download}
              loading={exporting === 'csv'}
              disabled={!data || data.total === 0 || exporting !== null}
              onClick={() => void onExport('csv')}
            >
              Export CSV
            </Button>
            <Button
              variant="secondary"
              icon={FileSpreadsheet}
              loading={exporting === 'xlsx'}
              disabled={!data || data.total === 0 || exporting !== null}
              onClick={() => void onExport('xlsx')}
            >
              Export Excel
            </Button>
          </>
        }
      />

      {/* Filters */}
      <Card className="mb-4 p-4">
        <div
          className={
            isLocked
              ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end'
              : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto] xl:items-end'
          }
        >
          <TextField
            label="Search"
            type="search"
            leadingIcon={Search}
            placeholder="Product name or SKU"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            containerClassName={isLocked ? 'sm:col-span-2 lg:col-span-1' : 'sm:col-span-2 lg:col-span-3 xl:col-span-1'}
          />
          {!isLocked && (
            <SelectField
              label="Region"
              value={region ?? ''}
              onChange={(e) => setRegion(isRegion(e.target.value) ? e.target.value : undefined)}
            >
              <option value="">All regions</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </SelectField>
          )}
          <SelectField
            label="Location"
            value={locationId ?? ''}
            disabled={isLocked}
            onChange={(e) => setLocationId(e.target.value ? Number(e.target.value) : undefined)}
          >
            {isLocked ? (
              <option value={locationId ?? ''}>{currentLocation?.name ?? 'Your location'}</option>
            ) : (
              <>
                <option value="">{region ? `All ${region} locations` : 'All locations'}</option>
                {visibleLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </>
            )}
          </SelectField>
          <SelectField label="Category" value={state.category} onChange={(e) => update({ category: e.target.value, page: 1 })}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Status"
            value={state.status}
            onChange={(e) => update({ status: e.target.value as StockStatus | '', page: 1 })}
          >
            <option value="">All statuses</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </SelectField>
          <Button
            variant="ghost"
            icon={X}
            onClick={clearFilters}
            disabled={!hasActiveFilters(state)}
            className="sm:col-span-2 lg:col-span-1"
          >
            Clear
          </Button>
        </div>
      </Card>

      {/* Result summary + page size */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p aria-live="polite">
          {data ? (
            <>
              <span className="font-medium tabular-nums text-slate-900">{formatNumber(data.total)}</span>{' '}
              {data.total === 1 ? 'item' : 'items'}
              {currentLocation
                ? ` at ${currentLocation.name}`
                : region
                  ? ` across ${region} region locations`
                  : ' across all locations'}
              {inventory.isFetching && !inventory.isPending && <span className="text-slate-500"> · updating…</span>}
            </>
          ) : (
            'Loading items…'
          )}
        </p>
        <label className="flex items-center gap-2">
          Rows per page
          <select
            value={state.pageSize}
            onChange={(e) => update({ pageSize: Number(e.target.value), page: 1 })}
            className="h-8 rounded-lg border border-slate-300 bg-white pl-2 pr-7 text-sm"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <DataTable
        caption="Inventory items"
        columns={COLUMNS}
        rows={data?.items ?? []}
        getRowId={(r) => r.id}
        loading={inventory.isPending}
        skeletonRows={Math.min(state.pageSize, 10)}
        sort={{ field: state.sort, order: state.order }}
        onSortChange={onSort}
        error={
          inventory.isError ? (
            <ErrorState
              message={inventory.error instanceof Error ? inventory.error.message : undefined}
              onRetry={() => void inventory.refetch()}
            />
          ) : undefined
        }
        empty={
          <EmptyState
            icon={PackageSearch}
            title="No items match your filters"
            description="Try a different search term, or clear the filters to see everything."
            action={
              hasActiveFilters(state) && (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )
            }
          />
        }
        pagination={
          data
            ? {
                page: data.page,
                pageSize: data.pageSize,
                total: data.total,
                totalPages: data.totalPages,
                onPageChange: (page) => update({ page }),
              }
            : undefined
        }
      />
    </>
  );
}
