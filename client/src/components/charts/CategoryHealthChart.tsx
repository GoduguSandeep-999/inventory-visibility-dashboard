/**
 * components/charts/CategoryHealthChart.tsx
 * Stock health by category as horizontal 100% stacked bars: each category is one bar split
 * into Healthy / Low / Out of stock / Overstock by share of its items, so categories of very
 * different sizes compare fairly ("Grocery has the biggest out-of-stock share"). The item
 * count of each category is shown at the end of its label, and the tooltip lists counts and %.
 * Uses the status colours (they carry meaning). Identity never relies on colour alone: there's
 * a legend with status icons, a white gap between segments, and the tooltip names every status.
 * `onSelect` makes each segment clickable (e.g. open the Inventory explorer filtered to it).
 */
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber, formatPercent } from '../../lib/format';
import type { CategoryHealth, StockStatus } from '../../lib/types';
import { STATUS_META, STATUS_ORDER } from '../ui/StatusBadge';
import { ANIMATE, AXIS_TICK, ChartDataTable, ChartLegend, ChartTooltip, CURSOR_FILL, GRID_COLOR } from './chartTheme';

type ShareRow = CategoryHealth & { total: number; label: string } & Record<`${StockStatus}Pct`, number>;

function toShares(data: CategoryHealth[]): ShareRow[] {
  return data.map((row) => {
    const total = STATUS_ORDER.reduce((sum, s) => sum + row[s], 0);
    const pct = (n: number) => (total === 0 ? 0 : (n / total) * 100);
    return {
      ...row,
      total,
      label: `${row.category} (${formatNumber(total)})`,
      HealthyPct: pct(row.Healthy),
      LowPct: pct(row.Low),
      OutOfStockPct: pct(row.OutOfStock),
      OverstockPct: pct(row.Overstock),
    };
  });
}

/** Pixel height that fits `count` category bars. */
export function categoryChartHeight(count: number): number {
  return Math.max(240, 80 + 34 * count);
}

interface CategoryHealthChartProps {
  data: CategoryHealth[];
  onSelect?: (category: string, status: StockStatus) => void;
}

export function CategoryHealthChart({ data, onSelect }: CategoryHealthChartProps) {
  const rows = toShares(data);
  return (
    <div className="flex h-full flex-col">
      <ChartLegend
        items={STATUS_ORDER.map((s) => {
          const Icon = STATUS_META[s].icon;
          return {
            label: STATUS_META[s].label,
            color: STATUS_META[s].chartColor,
            icon: <Icon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />,
          };
        })}
      />
      <div className="min-h-0 flex-1 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 4, right: 12, bottom: 4, left: 4 }}
            barCategoryGap="26%"
            stackOffset="expand"
            accessibilityLayer
          >
            <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 1]}
              ticks={[0, 0.25, 0.5, 0.75, 1]}
              tickFormatter={(v: number) => `${Math.round(v * 100)}%`}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: GRID_COLOR }}
            />
            <YAxis type="category" dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} width={150} interval={0} />
            <Tooltip
              cursor={{ fill: CURSOR_FILL }}
              content={({ active, payload }) => {
                const row = active && payload?.[0] ? (payload[0].payload as ShareRow) : null;
                if (!row) return null;
                return (
                  <ChartTooltip
                    title={row.category}
                    rows={STATUS_ORDER.map((s) => ({
                      label: STATUS_META[s].label,
                      value: `${formatNumber(row[s])} · ${formatPercent(row[`${s}Pct`])}`,
                      color: STATUS_META[s].chartColor,
                    }))}
                    footer={
                      onSelect
                        ? `${formatNumber(row.total)} items · click a colour to see those items`
                        : `${formatNumber(row.total)} items in total`
                    }
                  />
                );
              }}
            />
            {STATUS_ORDER.map((s, i) => (
              <Bar
                isAnimationActive={ANIMATE}
                key={s}
                dataKey={s}
                name={STATUS_META[s].label}
                stackId="health"
                fill={STATUS_META[s].chartColor}
                stroke="#fff"
                strokeWidth={1.5}
                radius={i === 0 ? [4, 0, 0, 4] : i === STATUS_ORDER.length - 1 ? [0, 4, 4, 0] : 0}
                maxBarSize={22}
                cursor={onSelect ? 'pointer' : undefined}
                onClick={onSelect ? (entry: { payload?: ShareRow }) => entry.payload && onSelect(entry.payload.category, s) : undefined}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-center text-xs text-slate-500" aria-hidden="true">
        Share of items in each category
      </p>
      <ChartDataTable
        caption="Stock health by category (number of items)"
        headers={['Category', ...STATUS_ORDER.map((s) => STATUS_META[s].label), 'Total']}
        rows={rows.map((row) => [row.category, ...STATUS_ORDER.map((s) => row[s]), row.total])}
      />
    </div>
  );
}
