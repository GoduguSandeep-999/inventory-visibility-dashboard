/**
 * components/ui/Card.tsx
 * The white surface every content block sits on: 12px radius, subtle shadow, hairline border.
 */
import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-card border border-slate-200/80 bg-white shadow-card', className)}
      {...rest}
    />
  );
}
