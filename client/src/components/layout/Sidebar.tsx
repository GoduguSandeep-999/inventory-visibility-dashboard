/**
 * components/layout/Sidebar.tsx
 * - SidebarNav: the navigation links (shared by the desktop sidebar and mobile drawer), grouped
 *   under Overview / Act / Admin headings, showing only the items the signed-in role may use
 *   (navItemsFor). NavLink marks the current page with aria-current="page".
 * - The logo is a link to Home in every variant (expanded, collapsed, drawer).
 * - Sidebar: the desktop sidebar (lg screens and up). It can collapse to icons only; then
 *   each link keeps an accessible name and a tooltip (title).
 * - MobileDrawer: on small screens the same navigation slides in as a dialog. It traps focus
 *   while open, closes on Escape or backdrop click, and returns focus to the menu button.
 */
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useAlerts } from '../../api/alerts';
import { useAuth } from '../../auth/AuthContext';
import { cn } from '../../lib/cn';
import { useLocationScope } from '../../state/LocationScope';
import { LogoLink } from './Logo';
import { findNavItem, navItemsFor, type NavGroup } from './navigation';
import { RegionSwitcher } from './ScopeControls';

/** Number of Open alerts in the current location scope (shares the Alerts page's cached data). */
function useOpenAlertCount(): number {
  const { locationId } = useLocationScope();
  const { data } = useAlerts(locationId);
  return data?.summary.open ?? 0;
}

const GROUPS: NavGroup[] = ['Overview', 'Act', 'Admin'];

function SidebarNav({ collapsed = false, dark = false }: { collapsed?: boolean; dark?: boolean }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const activeItem = findNavItem(pathname);
  const openAlerts = useOpenAlertCount();
  const baseId = useId();
  const items = navItemsFor(user?.role);

  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto p-3">
      {GROUPS.map((group, groupIndex) => {
        const groupItems = items.filter((item) => item.group === group);
        if (groupItems.length === 0) return null;
        const headingId = `${baseId}-${group}`;
        return (
          <div key={group} className={cn(groupIndex > 0 && 'mt-5')}>
            {/* Collapsed: the heading stays for screen readers; a hairline separates groups visually. */}
            {collapsed && groupIndex > 0 && (
              <div className={cn('mx-3 mb-3 border-t', dark ? 'border-white/10' : 'border-slate-200')} aria-hidden="true" />
            )}
            <p
              id={headingId}
              className={cn(
                'mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider',
                collapsed && 'sr-only',
                dark ? 'text-primary-200/70' : 'text-slate-500',
              )}
            >
              {group}
            </p>
            <ul className="space-y-1" aria-labelledby={headingId}>
              {groupItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeItem?.to === item.to;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      title={collapsed ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'relative flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors',
                        collapsed ? 'justify-center px-0' : 'px-3',
                        dark
                          ? isActive
                            ? 'bg-white/10 text-white shadow-inner focus-visible:ring-sky-300 focus-visible:ring-offset-[#0B1739]'
                            : 'text-primary-100/80 hover:bg-white/5 hover:text-white focus-visible:ring-sky-300 focus-visible:ring-offset-[#0B1739]'
                          : isActive
                            ? 'bg-primary-50 text-primary-900'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                      )}
                    >
                      {isActive && dark && !collapsed && (
                        <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-sky-400" aria-hidden="true" />
                      )}
                      <span className="relative">
                        <Icon
                          className={cn('h-5 w-5 shrink-0', dark ? (isActive ? 'text-sky-300' : 'text-primary-200/70') : isActive ? 'text-primary' : 'text-slate-500')}
                          aria-hidden="true"
                        />
                        {/* Collapsed sidebar: a small dot on the icon instead of the full count pill. */}
                        {item.to === '/alerts' && openAlerts > 0 && collapsed && (
                          <span className={cn('absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2', dark ? 'ring-[#0B1739]' : 'ring-white')} aria-hidden="true" />
                        )}
                      </span>
                      <span className={collapsed ? 'sr-only' : undefined}>{item.label}</span>
                      {item.to === '/alerts' && openAlerts > 0 && (
                        <span
                          className={cn(
                            'ml-auto rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                            dark ? 'bg-red-500 text-white' : 'bg-red-50 text-red-800 ring-1 ring-inset ring-red-600/20',
                            collapsed && 'sr-only',
                          )}
                        >
                          {/* Visible: "70". Screen readers: "Alerts, 70 open alerts" (with a pause, not "Alerts70"). */}
                          <span aria-hidden="true">{openAlerts}</span>
                          <span className="sr-only">, {openAlerts} open alerts</span>
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col bg-gradient-to-b from-[#0B1739] via-[#10224F] to-[#0B1739] transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[72px]' : 'w-60',
      )}
    >
      <div className={cn('flex h-16 items-center border-b border-white/10', collapsed ? 'justify-center' : 'px-5')}>
        <LogoLink collapsed={collapsed} inverted />
      </div>
      <SidebarNav collapsed={collapsed} dark />
      {!collapsed && (
        <div className="mx-3 mb-3 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-primary-100/80">
          <p className="flex items-center gap-1.5 font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            Live inventory
          </p>
          <p className="mt-1 leading-5">Stock levels, alerts and AI answers update as stock moves.</p>
        </div>
      )}
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'flex h-10 w-full items-center gap-3 rounded-lg text-sm font-medium text-primary-100/80 hover:bg-white/5 hover:text-white',
            collapsed ? 'justify-center' : 'px-3',
          )}
        >
          <ToggleIcon className="h-5 w-5" aria-hidden="true" />
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    document.body.style.overflow = 'hidden'; // stop the page behind from scrolling

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      // Focus trap: Tab past the last element wraps to the first (and Shift+Tab the reverse).
      if (event.key === 'Tab' && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl"
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <LogoLink onClick={onClose} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <SidebarNav />
        {/* The top bar has no room for the region filter on phones, so it lives here. */}
        <div className="border-t border-slate-200 p-4 sm:hidden">
          <RegionSwitcher showLabel />
        </div>
      </div>
    </div>
  );
}
