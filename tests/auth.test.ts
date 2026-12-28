import assert from 'node:assert/strict';
import test from 'node:test';

// Minimal in-memory window.localStorage polyfill for Node execution
const memoryStore = new Map<string, string>();
Object.defineProperty(globalThis, 'window', {
  value: {
    localStorage: {
      getItem: (key: string) => memoryStore.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memoryStore.set(key, value);
      },
      removeItem: (key: string) => {
        memoryStore.delete(key);
      },
      clear: () => {
        memoryStore.clear();
      },
    },
  },
  configurable: true,
});

import { DEV_TEST_CREDENTIALS } from '../src/data/devAccounts';
import { mockAccountService } from '../src/services/mock/accountService';
import {
  createMockAuthService,
  MOCK_SESSION_STORAGE_KEY,
} from '../src/services/mock/mockAuthService';
import { writeStorage } from '../src/services/storage';
import { getHomeRouteForRole, hasPermission, hasRequiredRole } from '../src/utils/rbac';

const auth = createMockAuthService({ latencyMs: 0, sessionTtlMs: 60_000 });

test('valid student login succeeds and redirects to /student', async () => {
  memoryStore.clear();
  const res = await auth.login(DEV_TEST_CREDENTIALS.student);
  assert.equal(res.success, true);
  assert.equal(res.session?.user.role, 'student');
  assert.equal(res.session?.user.username, 'student01');
  assert.ok(res.session?.user.lastLoginAt);
  assert.equal(getHomeRouteForRole('student'), '/student');
});

test('invalid credentials and empty inputs are rejected', async () => {
  memoryStore.clear();
  const empty = await auth.login({ username: '', password: '' });
  assert.equal(empty.success, false);
  assert.equal(empty.errorCode, 'VALIDATION_ERROR');

  const wrong = await auth.login({ username: 'student01', password: 'wrong-password' });
  assert.equal(wrong.success, false);
  assert.equal(wrong.errorCode, 'INVALID_CREDENTIALS');
});

test('valid admin login succeeds and redirects to /admin', async () => {
  memoryStore.clear();
  const res = await auth.login(DEV_TEST_CREDENTIALS.admin);
  assert.equal(res.success, true);
  assert.equal(res.session?.user.role, 'admin');
  assert.equal(getHomeRouteForRole('admin'), '/admin');
});

test('valid super_admin login succeeds and redirects to /admin with full permissions', async () => {
  memoryStore.clear();
  const res = await auth.login(DEV_TEST_CREDENTIALS.super_admin);
  assert.equal(res.success, true);
  assert.equal(res.session?.user.role, 'super_admin');
  assert.equal(getHomeRouteForRole('super_admin'), '/admin');
  assert.equal(hasPermission('super_admin', 'super_admin:access'), true);
  assert.equal(hasPermission('super_admin', 'admins:manage'), true);
  assert.equal(hasPermission('super_admin', 'system:config'), true);
});

test('logout clears active session', async () => {
  memoryStore.clear();
  await auth.login(DEV_TEST_CREDENTIALS.student);
  await auth.logout();
  const restored = await auth.restoreSession();
  assert.equal(restored.session, null);
  assert.equal(restored.expired, false);
});

test('session persistence restores authenticated user after refresh', async () => {
  memoryStore.clear();
  const loginRes = await auth.login(DEV_TEST_CREDENTIALS.admin);
  assert.equal(loginRes.success, true);
  const restored = await auth.restoreSession();
  assert.equal(restored.expired, false);
  assert.equal(restored.session?.user.username, 'admin');
  assert.equal(restored.session?.user.role, 'admin');
});

test('expired session is detected and cleared on restore', async () => {
  memoryStore.clear();
  const loginRes = await auth.login(DEV_TEST_CREDENTIALS.student);
  assert.ok(loginRes.session);
  writeStorage(MOCK_SESSION_STORAGE_KEY, {
    ...loginRes.session,
    expiresAt: new Date(Date.now() - 10_000).toISOString(),
  });

  const restored = await auth.restoreSession();
  assert.equal(restored.session, null);
  assert.equal(restored.expired, true);
});

test('inactive and suspended accounts cannot sign in, and reactivate restores access', async () => {
  memoryStore.clear();
  const inactiveRes = await auth.login({
    username: 'student02',
    password: DEV_TEST_CREDENTIALS.student.password,
  });
  assert.equal(inactiveRes.success, false);
  assert.equal(inactiveRes.errorCode, 'ACCOUNT_INACTIVE');

  const suspendedRes = await auth.login({
    username: 'student03',
    password: DEV_TEST_CREDENTIALS.student.password,
  });
  assert.equal(suspendedRes.success, false);
  assert.equal(suspendedRes.errorCode, 'ACCOUNT_SUSPENDED');

  // Reactivate student03 and verify login succeeds
  await mockAccountService.reactivateAccount('student-3');
  const reactivatedRes = await auth.login({
    username: 'student03',
    password: DEV_TEST_CREDENTIALS.student.password,
  });
  assert.equal(reactivatedRes.success, true);

  // Suspend while logged in and verify session restoration revokes access
  await mockAccountService.suspendAccount('student-3');
  const restoredAfterSuspend = await auth.restoreSession();
  assert.equal(restoredAfterSuspend.session, null);
});

test('RBAC guards enforce strict student, admin, and super_admin boundaries', () => {
  // Student cannot access admin or super_admin routes
  assert.equal(hasRequiredRole('student', ['admin', 'super_admin']), false);
  assert.equal(hasRequiredRole('student', ['super_admin']), false);
  assert.equal(hasPermission('student', 'leaderboard:view'), false);
  assert.equal(hasPermission('student', 'competition:manage'), false);

  // Admin can access admin routes + competition, NOT student-only or super_admin-only
  assert.equal(hasRequiredRole('admin', ['admin', 'super_admin']), true);
  assert.equal(hasRequiredRole('admin', ['super_admin']), false);
  assert.equal(hasRequiredRole('admin', ['student', 'super_admin']), false);
  assert.equal(hasPermission('admin', 'competition:manage'), true);
  assert.equal(hasPermission('admin', 'super_admin:access'), false);
  assert.equal(hasPermission('admin', 'admins:manage'), false);

  // Super Admin can access everything
  assert.equal(hasRequiredRole('super_admin', ['admin', 'super_admin']), true);
  assert.equal(hasRequiredRole('super_admin', ['super_admin']), true);
  assert.equal(hasRequiredRole('super_admin', ['student', 'super_admin']), true);
});

test('resolveAuthIdentity returns synthetic Supabase mapping placeholder', async () => {
  memoryStore.clear();
  const mapping = await auth.resolveAuthIdentity('Student01');
  assert.deepEqual(mapping, {
    username: 'student01',
    authUserId: 'student-1',
    providerEmail: 'student01@users.ramadan-tracker.local',
  });
});
