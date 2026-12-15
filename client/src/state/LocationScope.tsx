/**
 * state/LocationScope.tsx
 * The location and region chosen in the top bar, shared by every page.
 *   - Planner / OpsHead: "All locations" or one location, optionally narrowed to one region
 *     (North / South / East / West / Central); both remembered per user in this browser.
 *   - Manager: locked to their own location (the switcher is read-only) and has no region
 *     filter. The API enforces this too; the UI simply doesn't offer choices that would be refused.
 * Pages read `locationId` and `region` and pass them to the API (undefined = no filter).
 * The API treats the two together as an intersection, so choosing a region clears a chosen
 * location that is not in it.
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useLocations } from '../api/queries';
import { useCurrentUser } from '../auth/AuthContext';
import { usePersistentState } from '../hooks/usePersistentState';
import type { Location } from '../lib/types';

export const REGIONS = ['North', 'South', 'East', 'West', 'Central'] as const;
export type Region = (typeof REGIONS)[number];

export function isRegion(value: unknown): value is Region {
  return typeof value === 'string' && (REGIONS as readonly string[]).includes(value);
}

interface LocationScopeValue {
  locationId: number | undefined;
  setLocationId: (id: number | undefined) => void;
  /** Region filter (undefined = every region). Always undefined for Managers. */
  region: Region | undefined;
  setRegion: (region: Region | undefined) => void;
  locations: Location[];
  currentLocation: Location | undefined;
  isLocked: boolean;
  isLoading: boolean;
}

const LocationScopeContext = createContext<LocationScopeValue | null>(null);

export function LocationScopeProvider({ children }: { children: ReactNode }) {
  const user = useCurrentUser();
  const { data: locations = [], isLoading } = useLocations();
  const [chosenId, setChosenId] = usePersistentState<number | null>(`ivd.location.${user.id}`, null);
  const [chosenRegion, setChosenRegion] = usePersistentState<string | null>(`ivd.region.${user.id}`, null);

  const isLocked = user.role === 'Manager';
  // Ignore a remembered location that no longer exists.
  const validChosen = chosenId !== null && locations.some((l) => l.id === chosenId) ? chosenId : undefined;
  const locationId = isLocked ? (user.locationId ?? undefined) : validChosen;
  const region = !isLocked && isRegion(chosenRegion) ? chosenRegion : undefined;

  const value = useMemo<LocationScopeValue>(
    () => ({
      locationId,
      setLocationId: (id) => {
        if (isLocked) return;
        setChosenId(id ?? null);
        // Picking a location outside the chosen region would show nothing: widen the region.
        const picked = locations.find((l) => l.id === id);
        if (picked && region && picked.region !== region) setChosenRegion(null);
      },
      region,
      setRegion: (next) => {
        if (isLocked) return;
        setChosenRegion(next ?? null);
        const current = locations.find((l) => l.id === locationId);
        if (next && current && current.region !== next) setChosenId(null);
      },
      locations,
      currentLocation: locations.find((l) => l.id === locationId),
      isLocked,
      isLoading,
    }),
    [locationId, region, locations, isLocked, isLoading, setChosenId, setChosenRegion],
  );

  return <LocationScopeContext.Provider value={value}>{children}</LocationScopeContext.Provider>;
}

export function useLocationScope(): LocationScopeValue {
  const context = useContext(LocationScopeContext);
  if (!context) throw new Error('useLocationScope must be used inside <LocationScopeProvider>');
  return context;
}

/** "All locations · South region", "Chennai T. Nagar Store", "All locations". */
export function scopeLabel(currentLocation: Location | undefined, region: Region | undefined): string {
  const place = currentLocation?.name ?? 'All locations';
  return region ? `${place} · ${region} region` : place;
}
