/**
 * components/charts/ForecastChart.tsx
 * Phase 2: units sold per day for the last 28 days (solid line) and the forecast for the next
 * 28 days (dashed line), with a dashed marker at today. Two series on ONE scale (both are
 * units per day), so a single axis is correct here.
 */
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ProductForecast } from '../../api/forecast';
import { formatDate, formatDecimal, formatNumber, formatShortDate } from '../../lib/format';
import { ANIMATE, AXIS_LABEL, AXIS_TICK, ChartDataTable, ChartLegend, ChartTooltip, GRID_COLOR, PRIMARY, REFERENCE_COLOR, SERIES } from './chartTheme';

export function ForecastChart({ data }: { data: ProductForecast['series'] }) {
  const firstForecast = data.find((p) => p.forecast !== null)?.date;
  return (
    <div className="flex h-full flex-col">
      <ChartLegend
        items={[
          { label: 'Sold per day (last 28 days)', color: PRIMARY },
          { label: 'Forecast (next 28 days)', color: SERIES.orange },
        ]}
      />
      <div className="min-h-0 flex-1 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 8 }} accessibilityLayer>
            <CartesianGrid stroke={GRID_COLOR} vertical={false} />
            <XAxis dataKey="date" tickFormatter={formatShortDate} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID_COLOR }} minTickGap={40} />
            <YAxis
              allowDecimals={false}
              tickFormatter={formatNumber}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={56}
              label={{ value: 'Units per day', angle: -90, position: 'insideLeft', offset: 0, style: { textAnchor: 'middle' }, ...AXIS_LABEL }}
            />
            {firstForecast && (
              <ReferenceLine x={firstForecast} stroke={REFERENCE_COLOR} strokeDasharray="4 4" label={{ value: 'Today', position: 'insideTopLeft', ...AXIS_LABEL }} />
            )}
            <Tooltip
              cursor={{ stroke: '#94A3B8', strokeDasharray: '4 4' }}
              content={({ active, payload }) => {
                const p = active && payload?.[0] ? (payload[0].payload as ProductForecast['series'][number]) : null;
                if (!p) return null;
                return (
                  <ChartTooltip
                    title={formatDate(p.date)}
                    rows={
                      p.actual !== null
                        ? [{ label: 'Sold', value: formatNumber(p.actual), color: PRIMARY }]
                        : [{ label: 'Forecast', value: formatDecimal(p.forecast ?? 0), color: SERIES.orange }]
                    }
                  />
                );
              }}
            />
            <Line isAnimationActive={ANIMATE} type="monotone" dataKey="actual" name="Sold" stroke={PRIMARY} strokeWidth={2} dot={false} connectNulls={false} />
            <Line
              isAnimationActive={ANIMATE}
              type="monotone"
              dataKey="forecast"
              name="Forecast"
              stroke={SERIES.orange}
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Units sold per day and forecast"
        headers={['Date', 'Sold', 'Forecast']}
        rows={data.map((p) => [formatDate(p.date), p.actual ?? '', p.forecast ?? ''])}
      />
    </div>
  );
}
