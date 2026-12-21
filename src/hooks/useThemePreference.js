import { useContext } from 'react';
import { ThemeContext } from '../context/ThemeContext.jsx';

export { AUTH_THEME_STORAGE_KEY } from '../context/ThemeContext.jsx';

export function useThemePreference() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useThemePreference must be used within ThemeProvider.');
  return context;
}
