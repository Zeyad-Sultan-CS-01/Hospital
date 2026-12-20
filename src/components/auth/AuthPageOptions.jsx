import Icon from '../ui/Icon.jsx';

/** Small shared controls for the bilingual demo authentication pages. */
export default function AuthPageOptions({ language, onLanguageChange, theme, onThemeChange }) {
  const english = language === 'en';
  const languageLabel = english ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية';
  const themeLabel = english
    ? theme === 'dark'
      ? 'Switch to light mode'
      : 'Switch to dark mode'
    : theme === 'dark'
      ? 'التبديل إلى الوضع الفاتح'
      : 'التبديل إلى الوضع الداكن';

  return (
    <div className="auth-page__options">
      <button
        className="auth-page__option auth-page__option--language"
        type="button"
        onClick={() => onLanguageChange(english ? 'ar' : 'en')}
        aria-label={languageLabel}
        title={languageLabel}
      >
        {english ? 'E' : 'ع'}
      </button>
      <button
        className="auth-page__option auth-page__option--icon"
        type="button"
        onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
        aria-label={themeLabel}
        aria-pressed={theme === 'dark'}
        title={themeLabel}
      >
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} aria-hidden="true" />
      </button>
    </div>
  );
}
