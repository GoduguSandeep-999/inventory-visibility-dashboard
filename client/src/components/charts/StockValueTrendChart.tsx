/**
 * components/charts/StockValueTrendChart.tsx
 * Area chart of total stock value (at cost) for each day of the chosen range (30/60/90 days).
 * One series, so no legend: the card title names it. A dashed line marks the average over the
 * range, so "above / below normal" reads at a glance. Hovering shows a crosshair and the exact
 * value (₹), units and the difference from the average for that day.
 */
import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency, formatCurrencyCompact, formatDate, formatNumber, formatShortDate } from '../../lib/format';
import type { DailyStockPoint } from '../../lib/types';
import { ANIMATE, AXIS_LABEL, AXIS_TICK, ChartDataTable, ChartTooltip, GRID_COLOR, PRIMARY, REFERENCE_COLOR } from './chartTheme';

export function averageValue(data: DailyStockPoint[]): number {
  return data.length === 0 ? 0 : data.reduce((sum, p) => sum + p.value, 0) / data.length;
}

export function StockValueTrendChart({ data }: { data: DailyStockPoint[] }) {
  const gradientId = `stockValueFill-${useId().replace(/:/g, '')}`;
  const average = averageValue(data);

  return (
    <>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: 4 }} accessibilityLayer>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.28} />
              <stop offset="70%" stopColor={PRIMARY} stopOpacity={0.06} />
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
          />
          <YAxis
            tickFormatter={formatCurrencyCompact}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={72}
            domain={['auto', 'auto']}
            label={{ value: 'Stock value (₹)', angle: -90, position: 'insideLeft', offset: 2, style: { textAnchor: 'middle' }, ...AXIS_LABEL }}
          />
          <Tooltip
            cursor={{ stroke: '#94A3B8', strokeDasharray: '4 4' }}
            content={({ active, payload }) => {
              const point = active && payload?.[0] ? (payload[0].payload as DailyStockPoint) : null;
              if (!point) return null;
              const diff = point.value - average;
              return (
                <ChartTooltip
                  title={formatDate(point.date)}
                  rows={[
                    { label: 'Stock value', value: formatCurrency(point.value), color: PRIMARY },
                    { label: 'Units on hand', value: formatNumber(point.units) },
                  ]}
                  footer={`${diff >= 0 ? '+' : '−'}${formatCurrencyCompact(Math.abs(diff))} vs average`}
                />
              );
            }}
          />
          {data.length > 1 && (
            <ReferenceLine
              y={average}
              stroke={REFERENCE_COLOR}
              strokeDasharray="5 4"
              ifOverflow="extendDomain"
              label={{ value: `Avg ${formatCurrencyCompact(average)}`, position: 'insideTopRight', fontSize: 11, fill: '#475569' }}
            />
          )}
          <Area
            isAnimationActive={ANIMATE}
            type="monotone"
            dataKey="value"
            name="Stock value"
            stroke={PRIMARY}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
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
