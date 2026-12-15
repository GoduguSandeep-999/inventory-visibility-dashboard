/**
 * components/charts/StockAgingChart.tsx
 * Stock ageing: how much stock value sits in each "days of cover" bucket (how long the stock
 * on hand will last at the recent sales rate). Buckets read left to right from fast-moving to
 * slow; the slow buckets (over 90 days, no sales in 30 days) are orange because that money is
 * tied up. Out-of-stock items are excluded by the API. Above the chart, two callouts give the
 * headline: days of inventory (DIO) and ₹ tied up in slow stock.
 */
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AgingReport } from '../../api/analytics';
import { formatCurrency, formatCurrencyCompact, formatDecimal, formatNumber, formatPercent } from '../../lib/format';
import { AGING_COLOR, ANIMATE, AXIS_TICK, ChartDataTable, ChartLegend, ChartTooltip, CURSOR_FILL, GRID_COLOR, SERIES } from './chartTheme';

const SLOW = new Set(['90+', 'no-sales']);

/** Short axis labels; the tooltip and table use the API's full label. */
const SHORT: Record<string, string> = {
  '0-7': '0–7 d',
  '8-30': '8–30 d',
  '31-60': '31–60 d',
  '61-90': '61–90 d',
  '90+': '90+ d',
  'no-sales': 'No sales',
};

export function StockAgingChart({ report }: { report: AgingReport }) {
  const total = report.buckets.reduce((sum, b) => sum + b.value, 0);
  const rows = report.buckets.map((b) => ({ ...b, short: SHORT[b.key] ?? b.label }));
  const tiedUpShare = total > 0 ? (report.tiedUpValue / total) * 100 : 0;

  return (
    <div className="flex h-full flex-col">
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200">
          <dt className="text-xs font-medium text-slate-600">Days of inventory (DIO)</dt>
          <dd className="text-lg font-semibold tabular-nums text-slate-900">
            {report.dio === null ? '—' : `${formatDecimal(report.dio)} days`}
          </dd>
        </div>
        <div className="rounded-lg bg-orange-50 px-3 py-2 ring-1 ring-inset ring-orange-600/20">
          <dt className="text-xs font-medium text-orange-900">Tied up in slow stock</dt>
          <dd className="text-lg font-semibold tabular-nums text-slate-900">
            {formatCurrencyCompact(report.tiedUpValue)}
            {total > 0 && <span className="ml-1 text-xs font-medium text-slate-600">({formatPercent(tiedUpShare)} of stock)</span>}
          </dd>
        </div>
      </dl>
      <ChartLegend
        items={[
          { label: 'Selling through (≤ 90 days of cover)', color: AGING_COLOR['31-60'] },
          { label: 'Slow / unsold (cash tied up)', color: SERIES.orange },
        ]}
      />
      <div className="min-h-0 flex-1 pt-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 18, right: 8, bottom: 4, left: 4 }} barCategoryGap="22%" accessibilityLayer>
            <CartesianGrid stroke={GRID_COLOR} vertical={false} />
            <XAxis dataKey="short" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID_COLOR }} interval={0} />
            <YAxis tickFormatter={formatCurrencyCompact} tick={AXIS_TICK} tickLine={false} axisLine={false} width={64} />
            <Tooltip
              cursor={{ fill: CURSOR_FILL }}
              content={({ active, payload }) => {
                const row = active && payload?.[0] ? (payload[0].payload as (typeof rows)[number]) : null;
                if (!row) return null;
                return (
                  <ChartTooltip
                    title={`${row.label} of cover`}
                    rows={[
                      { label: 'Stock value', value: formatCurrency(row.value), color: AGING_COLOR[row.key] },
                      { label: 'Share of stock', value: formatPercent(total ? (row.value / total) * 100 : 0) },
                      { label: 'Items', value: formatNumber(row.items) },
                    ]}
                    footer={SLOW.has(row.key) ? 'Slow stock: consider transfers or promotions' : undefined}
                  />
                );
              }}
            />
            <Bar isAnimationActive={ANIMATE} dataKey="value" name="Stock value" radius={[4, 4, 0, 0]} maxBarSize={48}>
              {rows.map((row) => (
                <Cell key={row.key} fill={AGING_COLOR[row.key] ?? SERIES.blue} />
              ))}
              <LabelList
                dataKey="value"
                position="top"
                formatter={(v: number) => (v > 0 ? formatCurrencyCompact(v) : '')}
                style={{ fontSize: 11, fill: '#475569' }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-center text-xs text-slate-500" aria-hidden="true">
        Days of cover at the last 30 days’ sales rate
      </p>
      <ChartDataTable
        caption="Stock value by days of cover"
        headers={['Days of cover', 'Items', 'Stock value']}
        rows={report.buckets.map((b) => [b.label, b.items, formatCurrency(b.value)])}
      />
    </div>
  );
}
