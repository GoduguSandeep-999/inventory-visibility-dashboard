/**
 * components/charts/LocationStockChart.tsx
 * Horizontal bars of stock value per location, largest first. Horizontal so long location
 * names stay readable. Bars are coloured by location type (warehouse vs store) with a legend.
 */
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency, formatCurrencyCompact, formatNumber } from '../../lib/format';
import type { LocationStock } from '../../lib/types';
import { ANIMATE, AXIS_LABEL, AXIS_TICK, ChartDataTable, ChartLegend, ChartTooltip, GRID_COLOR, SERIES } from './chartTheme';

const TYPE_COLOR = { Warehouse: SERIES.blue, Store: SERIES.orange } as const;

const MAX_LABEL = 20;

/**
 * "Mumbai Central Warehouse" -> "Mumbai Central" (the type is shown by colour + legend + tooltip).
 * Long names are cut with "…" so each label stays on one line; the tooltip shows the full name.
 */
const shortName = (name: string) => {
  const short = name.replace(/ (Warehouse|Store)$/, '');
  return short.length > MAX_LABEL ? `${short.slice(0, MAX_LABEL - 1).trimEnd()}…` : short;
};

export function LocationStockChart({ data }: { data: LocationStock[] }) {
  const rows = data.map((d) => ({ ...d, shortName: shortName(d.locationName) }));
  const types = [...new Set(data.map((d) => d.locationType))];

  return (
    <div className="flex h-full flex-col">
      {types.length > 1 && (
        <ChartLegend items={types.map((t) => ({ label: `${t}s`, color: TYPE_COLOR[t] }))} />
      )}
      <div className="min-h-0 flex-1 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 20, left: 4 }} barCategoryGap="30%" accessibilityLayer>
            <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={formatCurrencyCompact}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: GRID_COLOR }}
              label={{ value: 'Stock value (₹)', position: 'insideBottom', offset: -14, ...AXIS_LABEL }}
            />
            <YAxis type="category" dataKey="shortName" tick={AXIS_TICK} tickLine={false} axisLine={false} width={150} interval={0} />
            <Tooltip
              cursor={{ fill: '#F1F5F9' }}
              content={({ active, payload }) => {
                const row = active && payload?.[0] ? (payload[0].payload as LocationStock) : null;
                if (!row) return null;
                return (
                  <ChartTooltip
                    title={row.locationName}
                    rows={[
                      { label: 'Stock value', value: formatCurrency(row.value), color: TYPE_COLOR[row.locationType] },
                      { label: 'Units on hand', value: formatNumber(row.units) },
                      { label: 'Type', value: row.locationType },
                    ]}
                  />
                );
              }}
            />
            <Bar isAnimationActive={ANIMATE} dataKey="value" name="Stock value" radius={[0, 4, 4, 0]} maxBarSize={28}>
              {rows.map((row) => (
                <Cell key={row.locationId} fill={TYPE_COLOR[row.locationType]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Stock by location"
        headers={['Location', 'Type', 'Stock value', 'Units']}
        rows={data.map((d) => [d.locationName, d.locationType, formatCurrency(d.value), formatNumber(d.units)])}
      />
    </div>
  );
}
