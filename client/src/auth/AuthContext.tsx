/**
 * auth/AuthContext.tsx
 * Holds "who is logged in" for the whole app.
 *   - login(): calls POST /api/auth/login. The server sets an httpOnly session cookie
 *     (`ivd_token`), which the browser then sends with every /api request. Page scripts can't
 *     read that cookie, so an XSS bug can't steal the session. The token in the response is
 *     kept IN MEMORY only (lib/api.ts) as a fallback header for this tab.
 *   - logout(): calls POST /api/auth/logout (clears the cookie), forgets the user, clears all
 *     cached data (so the next user can't see it) and goes to the login page.
 *   - On page load the session is restored with GET /api/auth/me (the cookie does the work).
 *     To avoid a loading flash, the last user's PROFILE (name, role; never the token) is
 *     remembered in localStorage and shown straight away while /auth/me re-checks it. With no
 *     remembered profile, protected pages wait for /auth/me before deciding.
 *   - Any 401 from the API (expired or revoked session) signs the user out.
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

/** Remembered profile (no token). Older versions stored { token, user } here: the token is dropped. */
const STORAGE_KEY = 'ivd.session';

interface AuthContextValue {
  user: User | null;
  /** True while the first GET /auth/me is running and no remembered profile exists. */
  checking: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Check a value really is a user before trusting it. */
function isUser(value: unknown): value is User {
  return typeof value === 'object' && value !== null && 'role' in value && 'id' in value;
}

function readProfile(): User | null {
  const raw = readStorage(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const user = typeof parsed === 'object' && parsed !== null && 'user' in parsed ? parsed.user : null;
    if (!isUser(user)) return null;
    // Migrate an old entry that still holds a token: keep only the profile.
    if (typeof parsed === 'object' && parsed !== null && 'token' in parsed) writeProfile(user);
    return user;
  } catch {
    return null;
  }
}

function writeProfile(user: User | null): void {
  writeStorage(STORAGE_KEY, user ? JSON.stringify({ user }) : null);
}

/** Ask the server to clear the session cookie. Never throws: signing out locally always works. */
function serverLogout(): void {
  apiFetch('/auth/logout', { method: 'POST', auth: false }).catch(() => undefined);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialProfile] = useState(readProfile);
  const [user, setUser] = useState<User | null>(initialProfile);
  const [checking, setChecking] = useState(initialProfile === null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  // True while a session is (believed to be) open. Several requests can fail with 401 at once
  // when a session ends; only the first one signs out and shows the message.
  const sessionOpen = useRef(initialProfile !== null);

  const endSession = useCallback(() => {
    sessionOpen.current = false;
    writeProfile(null);
    setAuthToken(null);
    setUser(null);
    setChecking(false);
    queryClient.clear();
  }, [queryClient]);

  const logout = useCallback(() => {
    serverLogout();
    endSession();
    navigate('/login', { replace: true });
  }, [endSession, navigate]);

  // Any 401 from the API means the session is no longer valid.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!sessionOpen.current) return;
      serverLogout();
      endSession();
      navigate('/login', { replace: true });
      toast.info('Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [endSession, navigate, toast]);

  // Restore / re-validate the cookie session once on start-up (and pick up profile changes).
  const validated = useRef(false);
  useEffect(() => {
    if (validated.current) return;
    validated.current = true;
    // With a remembered profile, a 401 means "expired" (handler signs out with a message).
    // Without one, a 401 just means "not signed in": no message.
    apiFetch<{ user: User }>('/auth/me', { auth: initialProfile !== null })
      .then((result) => {
        const me = typeof result === 'object' && result !== null ? result.user : null;
        if (!isUser(me)) return;
        setUser((current) => {
          // Signed out (or someone else signed in) meanwhile: don't resurrect the old session.
          if (current !== null ? current.id !== me.id : initialProfile !== null) return current;
          writeProfile(me);
          return me;
        });
      })
      .catch(() => {
        // 401 with a profile is handled by the unauthorized handler; a network error keeps
        // the remembered profile (the next request will tell).
      })
      .finally(() => setChecking(false));
  }, [initialProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    setAuthToken(result.token ?? null); // memory only; the cookie is the real session
    sessionOpen.current = true;
    writeProfile(result.user);
    setUser(result.user);
    setChecking(false);
    return result.user;
  }, []);

  const value = useMemo<AuthContextValue>(() => ({ user, checking, login, logout }), [user, checking, login, logout]);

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
