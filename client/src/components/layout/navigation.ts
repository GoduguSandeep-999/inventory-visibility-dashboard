/**
 * components/layout/navigation.ts
 * The main navigation, defined once and used by the sidebar, the mobile drawer and the
 * top bar's section title.
 */
import { Bell, Boxes, LayoutDashboard, Sparkles, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Extra path prefixes that belong to this section (e.g. product pages -> Inventory). */
  matches?: string[];
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/inventory', label: 'Inventory', icon: Boxes, matches: ['/products'] },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/ai', label: 'AI Insights', icon: Sparkles },
];

/** The nav item a URL belongs to, or undefined (e.g. on the 404 page). */
export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) =>
    item.to === '/'
      ? pathname === '/'
      : [item.to, ...(item.matches ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`)),
  );
}
