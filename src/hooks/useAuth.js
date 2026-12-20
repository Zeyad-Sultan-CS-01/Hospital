import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext.jsx';

/**
 * Access the demo auth state. Must be used inside <AuthProvider>.
 * @returns {{
 *   user: import('../models/index.js').AuthUser|null,
 *   role: string|null,
 *   isAuthenticated: boolean,
 *   status: 'idle'|'loading'|'error',
 *   error: string|null,
 *   errorCode: string|null,
 *   login: (credentials: import('../models/index.js').Credentials) => Promise<import('../models/index.js').AuthUser>,
 *   register: (details: Object) => Promise<import('../models/index.js').AuthUser>,
 *   logout: () => void,
 * }}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an <AuthProvider>.');
  }
  return context;
}
