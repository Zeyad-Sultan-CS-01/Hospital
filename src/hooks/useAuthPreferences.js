import { useEffect, useState } from 'react';
import { storage } from '../utils/storage.js';

const LANGUAGE_KEY = 'shifaa.auth.language';
export const AUTH_THEME_STORAGE_KEY = 'shifaa.auth.theme';

export function useAuthPreferences() {
  const [language, setLanguage] = useState(() =>
    storage.get(LANGUAGE_KEY) === 'en' ? 'en' : 'ar',
  );
  const [theme, setTheme] = useState(() =>
    storage.get(AUTH_THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light',
  );

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    storage.set(LANGUAGE_KEY, language);
  }, [language]);

  useEffect(() => {
    storage.set(AUTH_THEME_STORAGE_KEY, theme);
    document.documentElement.dataset.authTheme = theme;
    window.dispatchEvent(new CustomEvent('shifaa:theme-change', { detail: theme }));
  }, [theme]);

  useEffect(
    () => () => {
      document.documentElement.lang = 'ar';
      document.documentElement.dir = 'rtl';
    },
    [],
  );

  return { language, setLanguage, theme, setTheme };
}
