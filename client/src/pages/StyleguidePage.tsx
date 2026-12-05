/**
 * pages/StyleguidePage.tsx
 * A living catalogue of the design system at /styleguide (not in the menu). Useful for
 * checking every reusable component in one place, and for presenting the design system.
 * It uses sample data only.
 */
import { AlertTriangle, Boxes, Download, IndianRupee, Layers, RotateCcw, XCircle } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type Column } from '../components/ui/DataTable';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { SelectField, TextField } from '../components/ui/Fields';
import { KpiCard } from '../components/ui/KpiCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { STATUS_ORDER, StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import { formatCurrencyCompact, formatNumber, formatShortDate, formatSignedNumber } from '../lib/format';
import type { SortOrder, StockStatus } from '../lib/types';

interface SampleRow {
  id: number;
  name: string;
  location: string;
  available: number;
  status: StockStatus;
}

const SAMPLE_ROWS: SampleRow[] = [
  { id: 1, name: 'Wireless Mouse', location: 'Mumbai Central Warehouse', available: 412, status: 'Healthy' },
  { id: 2, name: 'Toor Dal 1kg', location: 'Chennai T. Nagar Store', available: 0, status: 'OutOfStock' },
  { id: 3, name: 'Running Shoes', location: 'Pune Koregaon Park Store', available: 9, status: 'Low' },
  { id: 4, name: 'Dinner Set 18-Piece', location: 'Delhi North Warehouse', available: 188, status: 'Overstock' },
];

const SAMPLE_TREND = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.now() - (29 - i) * 86_400_000).toISOString(),
  value: 14_000_000 + Math.round(Math.sin(i / 4) * 900_000 + i * 40_000),
}));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-section text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

export function StyleguidePage() {
  const toast = useToast();
  const [sort, setSort] = useState<{ field: string; order: SortOrder }>({ field: 'name', order: 'asc' });
  const [loadingDemo, setLoadingDemo] = useState(false);

  const rows = useMemo(() => {
    const dir = sort.order === 'asc' ? 1 : -1;
    return [...SAMPLE_ROWS].sort((a, b) =>
      sort.field === 'available' ? (a.available - b.available) * dir : a.name.localeCompare(b.name) * dir,
    );
  }, [sort]);

  const columns: Column<SampleRow>[] = [
    { id: 'name', header: 'Product', cell: (r) => <span className="font-medium text-slate-900">{r.name}</span>, sortField: 'name' },
    { id: 'location', header: 'Location', cell: (r) => r.location, hideBelow: 'md' },
    { id: 'available', header: 'Available', cell: (r) => <span className="tabular-nums">{formatNumber(r.available)}</span>, sortField: 'available', align: 'right' },
    { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-10">
      <PageHeader
        title="Design system"
        description="Reusable components, colours and states used across the app."
        actions={<Button variant="secondary" icon={RotateCcw} onClick={() => setLoadingDemo((v) => !v)}>Toggle loading</Button>}
      />

      <Section title="Colour tokens">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Primary', 'bg-primary', '#1E3A8A'],
            ['Canvas', 'bg-canvas border border-slate-200', '#F8FAFC'],
            ['Healthy', 'bg-status-healthy', '#15803D'],
            ['Low', 'bg-status-low', '#B45309'],
            ['Out of stock', 'bg-status-out', '#B91C1C'],
            ['Overstock', 'bg-status-over', '#7E22CE'],
          ].map(([name, cls, hex]) => (
            <Card key={name} className="p-3">
              <div className={`h-12 rounded-lg ${cls}`} />
              <p className="mt-2 text-sm font-medium text-slate-900">{name}</p>
              <p className="text-xs tabular-nums text-slate-500">{hex}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button icon={Download}>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Saving</Button>
          <Button size="sm" variant="secondary">Small</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Status badges (icon + label, never colour alone)">
        <div className="flex flex-wrap gap-2">
          {STATUS_ORDER.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
      </Section>

      <Section title="KPI cards">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard loading={loadingDemo} label="Total stock value" value={formatCurrencyCompact(15_556_237)} icon={IndianRupee} change={{ value: 2_702_796, percent: 21 }} />
          <KpiCard loading={loadingDemo} label="Low-stock items" value="39" icon={AlertTriangle} change={{ value: -30, percent: -43.5 }} trend="down-is-good" />
          <KpiCard loading={loadingDemo} label="Out-of-stock items" value="14" icon={XCircle} change={{ value: 12, percent: null }} formatChange={formatSignedNumber} trend="down-is-good" />
          <KpiCard loading={loadingDemo} label="Total SKUs" value="60" icon={Boxes} change={{ value: 0, percent: 0 }} />
        </div>
      </Section>

      <Section title="Chart card">
        <ChartCard title="Stock value trend" description="Closing value at cost, last 30 days" loading={loadingDemo} height={240}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={SAMPLE_TREND} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 12, fill: '#64748B' }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tickFormatter={formatCurrencyCompact} tick={{ fontSize: 12, fill: '#64748B' }} tickLine={false} axisLine={false} width={72} />
              <Tooltip formatter={(v) => [formatCurrencyCompact(Number(v)), 'Stock value']} labelFormatter={(l) => formatShortDate(String(l))} />
              <Line type="monotone" dataKey="value" stroke="#1E3A8A" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </Section>

      <Section title="Data table (sortable, responsive)">
        <DataTable
          caption="Sample inventory"
          columns={columns}
          rows={rows}
          getRowId={(r) => r.id}
          loading={loadingDemo}
          skeletonRows={4}
          sort={sort}
          onSortChange={(field) =>
            setSort((s) => ({ field, order: s.field === field && s.order === 'asc' ? 'desc' : 'asc' }))
          }
          pagination={{ page: 1, pageSize: 20, total: rows.length, totalPages: 1, onPageChange: () => undefined }}
        />
      </Section>

      <Section title="Form fields">
        <Card className="grid gap-4 p-5 sm:grid-cols-3">
          <TextField label="Search" placeholder="Product or SKU" />
          <TextField label="With error" defaultValue="abc" error="Enter a valid number" />
          <SelectField label="Category" defaultValue="">
            <option value="">All categories</option>
            <option>Electronics</option>
          </SelectField>
        </Card>
      </Section>

      <Section title="Empty, error and loading states">
        <div className="grid gap-4 lg:grid-cols-3">
          <Card><EmptyState icon={Layers} title="No items match" description="Try clearing a filter or searching for something else." compact /></Card>
          <Card><ErrorState message="The server didn’t respond." onRetry={() => toast.info('Retrying…')} compact /></Card>
          <Card className="space-y-3 p-5"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /></Card>
        </div>
      </Section>

      <Section title="Toasts">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => toast.success('Alert resolved')}>Success toast</Button>
          <Button variant="secondary" onClick={() => toast.error('Export failed. Please try again.')}>Error toast</Button>
          <Button variant="secondary" onClick={() => toast.info('Data refreshed')}>Info toast</Button>
        </div>
      </Section>
    </div>
  );
}
