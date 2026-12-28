import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';
import { getHomeRouteForRole, hasRequiredRole } from '../../utils/rbac';

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
      <div className="rounded-[18px] bg-surface border border-border card-shadow px-8 py-6 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-primary-soft border-t-primary animate-spin mx-auto mb-3" />
        <p className="text-sm font-medium text-ink-secondary">Checking session…</p>
      </div>
    </div>
  );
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
