/**
 * components/ui/Skeleton.tsx
 * Grey placeholder blocks shown while data loads, shaped like the real content, so the page
 * doesn't jump when the data arrives. Hidden from screen readers (aria-hidden); loading
 * regions announce themselves with aria-busy instead. The pulse animation turns off for users
 * who prefer reduced motion.
 */
import { cn } from '../../lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none', className)}
    />
  );
}
