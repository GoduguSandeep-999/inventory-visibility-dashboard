/**
 * components/layout/Logo.tsx
 * The product mark (a bar-chart glyph in a deep blue tile) and optional wordmark.
 */
import { cn } from '../../lib/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1E3A8A" />
      <path d="M8 22V14m6 8V10m6 12v-6m6 6V8" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ collapsed = false, inverted = false }: { collapsed?: boolean; inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className={inverted ? 'rounded-lg ring-1 ring-white/30' : undefined} />
      {!collapsed && (
        <span className={cn('leading-tight', inverted ? 'text-white' : 'text-slate-900')}>
          <span className="block text-sm font-semibold">Inventory Visibility</span>
          <span className={cn('block text-xs', inverted ? 'text-primary-100' : 'text-slate-500')}>Dashboard</span>
        </span>
      )}
    </span>
  );
}
