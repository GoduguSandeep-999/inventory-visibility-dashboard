/**
 * auth/RequireAuth.tsx
 * Route guard: if nobody is logged in, redirect to /login and remember where the user was
 * going, so they land on that page after signing in.
 * While the session cookie is still being checked on start-up (GET /auth/me, no remembered
 * profile), a loading skeleton is shown instead of bouncing the user to the login page.
 * (This is for user experience only. Real security is enforced by the API on every request.)
 */
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { PageLoading } from '../components/PageLoading';
import { useAuth } from './AuthContext';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (!user && checking) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <PageLoading />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}
