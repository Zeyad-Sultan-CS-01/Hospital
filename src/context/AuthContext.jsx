import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import {
  getCurrentSession,
  loginUser,
  logoutUser,
  registerUser as registerUserService,
} from '../services/authService.js';
import { setAuthToken } from '../services/apiClient.js';
import { getStoredProfilePhoto, saveProfilePhoto } from '../services/profilePhotoStore.js';
import { ThemeProvider } from './ThemeContext.jsx';

/**
 * @typedef {import('../models/index.js').AuthSession} AuthSession
 * @typedef {import('../models/index.js').Credentials} Credentials
 */

export const AuthContext = createContext(null);

/**
 * Provides demo authentication state to the whole app.
 * @param {{ children: import('react').ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => getCurrentSession());
  const [status, setStatus] = useState(/** @type {'idle'|'loading'|'error'} */ ('idle'));
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [errorCode, setErrorCode] = useState(/** @type {string|null} */ (null));

  const user = session?.user ?? null;
  const userId = user?.id;
  useEffect(() => {
    let active = true;
    if (userId)
      getStoredProfilePhoto(userId)
        .then((photoUrl) => {
          if (active)
            setSession((current) =>
              current?.user?.id === userId
                ? { ...current, user: { ...current.user, photoUrl } }
                : current,
            );
        })
        .catch(() => {
          if (active)
            setSession((current) =>
              current?.user?.id === userId
                ? { ...current, user: { ...current.user, photoUrl: '' } }
                : current,
            );
        });
    return () => {
      active = false;
    };
  }, [userId]);

  const updateProfilePhoto = useCallback(
    async (blob) => {
      if (!user || !['doctor', 'reception'].includes(user.role))
        throw new Error('غير مسموح بتعديل هذه الصورة.');
      const photoUrl = await saveProfilePhoto(user.id, blob);
      setSession((current) =>
        current?.user?.id === user.id
          ? { ...current, user: { ...current.user, photoUrl: photoUrl ?? '' } }
          : current,
      );
    },
    [user],
  );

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
    setErrorCode(null);
    try {
      const next = await loginUser(credentials);
      setSession(next);
      setStatus('idle');
      return next.user;
    } catch (err) {
      setStatus('error');
      setError(err?.message ?? 'فشل تسجيل الدخول.');
      setErrorCode(err?.code ?? null);
      throw err;
    }
  }, []);

  const register = useCallback(async (details) => {
    setStatus('loading');
    setError(null);
    setErrorCode(null);
    try {
      const next = await registerUserService(details);
      setSession(next);
      setStatus('idle');
      return next.user;
    } catch (err) {
      setStatus('error');
      setError(err?.message ?? 'تعذّر إنشاء الحساب.');
      setErrorCode(err?.code ?? null);
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    setSession(null);
    setAuthToken(null);
    logoutUser();
    setStatus('idle');
    setError(null);
    setErrorCode(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: Boolean(user),
      status,
      error,
      errorCode,
      login,
      register,
      logout,
      updateProfilePhoto,
    }),
    [user, status, error, errorCode, login, register, logout, updateProfilePhoto],
  );

  return (
    <AuthContext.Provider value={value}>
      <ThemeProvider>{children}</ThemeProvider>
    </AuthContext.Provider>
  );
}
