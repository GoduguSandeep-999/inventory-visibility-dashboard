/**
 * components/charts/LocationStockChart.tsx
 * Horizontal bars of stock value per location, largest first. Horizontal so long location
 * names stay readable. Bars are coloured by location type (warehouse vs store) with a legend.
 *   - `limit`: show only the top N (the card offers "Show all"); the screen-reader table
 *     always lists every location.
 *   - `onSelect`: clicking a bar opens that location (e.g. in the Inventory explorer).
 */
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency, formatCurrencyCompact, formatNumber, formatPercent } from '../../lib/format';
import type { LocationStock } from '../../lib/types';
import {
  ANIMATE,
  AXIS_TICK,
  ChartDataTable,
  ChartLegend,
  ChartTooltip,
  CURSOR_FILL,
  GRID_COLOR,
  LOCATION_TYPE_COLOR,
} from './chartTheme';

const MAX_LABEL = 20;

/**
 * "Mumbai Central Warehouse" -> "Mumbai Central" (the type is shown by colour + legend + tooltip).
 * Long names are cut with "…" so each label stays on one line; the tooltip shows the full name.
 */
const shortName = (name: string) => {
  const short = name.replace(/ (Warehouse|Store)$/, '');
  return short.length > MAX_LABEL ? `${short.slice(0, MAX_LABEL - 1).trimEnd()}…` : short;
};

/** Pixel height that fits `count` bars comfortably (used by the card to size itself). */
export function locationChartHeight(count: number): number {
  return Math.max(240, 70 + 28 * count);
}

interface LocationStockChartProps {
  data: LocationStock[];
  limit?: number;
  onSelect?: (row: LocationStock) => void;
}

export function LocationStockChart({ data, limit, onSelect }: LocationStockChartProps) {
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, d) => sum + d.value, 0);
  const rows = (limit ? sorted.slice(0, limit) : sorted).map((d) => ({ ...d, shortName: shortName(d.locationName) }));
  const types = [...new Set(data.map((d) => d.locationType))];

  return (
    <div className="flex h-full flex-col">
      {types.length > 1 && (
        <ChartLegend items={types.map((t) => ({ label: `${t}s`, color: LOCATION_TYPE_COLOR[t] }))} />
      )}
      <div className="min-h-0 flex-1 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 4, right: 16, bottom: 4, left: 4 }}
            barCategoryGap="24%"
            accessibilityLayer
          >
            <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={formatCurrencyCompact}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: GRID_COLOR }}
            />
            <YAxis type="category" dataKey="shortName" tick={AXIS_TICK} tickLine={false} axisLine={false} width={132} interval={0} />
            <Tooltip
              cursor={{ fill: CURSOR_FILL }}
              content={({ active, payload }) => {
                const row = active && payload?.[0] ? (payload[0].payload as LocationStock) : null;
                if (!row) return null;
                return (
                  <ChartTooltip
                    title={row.locationName}
                    rows={[
                      { label: 'Stock value', value: formatCurrency(row.value), color: LOCATION_TYPE_COLOR[row.locationType] },
                      { label: 'Share of total', value: formatPercent(total ? (row.value / total) * 100 : 0) },
                      { label: 'Units on hand', value: formatNumber(row.units) },
                      { label: 'Type', value: row.locationType },
                    ]}
                    footer={onSelect ? 'Click to open this location’s inventory' : undefined}
                  />
                );
              }}
            />
            <Bar
              isAnimationActive={ANIMATE}
              dataKey="value"
              name="Stock value"
              radius={[0, 4, 4, 0]}
              maxBarSize={22}
              cursor={onSelect ? 'pointer' : undefined}
              onClick={onSelect ? (entry: { payload?: LocationStock }) => entry.payload && onSelect(entry.payload) : undefined}
            >
              {rows.map((row) => (
                <Cell key={row.locationId} fill={LOCATION_TYPE_COLOR[row.locationType]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-center text-xs text-slate-500" aria-hidden="true">
        Stock value at cost (₹)
      </p>
      <ChartDataTable
        caption="Stock by location"
        headers={['Location', 'Type', 'Stock value', 'Units']}
        rows={sorted.map((d) => [d.locationName, d.locationType, formatCurrency(d.value), formatNumber(d.units)])}
      />
    </div>
  );
}
