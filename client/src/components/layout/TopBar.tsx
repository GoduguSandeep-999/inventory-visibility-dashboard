/**
 * components/layout/TopBar.tsx
 * The bar across the top of every page:
 *   [☰ menu + logo (mobile)]  Section title  [freshness] [🔍 Search] [📍 Location] [Region] [User menu]
 *
 * - Global search jumps to the Inventory explorer with the search applied
 *   (/inventory?search=...), so it works from any page.
 * - The location switcher sets the location for every page (see state/LocationScope.tsx).
 *   Managers see their location with a lock icon instead of a dropdown. When a region is
 *   chosen, the location list only offers that region's locations.
 * - The region switcher and the data-freshness pill live in ScopeControls.tsx. On phones the
 *   region switcher moves into the navigation drawer.
 * - On phones (no sidebar) the logo mark appears here and links to Home.
 */
import { ChevronDown, Lock, LogOut, MapPin, Menu, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { ROLE_LABELS, useAuth, useCurrentUser } from '../../auth/AuthContext';
import { useLocationScope } from '../../state/LocationScope';
import { LogoLink } from './Logo';
import { findNavItem } from './navigation';
import { DataFreshness, RegionSwitcher } from './ScopeControls';

function GlobalSearch() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const [term, setTerm] = useState('');
  const inputId = useId();

  // Keep the box in sync with the Inventory page's search (e.g. after the back button).
  useEffect(() => {
    setTerm(pathname === '/inventory' ? (params.get('search') ?? '') : '');
  }, [pathname, params]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const query = term.trim();
    navigate(query ? `/inventory?search=${encodeURIComponent(query)}` : '/inventory');
  };

  return (
    <form role="search" onSubmit={onSubmit} className="hidden w-full max-w-xs md:block">
      <label htmlFor={inputId} className="sr-only">
        Search products by name or SKU
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Search products or SKUs…"
          className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:bg-white"
        />
      </div>
    </form>
  );
}

function LocationSwitcher() {
  const { locationId, setLocationId, locations, currentLocation, isLocked, isLoading, region } = useLocationScope();
  const visible = region ? locations.filter((l) => l.region === region) : locations;
  const selectId = useId();

  if (isLocked) {
    return (
      <div
        className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 sm:max-w-[16rem] sm:shrink-0"
        title="Store Managers can only view their assigned location"
      >
        <Lock className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span className="truncate">
          <span className="sr-only">Location (fixed): </span>
          {currentLocation?.name ?? 'Your location'}
        </span>
      </div>
    );
  }

  return (
    <div className="relative min-w-0 sm:w-56 sm:shrink-0">
      <label htmlFor={selectId} className="sr-only">
        Location
      </label>
      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
      <select
        id={selectId}
        value={locationId ?? ''}
        disabled={isLoading}
        onChange={(e) => setLocationId(e.target.value ? Number(e.target.value) : undefined)}
        className="h-9 w-full max-w-[11rem] cursor-pointer truncate rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-700 sm:max-w-none"
      >
        <option value="">{region ? `All ${region} locations` : 'All locations'}</option>
        {(['Warehouse', 'Store'] as const).map((type) => (
          <optgroup key={type} label={`${type}s`}>
            {visible
              .filter((l) => l.type === type)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function UserMenu() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const { currentLocation, isLocked } = useLocationScope();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close on outside click or Escape (returning focus to the button).
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-slate-100"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-600 text-xs font-semibold text-white ring-2 ring-primary-100">
          {initials(user.name)}
        </span>
        <span className="hidden whitespace-nowrap text-left leading-tight xl:block">
          <span className="block text-sm font-medium text-slate-900">{user.name}</span>
          <span className="block text-xs text-slate-500">{ROLE_LABELS[user.role]}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
        <span className="sr-only">Account menu for {user.name}</span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          className="absolute right-0 z-50 mt-2 w-64 rounded-card border border-slate-200 bg-white p-1 shadow-lg"
        >
          <div className="border-b border-slate-100 px-3 py-3" role="none">
            <p className="text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-sm text-slate-600">{user.email}</p>
            <p className="mt-2 inline-flex rounded-full bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-900">
              {ROLE_LABELS[user.role]}
            </p>
            {isLocked && currentLocation && (
              <p className="mt-2 flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {currentLocation.name}
              </p>
            )}
          </div>
          <button
            type="button"
            role="menuitem"
            autoFocus
            onClick={logout}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { pathname } = useLocation();
  const section = findNavItem(pathname)?.label ?? 'Page';
  const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 shadow-[0_1px_0_0_rgb(15_23_42/0.04)] backdrop-blur sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation"
        className="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <LogoLink markOnly className="lg:hidden" />
      <div className="hidden min-w-0 leading-tight sm:block">
        <p className="truncate text-xs font-medium text-slate-500">
          Inventory Visibility <span aria-hidden="true">/</span> <span className="text-slate-900">{section}</span>
        </p>
        <p className="truncate text-xs text-slate-400">{today}</p>
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
        <DataFreshness className="hidden 2xl:inline-flex" />
        <GlobalSearch />
        <LocationSwitcher />
        <RegionSwitcher className="hidden w-40 shrink-0 sm:block" />
        <UserMenu />
      </div>
    </header>
  );
}
