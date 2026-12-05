/**
 * components/charts/StockValueTrendChart.tsx
 * Area chart of total stock value (at cost) for each of the last 90 days.
 * One series, so no legend: the card title names it. Hovering shows a crosshair and the
 * exact value and units for that day.
 */
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency, formatCurrencyCompact, formatDate, formatNumber, formatShortDate } from '../../lib/format';
import type { DailyStockPoint } from '../../lib/types';
import { ANIMATE, AXIS_LABEL, AXIS_TICK, ChartDataTable, ChartTooltip, GRID_COLOR, PRIMARY } from './chartTheme';

export function StockValueTrendChart({ data }: { data: DailyStockPoint[] }) {
  return (
    <>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 20, left: 12 }} accessibilityLayer>
          <defs>
            <linearGradient id="stockValueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.16} />
              <stop offset="100%" stopColor={PRIMARY} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID_COLOR} vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatShortDate}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_COLOR }}
            minTickGap={40}
            label={{ value: 'Date', position: 'insideBottom', offset: -14, ...AXIS_LABEL }}
          />
          <YAxis
            tickFormatter={formatCurrencyCompact}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={78}
            domain={['auto', 'auto']}
            label={{ value: 'Stock value (₹)', angle: -90, position: 'insideLeft', offset: -2, style: { textAnchor: 'middle' }, ...AXIS_LABEL }}
          />
          <Tooltip
            cursor={{ stroke: '#94A3B8', strokeDasharray: '4 4' }}
            content={({ active, payload }) => {
              const point = active && payload?.[0] ? (payload[0].payload as DailyStockPoint) : null;
              if (!point) return null;
              return (
                <ChartTooltip
                  title={formatDate(point.date)}
                  rows={[
                    { label: 'Stock value', value: formatCurrency(point.value), color: PRIMARY },
                    { label: 'Units on hand', value: formatNumber(point.units) },
                  ]}
                />
              );
            }}
          />
          <Area isAnimationActive={ANIMATE}
            type="monotone"
            dataKey="value"
            name="Stock value"
            stroke={PRIMARY}
            strokeWidth={2}
            fill="url(#stockValueFill)"
            activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
      <ChartDataTable
        caption="Daily stock value"
        headers={['Date', 'Stock value', 'Units']}
        rows={data.map((p) => [formatDate(p.date), formatCurrency(p.value), formatNumber(p.units)])}
      />
    </>
  );
}
