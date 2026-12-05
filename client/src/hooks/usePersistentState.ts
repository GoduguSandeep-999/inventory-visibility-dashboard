/**
 * hooks/usePersistentState.ts
 * Like useState, but remembers the value in localStorage (e.g. "sidebar collapsed").
 * Only for small per-browser preferences; never for important data.
 */
import { useCallback, useState } from 'react';
import { readStorage, writeStorage } from '../lib/storage';

export function usePersistentState<T>(
  key: string,
  initial: T,
): [T, (value: T | ((previous: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    const raw = readStorage(key);
    if (raw === null) return initial;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return initial;
    }
  });

  const update = useCallback(
    (next: T | ((previous: T) => T)) => {
      setValue((previous) => {
        const resolved = next instanceof Function ? next(previous) : next;
        writeStorage(key, JSON.stringify(resolved));
        return resolved;
      });
    },
    [key],
  );

  return [value, update];
}
