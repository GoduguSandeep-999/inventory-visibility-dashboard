/**
 * lib/storage.ts
 * Safe wrappers around localStorage. Storage can be unavailable (private browsing, blocked
 * site data), so every call is wrapped in try/catch and the app keeps working without it.
 * Only for preferences and non-secret hints: NEVER store tokens or passwords here (any script
 * on the page can read localStorage). The session itself lives in an httpOnly cookie.
 */

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Ignore: the preference simply won't be remembered.
  }
}
