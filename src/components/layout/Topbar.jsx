import { Link } from 'react-router-dom';
import Breadcrumb from '../ui/Breadcrumb.jsx';
import Icon from '../ui/Icon.jsx';
import NotificationsMenu from './NotificationsMenu.jsx';
import UserMenu from './UserMenu.jsx';

/**
 * Sticky top bar: sidebar toggle (small screens), breadcrumb trail and the
 * account actions. Guests see the brand and a sign-in call to action instead.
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
          شفاء
        </Link>
      )}

      <div className="topbar__crumbs">
        <Breadcrumb items={crumbs} />
      </div>

      <div className="topbar__actions">
        {isAuthenticated && user ? (
          <>
            <NotificationsMenu />
            <UserMenu user={user} role={role} onLogout={onLogout} />
          </>
        ) : (
          <Link className="btn btn--primary" to="/login">
            تسجيل الدخول
          </Link>
        )}
      </div>
    </header>
  );
}
