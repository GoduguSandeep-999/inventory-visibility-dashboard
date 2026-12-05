/**
 * components/ui/EmptyState.tsx and ErrorState
 * What to show when there's nothing to show, or when loading failed. Always explain WHY and
 * what to do next ("Try clearing filters", "Retry"), never just a blank area.
 */
import { AlertCircle, Inbox, RefreshCw, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-12',
        className,
      )}
    >
      <div className={cn('rounded-full bg-slate-100 text-slate-500', compact ? 'p-2.5' : 'p-3')}>
        <Icon className={compact ? 'h-5 w-5' : 'h-6 w-6'} aria-hidden="true" />
      </div>
      <div className="max-w-sm">
        <p className="font-semibold text-slate-900">{title}</p>
        {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'We couldn’t load this data.',
  onRetry,
  compact = false,
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={className}>
      <EmptyState
        icon={AlertCircle}
        title={title}
        description={message}
        compact={compact}
        action={
          onRetry && (
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>
              Try again
            </Button>
          )
        }
      />
    </div>
  );
}
