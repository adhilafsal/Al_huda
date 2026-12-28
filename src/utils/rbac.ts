import type { Permission, UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  student: 'Student',
};

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  super_admin: [
    'admin:access',
    'super_admin:access',
    'students:manage',
    'admins:manage',
    'records:verify',
    'competition:manage',
    'leaderboard:view',
    'reports:view',
    'system:config',
    'recitation:log',
  ],
  admin: [
    'admin:access',
    'students:manage',
    'records:verify',
    'competition:manage',
    'leaderboard:view',
    'reports:view',
  ],
  student: ['recitation:log'],
};

export function hasPermission(role: UserRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasRequiredRole(
  role: UserRole | undefined | null,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case 'super_admin':
    case 'admin':
      return '/admin';
    case 'student':
    default:
      return '/student';
  }
}
