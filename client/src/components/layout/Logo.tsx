/**
 * components/layout/Logo.tsx
 * The product mark (a bar-chart glyph in a deep blue tile) and optional wordmark.
 * LogoLink wraps it in a link to Home ("/"): clicking the logo anywhere in the app shell
 * (desktop sidebar, collapsed sidebar, mobile drawer, mobile top bar) goes to the home page.
 */
import { Link } from 'react-router';
import { cn } from '../../lib/cn';

export const HOME_LINK_LABEL = 'Inventory Visibility, go to home';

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

interface LogoLinkProps {
  collapsed?: boolean;
  inverted?: boolean;
  /** Mark only (no wordmark), e.g. in the mobile top bar. */
  markOnly?: boolean;
  onClick?: () => void;
  className?: string;
}

export function LogoLink({ collapsed = false, inverted = false, markOnly = false, onClick, className }: LogoLinkProps) {
  return (
    <Link
      to="/"
      aria-label={HOME_LINK_LABEL}
      title={collapsed || markOnly ? 'Go to home' : undefined}
      onClick={onClick}
      className={cn(
        'inline-flex shrink-0 rounded-lg transition-opacity hover:opacity-90',
        // Visible keyboard focus; on the dark sidebar the ring needs a dark offset to show.
        inverted
          ? 'focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1739]'
          : 'focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2',
        className,
      )}
    >
      {markOnly ? <LogoMark /> : <Logo collapsed={collapsed} inverted={inverted} />}
    </Link>
  );
}
