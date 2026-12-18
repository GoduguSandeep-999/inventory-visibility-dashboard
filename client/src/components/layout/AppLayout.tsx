/**
 * components/layout/AppLayout.tsx
 * The frame around every signed-in page: sidebar (desktop) or drawer (mobile), top bar, and
 * the page content (<Outlet/>, filled by the current route).
 * - A "Skip to main content" link is the first thing keyboard users reach.
 * - The sidebar's collapsed state is remembered between visits.
 * - The content area is centred and capped at 1440px, with responsive side padding.
 * - Pages load lazily: <Suspense> shows a skeleton while a page's code downloads, and the
 *   <ErrorBoundary> turns a crashing page into a friendly message (cleared on navigation).
 * - After navigating to a new page, focus moves to the main content and the window scrolls to
 *   the top, so screen-reader and keyboard users start at the new page, not in the old menu.
 */
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { usePersistentState } from '../../hooks/usePersistentState';
import { cn } from '../../lib/cn';
import { ErrorBoundary } from '../ErrorBoundary';
import { PageLoading } from '../PageLoading';
import { MobileDrawer, Sidebar } from './Sidebar';
import { StaleDataBanner } from './StaleDataBanner';
import { TopBar } from './TopBar';

export function AppLayout() {
  const [collapsed, setCollapsed] = usePersistentState('ivd.sidebarCollapsed', false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // On page change: close the mobile drawer, scroll to top, move focus to the content.
  // (Only the path counts: changing filters in the URL's ?query must not steal focus.)
  useEffect(() => {
    setDrawerOpen(false);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main-content"
        className="sr-only z-[70] rounded-lg bg-white px-4 py-2 text-sm font-medium text-primary shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>

      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      <MobileDrawer open={drawerOpen} onClose={closeDrawer} />

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[72px]' : 'lg:pl-60')}>
        <TopBar onOpenMenu={() => setDrawerOpen(true)} />
        <main
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-[1440px] px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          <StaleDataBanner />
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<PageLoading />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
          <footer className="mt-10 flex flex-col gap-1 border-t border-slate-200 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Inventory Visibility Dashboard · Built by Sandeep Godugu</p>
            <p>Figures at cost in ₹ · AI answers are grounded in this data and should be reviewed before acting</p>
          </footer>
        </main>
      </div>
    </div>
  );
}
