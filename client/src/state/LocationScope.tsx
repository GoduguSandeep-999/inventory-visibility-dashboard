/**
 * state/LocationScope.tsx
 * The location chosen in the top bar's location switcher, shared by every page.
 *   - Planner / OpsHead: "All locations" or one location; remembered per user in this browser.
 *   - Manager: locked to their own location (the switcher is read-only). The API enforces
 *     this too; the UI simply doesn't offer choices that would be refused.
 * Pages read `locationId` and pass it to the API (undefined = all locations).
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useLocations } from '../api/queries';
import { useCurrentUser } from '../auth/AuthContext';
import { usePersistentState } from '../hooks/usePersistentState';
import type { Location } from '../lib/types';

interface LocationScopeValue {
  locationId: number | undefined;
  setLocationId: (id: number | undefined) => void;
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

  const isLocked = user.role === 'Manager';
  // Ignore a remembered location that no longer exists.
  const validChosen = chosenId !== null && locations.some((l) => l.id === chosenId) ? chosenId : undefined;
  const locationId = isLocked ? (user.locationId ?? undefined) : validChosen;

  const value = useMemo<LocationScopeValue>(
    () => ({
      locationId,
      setLocationId: (id) => {
        if (!isLocked) setChosenId(id ?? null);
      },
      locations,
      currentLocation: locations.find((l) => l.id === locationId),
      isLocked,
      isLoading,
    }),
    [locationId, locations, isLocked, isLoading, setChosenId],
  );

  return <LocationScopeContext.Provider value={value}>{children}</LocationScopeContext.Provider>;
}

export function useLocationScope(): LocationScopeValue {
  const context = useContext(LocationScopeContext);
  if (!context) throw new Error('useLocationScope must be used inside <LocationScopeProvider>');
  return context;
}
