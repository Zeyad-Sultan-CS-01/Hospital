import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/mockApi.js';
import { setAuthToken } from '../services/apiClient.js';
import { storage } from '../utils/storage.js';

const SESSION_STORAGE_KEY = 'hospital.auth.session';

/**
 * @typedef {import('../models/index.js').AuthSession} AuthSession
 * @typedef {import('../models/index.js').Credentials} Credentials
 */

export const AuthContext = createContext(null);

/**
 * Read a persisted session, dropping it if it has expired or is malformed.
 * @returns {AuthSession|null}
 */
function readStoredSession() {
  const raw = storage.get(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (!session?.user || !session?.expiresAt) {
      storage.remove(SESSION_STORAGE_KEY);
      return null;
    }
    // Token expiry handling: treat an expired session as logged out.
    if (Date.now() >= session.expiresAt) {
      storage.remove(SESSION_STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    storage.remove(SESSION_STORAGE_KEY);
    return null;
  }
}

/**
 * Provides demo authentication state to the whole app.
 * @param {{ children: import('react').ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readStoredSession());
  const [status, setStatus] = useState(/** @type {'idle'|'loading'|'error'} */ ('idle'));
  const [error, setError] = useState(/** @type {string|null} */ (null));

  const user = session?.user ?? null;

  // Keep the HTTP client's token in sync with the current session.
  useEffect(() => {
    setAuthToken(session?.user?.token ?? null);
  }, [session]);

  /**
   * @param {Credentials} credentials
   * @returns {Promise<import('../models/index.js').AuthUser>}
   */
  const login = useCallback(async (credentials) => {
    setStatus('loading');
    setError(null);
    try {
      const next = await authApi.login(credentials);
      setSession(next);
      storage.set(SESSION_STORAGE_KEY, JSON.stringify(next));
      setStatus('idle');
      return next.user;
    } catch (err) {
      setStatus('error');
      setError(err?.message ?? 'فشل تسجيل الدخول.');
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    setSession(null);
    setAuthToken(null);
    storage.remove(SESSION_STORAGE_KEY);
    setStatus('idle');
    setError(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: Boolean(user),
      status,
      error,
      login,
      logout,
    }),
    [user, status, error, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
