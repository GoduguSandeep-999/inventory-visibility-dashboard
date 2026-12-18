/**
 * components/layout/navigation.ts
 * The main navigation, defined once and used by the sidebar, the mobile drawer and the
 * top bar's section title.
 */
import {
  ArrowLeftRight,
  Bell,
  ClipboardList,
  RefreshCcw,
  BellRing,
  Boxes,
  FileSpreadsheet,
  History,
  Home,
  ShoppingCart,
  Sparkles,
  Upload,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../../lib/types';

export type NavGroup = 'Overview' | 'Act' | 'Admin';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Extra path prefixes that belong to this section (e.g. product pages -> Inventory). */
  matches?: string[];
  /** Menu group heading. */
  group: NavGroup;
  /** Roles that see this item. Omitted = everyone. The server enforces the same rule. */
  roles?: Role[];
}

const ACTORS: Role[] = ['Planner', 'OpsHead'];

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, group: 'Overview' },
  { to: '/inventory', label: 'Inventory', icon: Boxes, matches: ['/products'], group: 'Overview' },
  { to: '/alerts', label: 'Alerts', icon: Bell, group: 'Overview' },
  { to: '/ai', label: 'AI Insights', icon: Sparkles, group: 'Overview' },
  { to: '/transfers', label: 'Transfers', icon: ArrowLeftRight, group: 'Act' },
  { to: '/purchase-orders', label: 'Purchase orders', icon: ShoppingCart, group: 'Act' },
  { to: '/backorders', label: 'Backorders', icon: ClipboardList, group: 'Act' },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet, group: 'Act' },
  { to: '/import', label: 'Import stock', icon: Upload, group: 'Admin', roles: ACTORS },
  { to: '/notifications', label: 'Notifications', icon: BellRing, group: 'Admin', roles: ACTORS },
  { to: '/sync', label: 'Data sync', icon: RefreshCcw, group: 'Admin', roles: ACTORS },
  { to: '/activity', label: 'Activity log', icon: History, group: 'Admin', roles: ACTORS },
];

/** The menu items a role may see. */
export function navItemsFor(role: Role | undefined): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.roles || (role !== undefined && item.roles.includes(role)));
}

/** The nav item a URL belongs to, or undefined (e.g. on the 404 page). */
export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) =>
    item.to === '/'
      ? pathname === '/'
      : [item.to, ...(item.matches ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`)),
  );
}
