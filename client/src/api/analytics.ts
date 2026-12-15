/**
 * api/analytics.ts
 * Stock ageing (days of inventory, cash tied up in slow stock) and the region breakdown.
 */
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { Scope } from './transfers';

export interface AgingBucket {
  key: '0-7' | '8-30' | '31-60' | '61-90' | '90+' | 'no-sales';
  label: string;
  items: number;
  value: number;
}

export interface SlowMover {
  productId: number;
  sku: string;
  productName: string;
  category: string;
  locationId: number;
  locationName: string;
  onHand: number;
  value: number;
  daysOfCover: number | null;
  lastSaleAt: string | null;
  daysSinceLastSale: number | null;
}

export interface AgingReport {
  dio: number | null;
  tiedUpValue: number;
  buckets: AgingBucket[];
  slowMovers: SlowMover[];
}

export interface RegionSummary {
  region: string;
  locations: number;
  value: number;
  units: number;
  healthy: number;
  low: number;
  outOfStock: number;
  overstock: number;
}

export function useAgingReport(scope: Scope) {
  return useQuery({
    queryKey: ['analytics', 'aging', scope.locationId ?? 'all', scope.region ?? 'all'],
    queryFn: ({ signal }) => apiFetch<AgingReport>('/analytics/aging', { query: { ...scope }, signal }),
  });
}

export function useRegionSummary(locationId?: number) {
  return useQuery({
    queryKey: ['analytics', 'regions', locationId ?? 'all'],
    queryFn: ({ signal }) =>
      apiFetch<{ regions: RegionSummary[] }>('/analytics/regions', { query: { locationId }, signal }),
  });
}
