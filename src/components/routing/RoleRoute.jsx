import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { roleHomePath } from '../../utils/labels.js';

/**
 * Allows access only to the listed roles. Guests go to /login, wrong roles are
 * sent to their own landing page (demo-level guard, not real security).
 */
export default function RoleRoute({ roles, children }) {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!roles.includes(role)) {
    return <Navigate to={roleHomePath(role)} replace />;
  }

  return children;
}
