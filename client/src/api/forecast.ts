/**
 * api/forecast.ts
 * Demand forecast for one product (Phase 2) and applying its suggested stock levels.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

export interface LocationForecast {
  inventoryItemId: number;
  locationId: number;
  locationName: string;
  locationType: string;
  avgDailyDemand: number;
  forecastUnits: number;
  leadTimeDays: number;
  current: { reorderPoint: number; maxStock: number };
  suggested: { reorderPoint: number; maxStock: number; leadTimeDemand: number; safetyStock: number } | null;
}

export interface ProductForecast {
  productId: number;
  method: string;
  horizonDays: number;
  series: { date: string; actual: number | null; forecast: number | null }[];
  totalForecastUnits: number;
  locations: LocationForecast[];
}

export function useProductForecast(productId: number, locationId?: number) {
  return useQuery({
    queryKey: ['product', productId, locationId ?? 'all', 'forecast'],
    queryFn: ({ signal }) => apiFetch<ProductForecast>(`/products/${productId}/forecast`, { query: { locationId }, signal }),
    enabled: Number.isInteger(productId) && productId > 0,
  });
}

export function useApplyForecast() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inventoryItemId: number) =>
      apiFetch<{ inventoryItemId: number; before: { reorderPoint: number; maxStock: number }; after: { reorderPoint: number; maxStock: number } }>(
        `/inventory/${inventoryItemId}/apply-forecast`,
        { method: 'POST' },
      ),
    // New levels change statuses, alerts, KPIs and the forecast table itself.
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}
