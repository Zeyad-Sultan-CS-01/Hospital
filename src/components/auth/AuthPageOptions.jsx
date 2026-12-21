import Icon from '../ui/Icon.jsx';

/** Theme control for the authentication pages. */
export default function AuthPageOptions({ theme, onThemeChange }) {
  const themeLabel = theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن';

  return (
    <div className="auth-page__options">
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
