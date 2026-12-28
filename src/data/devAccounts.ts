import type { UserAccount } from '../types';

/**
 * ============================================================================
 * DEVELOPMENT-ONLY TEST ACCOUNTS — DO NOT DEPLOY TO PRODUCTION
 * ----------------------------------------------------------------------------
 * These records exist strictly for Phase 2 local authentication simulation.
 * Production authentication MUST use Supabase Auth with hashed passwords,
 * server-side session cookies/JWT verification, and Row Level Security (RLS).
 * ============================================================================
 */
export interface DevAccountRecord extends UserAccount {
  /** Local development-only password (never use in production). */
  devPassword: string;
}

export const DEV_TEST_CREDENTIALS = {
  super_admin: {
    username: 'superadmin',
    password: 'DevSuper!2026',
  },
  admin: {
    username: 'admin',
    password: 'DevAdmin!2026',
  },
  student: {
    username: 'student01',
    password: 'DevStudent!2026',
  },
} as const;

export const INITIAL_DEV_ACCOUNTS: DevAccountRecord[] = [
  {
    id: 'usr-super-1',
    fullName: 'Tariq Al-Mansoor',
    username: DEV_TEST_CREDENTIALS.super_admin.username,
    devPassword: DEV_TEST_CREDENTIALS.super_admin.password,
    role: 'super_admin',
    status: 'active',
    groupName: 'System Administration',
    avatarInitials: 'TM',
    createdAt: '2026-02-01T08:00:00Z',
  },
  {
    id: 'usr-admin-1',
    fullName: 'Fatima Zahra',
    username: DEV_TEST_CREDENTIALS.admin.username,
    devPassword: DEV_TEST_CREDENTIALS.admin.password,
    role: 'admin',
    status: 'active',
    groupName: 'Al-Huda Coordinators',
    avatarInitials: 'FZ',
    createdAt: '2026-02-05T09:30:00Z',
  },
  {
    id: 'student-1',
    studentId: 'STU-0001',
    fullName: 'Amina Rahman',
    username: DEV_TEST_CREDENTIALS.student.username,
    devPassword: DEV_TEST_CREDENTIALS.student.password,
    role: 'student',
    status: 'active',
    groupName: 'Al-Huda Youth Circle',
    avatarInitials: 'AR',
    createdAt: '2026-02-18T08:00:00Z',
  },
  {
    id: 'student-2',
    studentId: 'STU-0002',
    fullName: 'Mariam Siddiqui',
    username: 'student02',
    devPassword: DEV_TEST_CREDENTIALS.student.password,
    role: 'student',
    status: 'inactive',
    groupName: 'Al-Huda Youth Circle',
    avatarInitials: 'MS',
    createdAt: '2026-02-19T08:00:00Z',
  },
  {
    id: 'student-3',
    studentId: 'STU-0003',
    fullName: 'Omar Farooq',
    username: 'student03',
    devPassword: DEV_TEST_CREDENTIALS.student.password,
    role: 'student',
    status: 'suspended',
    groupName: 'Evening Circle',
    avatarInitials: 'OF',
    createdAt: '2026-02-20T08:00:00Z',
  },
];

export function stripDevPassword(record: DevAccountRecord): UserAccount {
  const { devPassword: _ignored, ...account } = record;
  return account;
}
