/**
 * hooks/useDebouncedValue.ts
 * Returns `value`, but only after it has stopped changing for `delayMs`.
 * Used for search-as-you-type: we query the API once the user pauses, not on every keystroke.
 */
import { useEffect, useState } from 'react';

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
