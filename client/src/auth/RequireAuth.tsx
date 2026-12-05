/**
 * auth/RequireAuth.tsx
 * Route guard: if nobody is logged in, redirect to /login and remember where the user was
 * going, so they land on that page after signing in.
 * (This is for user experience only. Real security is enforced by the API on every request.)
 */
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}
