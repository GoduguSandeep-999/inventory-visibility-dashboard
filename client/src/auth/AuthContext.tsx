/**
 * auth/AuthContext.tsx
 * Holds "who is logged in" for the whole app.
 *   - login(): calls POST /api/auth/login, stores the token + user, and hands the token to the
 *     API client so every later request is authenticated.
 *   - logout(): forgets the session, clears all cached data (so the next user can't see it)
 *     and goes to the login page.
 *   - On page reload the session is restored from localStorage and re-checked with
 *     GET /api/auth/me. If the token has expired, the API client's 401 handler logs out.
 *
 * Security note: keeping the token in localStorage is simple and fine for this project; a
 * hardened production app would usually use an httpOnly cookie, which page scripts can't read.
 */
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../components/ui/Toast';
import { apiFetch, setAuthToken, setUnauthorizedHandler } from '../lib/api';
import { readStorage, writeStorage } from '../lib/storage';
import type { LoginResponse, User } from '../lib/types';

const STORAGE_KEY = 'ivd.session';

interface Session {
  token: string;
  user: User;
}

interface AuthContextValue {
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Check stored JSON really is a session before trusting it. */
function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  if (!('token' in value) || typeof value.token !== 'string') return false;
  if (!('user' in value) || typeof value.user !== 'object' || value.user === null) return false;
  return 'role' in value.user && 'id' in value.user;
}

function readSession(): Session | null {
  const raw = readStorage(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    // Set the token synchronously, BEFORE any child component fires its first request.
    const stored = readSession();
    setAuthToken(stored?.token ?? null);
    return stored;
  });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  const endSession = useCallback(() => {
    writeStorage(STORAGE_KEY, null);
    setAuthToken(null);
    setSession(null);
    queryClient.clear();
  }, [queryClient]);

  const logout = useCallback(() => {
    endSession();
    navigate('/login', { replace: true });
  }, [endSession, navigate]);

  // Any 401 from the API means the token is no longer valid.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      endSession();
      navigate('/login', { replace: true });
      toast.info('Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [endSession, navigate, toast]);

  // Re-validate a restored session once on start-up (and pick up any profile changes).
  const validated = useRef(false);
  useEffect(() => {
    if (validated.current || !session) return;
    validated.current = true;
    apiFetch<{ user: User }>('/auth/me')
      .then(({ user }) => {
        setSession((current) => {
          // Only accept a well-formed user; anything else keeps the stored session.
          if (!current || typeof user !== 'object' || user === null || !('role' in user)) return current;
          const next = { ...current, user };
          writeStorage(STORAGE_KEY, JSON.stringify(next));
          return next;
        });
      })
      .catch(() => {
        // 401 is handled by the unauthorized handler; a network error keeps the session.
      });
  }, [session]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    writeStorage(STORAGE_KEY, JSON.stringify(result));
    setAuthToken(result.token);
    setSession(result);
    return result.user;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user: session?.user ?? null, login, logout }),
    [session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** The logged-in user. Only use inside pages protected by <RequireAuth>. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser called without a logged-in user');
  return user;
}

export const ROLE_LABELS: Record<User['role'], string> = {
  Planner: 'Inventory Planner',
  Manager: 'Store Manager',
  OpsHead: 'Operations Head',
};
