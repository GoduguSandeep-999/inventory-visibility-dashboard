/**
 * components/charts/MovementCharts.tsx
 * Two charts for the Product page, deliberately kept SEPARATE instead of one chart with two
 * y-axes (dual axes make it easy to misread which line belongs to which scale):
 *   - StockLevelChart: closing stock each day (one line)
 *   - DailyMovementChart: units in vs units out each day (two bar series)
 *       "Stock in"  = supplier deliveries (Inbound) + transfers received
 *       "Stock out" = sales (Outbound) + transfers sent
 *     Adjustments are listed in the tooltip.
 * Both share the same dates on the x-axis, so they read top-to-bottom as one story.
 */
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, formatNumber, formatShortDate, formatSignedNumber } from '../../lib/format';
import type { DailyMovementPoint } from '../../lib/types';
import { ANIMATE, AXIS_LABEL, AXIS_TICK, ChartDataTable, ChartLegend, ChartTooltip, GRID_COLOR, PRIMARY, SERIES } from './chartTheme';

const xAxisProps = {
  dataKey: 'date',
  tickFormatter: formatShortDate,
  tick: AXIS_TICK,
  tickLine: false,
  axisLine: { stroke: GRID_COLOR },
  minTickGap: 40,
};

export function StockLevelChart({ data, reorderPoint }: { data: DailyMovementPoint[]; reorderPoint?: number }) {
  return (
    <>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 8 }} accessibilityLayer>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis {...xAxisProps} />
          <YAxis
            allowDecimals={false}
            tickFormatter={formatNumber}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={56}
            label={{ value: 'Units on hand', angle: -90, position: 'insideLeft', offset: 0, style: { textAnchor: 'middle' }, ...AXIS_LABEL }}
          />
          <Tooltip
            cursor={{ stroke: '#94A3B8', strokeDasharray: '4 4' }}
            content={({ active, payload }) => {
              const p = active && payload?.[0] ? (payload[0].payload as DailyMovementPoint) : null;
              if (!p) return null;
              return (
                <ChartTooltip
                  title={formatDate(p.date)}
                  rows={[{ label: 'Closing stock', value: formatNumber(p.stockLevel), color: PRIMARY }]}
                  footer={reorderPoint !== undefined ? `Reorder point: ${formatNumber(reorderPoint)}` : undefined}
                />
              );
            }}
          />
          <Line isAnimationActive={ANIMATE} type="monotone" dataKey="stockLevel" name="Closing stock" stroke={PRIMARY} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
      <ChartDataTable
        caption="Closing stock by day"
        headers={['Date', 'Closing stock']}
        rows={data.map((p) => [formatDate(p.date), p.stockLevel])}
      />
    </>
  );
}

export function DailyMovementChart({ data }: { data: DailyMovementPoint[] }) {
  const rows = data.map((p) => ({ ...p, stockIn: p.inbound + p.transferIn, stockOut: p.outbound + p.transferOut }));
  return (
    <div className="flex h-full flex-col">
      <ChartLegend
        items={[
          { label: 'Stock in (deliveries + transfers in)', color: SERIES.blue },
          { label: 'Stock out (sales + transfers out)', color: SERIES.orange },
        ]}
      />
      <div className="min-h-0 flex-1 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: 8 }} barGap={2} accessibilityLayer>
            <CartesianGrid stroke={GRID_COLOR} vertical={false} />
            <XAxis {...xAxisProps} />
            <YAxis
              allowDecimals={false}
              tickFormatter={formatNumber}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={56}
              label={{ value: 'Units per day', angle: -90, position: 'insideLeft', offset: 0, style: { textAnchor: 'middle' }, ...AXIS_LABEL }}
            />
            <Tooltip
              cursor={{ fill: '#F1F5F9' }}
              content={({ active, payload }) => {
                const p = active && payload?.[0] ? (payload[0].payload as (typeof rows)[number]) : null;
                if (!p) return null;
                return (
                  <ChartTooltip
                    title={formatDate(p.date)}
                    rows={[
                      { label: 'Deliveries', value: formatNumber(p.inbound), color: SERIES.blue },
                      { label: 'Transfers in', value: formatNumber(p.transferIn), color: SERIES.blue },
                      { label: 'Sales', value: formatNumber(p.outbound), color: SERIES.orange },
                      { label: 'Transfers out', value: formatNumber(p.transferOut), color: SERIES.orange },
                      { label: 'Adjustments', value: formatSignedNumber(p.adjustment) },
                    ]}
                  />
                );
              }}
            />
            <Bar isAnimationActive={ANIMATE} dataKey="stockIn" name="Stock in" fill={SERIES.blue} radius={[4, 4, 0, 0]} maxBarSize={10} />
            <Bar isAnimationActive={ANIMATE} dataKey="stockOut" name="Stock out" fill={SERIES.orange} radius={[4, 4, 0, 0]} maxBarSize={10} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Daily stock movements"
        headers={['Date', 'Deliveries', 'Transfers in', 'Sales', 'Transfers out', 'Adjustments']}
        rows={data.map((p) => [formatDate(p.date), p.inbound, p.transferIn, p.outbound, p.transferOut, p.adjustment])}
      />
    </div>
  );
}
