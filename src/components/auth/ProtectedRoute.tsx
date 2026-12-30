import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';
import { getHomeRouteForRole, hasRequiredRole } from '../../utils/rbac';
import { LoadingScreen } from '../ui';

function AuthLoadingScreen() {
  return <LoadingScreen fullScreen label="Preparing Huda…" />;
}

/**
 * Ensures a user is authenticated before rendering protected routes.
 * Redirects unauthenticated visitors to /login and preserves the intended path.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoadingScreen />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

/**
 * Enforces role-based authorization on direct URL navigation as well as links.
 */
export function RequireRole({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly UserRole[];
  children: ReactNode;
}) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoadingScreen />;

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!hasRequiredRole(user.role, allowedRoles)) {
    return (
      <Navigate
        to="/unauthorized"
        state={{ from: location, requiredRoles: allowedRoles }}
        replace
      />
    );
  }

  return <>{children}</>;
}

/**
 * Keeps already-authenticated users from seeing /login by routing them to their home view.
 */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <AuthLoadingScreen />;

  if (isAuthenticated && user) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  return <>{children}</>;
}

/**
 * Smart root redirect: unauthenticated -> /login, otherwise role-specific dashboard.
 */
export function RoleHomeRedirect() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <AuthLoadingScreen />;

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
}
