import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Breadcrumb from '../ui/Breadcrumb.jsx';
import Icon from '../ui/Icon.jsx';
import ShifaaLogoMark from '../ui/ShifaaLogoMark.jsx';
import NotificationsMenu from './NotificationsMenu.jsx';
import UserMenu from './UserMenu.jsx';
import { AUTH_THEME_STORAGE_KEY } from '../../hooks/useThemePreference.js';
import { storage } from '../../utils/storage.js';

/**
 * Sticky top bar: sidebar toggle (small screens), breadcrumb trail and the
 * account actions. Authentication pages keep only the brand in the guest header
 * so it does not duplicate the form's main action.
 *
 * @param {{
 *   crumbs: Array<{ label: string, to?: string }>,
 *   isAuthenticated: boolean,
 *   sidebarOpen: boolean,
 *   onToggleSidebar: () => void,
 *   user: import('../../models/index.js').AuthUser|null,
 *   role: string|null,
 *   onLogout: () => void,
 * }} props
 */
export default function Topbar({
  crumbs,
  isAuthenticated,
  sidebarOpen,
  onToggleSidebar,
  user,
  role,
  onLogout,
}) {
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const [dark, setDark] = useState(() => document.documentElement.dataset.authTheme === 'dark');

  useEffect(() => {
    const savedTheme = storage.get(AUTH_THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.authTheme = savedTheme;
    setDark(savedTheme === 'dark');
    const syncTheme = (event) => {
      const nextTheme = event.detail === 'dark' ? 'dark' : 'light';
      document.documentElement.dataset.authTheme = nextTheme;
      setDark(nextTheme === 'dark');
    };
    window.addEventListener('shifaa:theme-change', syncTheme);
    return () => window.removeEventListener('shifaa:theme-change', syncTheme);
  }, []);

  const toggleTheme = () => {
    const nextTheme = dark ? 'light' : 'dark';
    storage.set(AUTH_THEME_STORAGE_KEY, nextTheme);
    document.documentElement.dataset.authTheme = nextTheme;
    window.dispatchEvent(new CustomEvent('shifaa:theme-change', { detail: nextTheme }));
    setDark(nextTheme === 'dark');
  };

  return (
    <header className="topbar">
      {isAuthenticated ? (
        <button
          type="button"
          className="iconbtn topbar__toggle"
          aria-label={sidebarOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
          aria-expanded={sidebarOpen}
          aria-controls="app-sidebar"
          onClick={onToggleSidebar}
        >
          <Icon name="menu" />
        </button>
      ) : (
        <Link className="topbar__brand" to="/">
          <ShifaaLogoMark className="topbar__brand-mark" />
          شفاء
        </Link>
      )}

      {!isAuthPage && (
        <div className="topbar__crumbs">
          <Breadcrumb items={crumbs} />
        </div>
      )}

      {(!isAuthPage || isAuthenticated) && (
        <div className="topbar__actions">
          {isAuthenticated && user ? (
            <>
              <button
                type="button"
                className="iconbtn topbar__theme"
                aria-label={dark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
                aria-pressed={dark}
                title={dark ? 'الوضع الفاتح' : 'الوضع الداكن'}
                onClick={toggleTheme}
              >
                <Icon name={dark ? 'sun' : 'moon'} />
              </button>
              <NotificationsMenu />
              <UserMenu user={user} role={role} onLogout={onLogout} />
            </>
          ) : (
            <Link className="btn btn--primary" to="/login">
              تسجيل الدخول
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
