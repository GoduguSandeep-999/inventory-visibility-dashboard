/**
 * components/PageLoading.tsx
 * Shown for a moment while a page's code is downloaded the first time it is opened
 * (pages are code-split; see App.tsx). Shaped like a page header plus content, so the
 * layout doesn't jump when the page appears.
 */
import { Skeleton } from './ui/Skeleton';

export function PageLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-2 h-4 w-80 max-w-full" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="mt-6 h-72" />
    </div>
  );
}
