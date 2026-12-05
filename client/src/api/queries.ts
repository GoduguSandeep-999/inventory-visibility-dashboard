/**
 * api/queries.ts
 * TanStack Query hooks: each one fetches one API endpoint and caches the result.
 * `queryKeys` gives every query a stable key; including the filters in the key means
 * changing a filter fetches new data, and going back to an earlier filter is instant (cached).
 * Page-specific hooks are added next to these in later steps.
 */
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { Location } from '../lib/types';

export const queryKeys = {
  locations: ['locations'] as const,
  categories: ['categories'] as const,
};

/** Locations the user may see (a Manager gets only theirs). Rarely changes: cache 10 min. */
export function useLocations(enabled = true) {
  return useQuery({
    queryKey: queryKeys.locations,
    queryFn: ({ signal }) => apiFetch<Location[]>('/locations', { signal }),
    staleTime: 10 * 60_000,
    enabled,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: ({ signal }) => apiFetch<string[]>('/categories', { signal }),
    staleTime: 10 * 60_000,
  });
}
