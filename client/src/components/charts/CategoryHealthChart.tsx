/**
 * components/charts/CategoryHealthChart.tsx
 * Stacked bars: for each category, how many items are Healthy / Low / Out of stock /
 * Overstock. Uses the status colours (they carry meaning). Identity never relies on colour
 * alone: there's a legend with status icons, a 2px white gap between segments, and the
 * tooltip lists every status by name.
 */
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '../../lib/format';
import type { CategoryHealth } from '../../lib/types';
import { STATUS_META, STATUS_ORDER } from '../ui/StatusBadge';
import { ANIMATE, AXIS_LABEL, AXIS_TICK, ChartDataTable, ChartLegend, ChartTooltip, GRID_COLOR } from './chartTheme';

/** X-axis label that wraps long category names ("Home & Kitchen") onto two lines. */
function CategoryTick({ x = 0, y = 0, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const words = (payload?.value ?? '').split(' ');
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : words;
  return (
    <text x={x} y={y + 12} textAnchor="middle" fontSize={AXIS_TICK.fontSize} fill={AXIS_TICK.fill}>
      {lines.map((line, i) => (
        <tspan key={line} x={x} dy={i === 0 ? 0 : 14}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

export function CategoryHealthChart({ data }: { data: CategoryHealth[] }) {
  const lastStatus = STATUS_ORDER[STATUS_ORDER.length - 1];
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
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 8 }} barCategoryGap="28%" accessibilityLayer>
            <CartesianGrid stroke={GRID_COLOR} vertical={false} />
            <XAxis dataKey="category" tick={<CategoryTick />} tickLine={false} axisLine={{ stroke: GRID_COLOR }} interval={0} height={40} />
            <YAxis
              allowDecimals={false}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={48}
              label={{ value: 'Items', angle: -90, position: 'insideLeft', offset: 4, style: { textAnchor: 'middle' }, ...AXIS_LABEL }}
            />
            <Tooltip
              cursor={{ fill: '#F1F5F9' }}
              content={({ active, payload }) => {
                const row = active && payload?.[0] ? (payload[0].payload as CategoryHealth) : null;
                if (!row) return null;
                const total = STATUS_ORDER.reduce((sum, s) => sum + row[s], 0);
                return (
                  <ChartTooltip
                    title={row.category}
                    rows={STATUS_ORDER.map((s) => ({
                      label: STATUS_META[s].label,
                      value: formatNumber(row[s]),
                      color: STATUS_META[s].chartColor,
                    }))}
                    footer={`${formatNumber(total)} items in total`}
                  />
                );
              }}
            />
            {STATUS_ORDER.map((s) => (
              <Bar isAnimationActive={ANIMATE}
                key={s}
                dataKey={s}
                name={STATUS_META[s].label}
                stackId="health"
                fill={STATUS_META[s].chartColor}
                stroke="#fff"
                strokeWidth={2}
                radius={s === lastStatus ? [4, 4, 0, 0] : 0}
                maxBarSize={56}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Stock health by category"
        headers={['Category', ...STATUS_ORDER.map((s) => STATUS_META[s].label)]}
        rows={data.map((row) => [row.category, ...STATUS_ORDER.map((s) => row[s])])}
      />
    </div>
  );
}
