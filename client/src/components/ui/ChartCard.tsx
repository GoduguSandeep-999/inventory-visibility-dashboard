/**
 * components/ui/ChartCard.tsx
 * A card that frames a chart: title, short description, optional actions, and the right
 * state for the data: a skeleton while loading, an error with Retry, a helpful empty
 * message, or the chart itself. Every chart on every page uses this, so they all behave the same.
 */
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Card } from './Card';
import { EmptyState, ErrorState } from './EmptyState';
import { Skeleton } from './Skeleton';

interface ChartCardProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  isEmpty?: boolean;
  emptyMessage?: string;
  /** Minimum height of the chart area in pixels (it grows to fill a taller card). */
  height?: number;
  className?: string;
  children: ReactNode;
}

export function ChartCard({
  title,
  description,
  actions,
  loading = false,
  error = null,
  onRetry,
  isEmpty = false,
  emptyMessage = 'There is no data for the current selection.',
  height = 280,
  className,
  children,
}: ChartCardProps) {
  return (
    <Card className={cn('flex flex-col p-5', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-section text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
        </div>
        {actions}
      </div>
      {/* At least `height` tall, and grows when the card is stretched by its grid row. */}
      <div style={{ minHeight: height }} aria-busy={loading || undefined} className="relative min-w-0 flex-1">
        <div className="absolute inset-0">
        {loading ? (
          <Skeleton className="h-full w-full" />
        ) : error ? (
          <ErrorState message={error} onRetry={onRetry} compact className="flex h-full items-center justify-center" />
        ) : isEmpty ? (
          <EmptyState title="No data" description={emptyMessage} compact className="h-full" />
        ) : (
          children
        )}
        </div>
      </div>
    </Card>
  );
}
