import { createContext, useEffect, useMemo, useState } from 'react';
import { storage } from '../utils/storage.js';

export const AUTH_THEME_STORAGE_KEY = 'shifaa.auth.theme';
export const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() =>
    storage.get(AUTH_THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    document.documentElement.dataset.authTheme = theme;
    storage.set(AUTH_THEME_STORAGE_KEY, theme);
    window.dispatchEvent(new CustomEvent('shifaa:theme-change', { detail: theme }));
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
