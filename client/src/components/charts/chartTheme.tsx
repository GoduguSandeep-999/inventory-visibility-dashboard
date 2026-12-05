/**
 * components/charts/chartTheme.tsx
 * Shared look for every chart, so they read as one system:
 *   - quiet grid and axes (slate), 12px tick labels, 2px lines, 4px rounded bar ends
 *   - SERIES colours: a validated blue/orange pair for non-status data (stock in/out,
 *     warehouse/store). Status data uses STATUS_META colours instead.
 *   - ChartTooltip: one tooltip card design; text uses ink colours, and a small swatch
 *     next to each row carries the series identity (text is never coloured).
 *   - ChartLegend: a legend in plain HTML (swatch + label), used by every multi-series chart.
 *   - ChartDataTable: a screen-reader-only table of the chart's numbers.
 */
import type { ReactNode } from 'react';

export const AXIS_TICK = { fontSize: 12, fill: '#64748B' };
export const AXIS_LABEL = { fontSize: 12, fill: '#475569' };
export const GRID_COLOR = '#E2E8F0';
export const PRIMARY = '#1E3A8A';

/** Charts animate in, unless the user asked their OS to reduce motion. */
export const ANIMATE =
  typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Validated categorical pair (light mode): distinct for normal and colour-blind vision. */
export const SERIES = { blue: '#2A78D6', orange: '#EB6834' };

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
}

export function ChartTooltip({ title, rows, footer }: { title: string; rows: TooltipRow[]; footer?: ReactNode }) {
  return (
    <div className="min-w-[10rem] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 font-medium text-slate-900">{title}</p>
      <dl className="space-y-0.5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-slate-600">
              {row.color && <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: row.color }} aria-hidden="true" />}
              {row.label}
            </dt>
            <dd className="font-medium tabular-nums text-slate-900">{row.value}</dd>
          </div>
        ))}
      </dl>
      {footer && <div className="mt-1 border-t border-slate-100 pt-1 text-xs text-slate-500">{footer}</div>}
    </div>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string; icon?: ReactNode }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Legend">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.icon}
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Screen-reader-only table so the chart's data is accessible without seeing it.
 * The sr-only class goes on a wrapping <div>: tables ignore the 1px height / overflow clipping
 * that sr-only relies on, so a hidden 90-row table would otherwise stretch the page.
 */
export function ChartDataTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: (string | number)[][] }) {
  return (
    <div className="sr-only">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
