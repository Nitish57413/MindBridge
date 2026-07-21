import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectIsAuthenticated, selectUserRole } from '../features/auth/authSlice';

/**
 * ProtectedRoute — redirects unauthenticated users to /login.
 * Optionally restricts to specific roles (from the plan's 4 roles).
 *
 * Usage:
 *   <ProtectedRoute>                         // any authenticated user
 *   <ProtectedRoute roles={['admin']}>       // admin only
 *   <ProtectedRoute roles={['counselor']}>   // counselor only
 */
export default function ProtectedRoute({ children, roles }) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const userRole = useSelector(selectUserRole);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(userRole)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
