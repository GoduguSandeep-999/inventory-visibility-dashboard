/**
 * lib/cn.ts
 * Joins CSS class names, skipping false/empty values, so conditional classes stay readable:
 *   cn('px-4', isActive && 'bg-primary-50', disabled && 'opacity-60')
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
