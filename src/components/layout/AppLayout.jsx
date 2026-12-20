import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { useBreadcrumbs } from '../../hooks/useBreadcrumbs.js';
import { getNavItems } from '../../utils/navigation.js';
import RouteFallback from '../routing/RouteFallback.jsx';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

/**
 * Application shell shared by every route: a role-aware sidebar, a sticky top
 * bar with breadcrumbs and account actions, and the routed content area. Guests
 * get a lighter one-column shell without the sidebar.
 */
export default function AppLayout() {
  const { user, role, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Escape closes the mobile drawer, matching the modal/menu dismissal pattern.
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [sidebarOpen]);

  const crumbs = useBreadcrumbs();
  const navItems = getNavItems(role);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className={`app-shell ${isAuthenticated ? '' : 'app-shell--guest'}`.trim()}>
      <a className="skip-link" href="#main-content">
        تخطّي إلى المحتوى
      </a>

      {isAuthenticated && (
        <>
          <Sidebar items={navItems} user={user} role={role} open={sidebarOpen} />
          {sidebarOpen && (
            <div
              className="sidebar-backdrop"
              role="presentation"
              onClick={() => setSidebarOpen(false)}
            />
          )}
        </>
      )}

      <div className="app-shell__body">
        <Topbar
          crumbs={crumbs}
          isAuthenticated={isAuthenticated}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((value) => !value)}
          user={user}
          role={role}
          onLogout={handleLogout}
        />

        <main id="main-content" className="app-main">
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
