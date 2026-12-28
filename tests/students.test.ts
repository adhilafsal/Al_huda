import assert from 'node:assert/strict';
import test from 'node:test';

// In-memory localStorage polyfill for Node execution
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

import { computeStudentSequentialProgress } from '../src/modules/progress/utils';
import { recitationRecordService } from '../src/modules/recitation/services/recitationRecordService';
import { mockAccountService } from '../src/services/mock/accountService';
import { createMockAuthService } from '../src/services/mock/mockAuthService';
import { hasRequiredRole } from '../src/utils/rbac';

const adminActor = {
  actorId: 'usr-admin-1',
  actorName: 'Fatima Zahra',
  actorRole: 'admin' as const,
};

const studentActor = {
  actorId: 'student-1',
  actorName: 'Amina Rahman',
  actorRole: 'student' as const,
};

const auth = createMockAuthService({ latencyMs: 0 });

test('student creation works and rejects duplicate username or student ID', async () => {
  memoryStore.clear();
  const created = await mockAccountService.createStudent(
    {
      fullName: 'Bilal Hassan',
      username: 'Student04',
      studentId: 'stu-0004',
      groupName: 'Fajr Study Group',
      status: 'active',
      initialPassword: 'TempPassword!1',
    },
    adminActor,
  );

  assert.equal(created.username, 'student04');
  assert.equal(created.studentId, 'STU-0004');
  assert.equal(created.role, 'student');
  assert.equal(created.avatarInitials, 'BH');

  await assert.rejects(
    mockAccountService.createStudent(
      {
        fullName: 'Duplicate User',
        username: 'student04',
        studentId: 'STU-9999',
        groupName: 'Evening Circle',
      },
      adminActor,
    ),
    /already in use/i,
  );

  await assert.rejects(
    mockAccountService.createStudent(
      {
        fullName: 'Duplicate ID',
        username: 'student99',
        studentId: 'STU-0004',
        groupName: 'Evening Circle',
      },
      adminActor,
    ),
    /already assigned/i,
  );

  const logs = await mockAccountService.listAccountAuditLogs(created.id);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].action, 'created');
});

test('student editing updates editable fields while preserving ID, creation date, records, and completed Khatms', async () => {
  memoryStore.clear();
  const beforeRecords = await recitationRecordService.listStudentRecords('student-2');
  const beforeProgress = computeStudentSequentialProgress('student-2', beforeRecords);
  assert.equal(beforeProgress.completedKhatms, 1);

  const orig = await mockAccountService.getAccountById('student-2');
  assert.ok(orig);

  const updated = await mockAccountService.updateStudent(
    'student-2',
    {
      fullName: 'Mariam Al-Siddiqui',
      username: 'mariam.s',
      studentId: 'STU-0002',
      groupName: 'Senior Circle',
      reason: 'Updated surname and circle assignment.',
    },
    adminActor,
  );

  assert.equal(updated.id, orig.id);
  assert.equal(updated.createdAt, orig.createdAt);
  assert.equal(updated.fullName, 'Mariam Al-Siddiqui');
  assert.equal(updated.username, 'mariam.s');
  assert.equal(updated.groupName, 'Senior Circle');

  // Verify recitation records & completed Khatms completely intact
  const afterRecords = await recitationRecordService.listStudentRecords('student-2');
  const afterProgress = computeStudentSequentialProgress('student-2', afterRecords);
  assert.equal(afterRecords.length, beforeRecords.length);
  assert.equal(afterProgress.completedKhatms, 1);
  assert.equal(afterProgress.currentKhatmAyahsCompleted, beforeProgress.currentKhatmAyahsCompleted);

  const logs = await mockAccountService.listAccountAuditLogs('student-2');
  assert.equal(logs[0].action, 'updated');
});

test('account activation, deactivation, suspension, and reactivation enforce auth restrictions and keep progress intact', async () => {
  memoryStore.clear();
  // student-1 starts active with 3 sequential records
  const beforeRecords = await recitationRecordService.listStudentRecords('student-1');

  // Deactivate -> cannot login
  await mockAccountService.changeAccountStatus('student-1', 'inactive', adminActor, 'Pause term');
  const inactiveLogin = await auth.login({ username: 'student01', password: 'DevStudent!2026' });
  assert.equal(inactiveLogin.success, false);
  assert.equal(inactiveLogin.errorCode, 'ACCOUNT_INACTIVE');

  // Activate -> can login again
  await mockAccountService.changeAccountStatus('student-1', 'active', adminActor, 'Returned');
  const activeLogin = await auth.login({ username: 'student01', password: 'DevStudent!2026' });
  assert.equal(activeLogin.success, true);

  // Suspend -> cannot login
  await mockAccountService.changeAccountStatus('student-1', 'suspended', adminActor, 'Policy check');
  const suspendedLogin = await auth.login({ username: 'student01', password: 'DevStudent!2026' });
  assert.equal(suspendedLogin.success, false);
  assert.equal(suspendedLogin.errorCode, 'ACCOUNT_SUSPENDED');

  // Reactivate -> can login again
  await mockAccountService.changeAccountStatus('student-1', 'active', adminActor, 'Cleared');
  const reactivatedLogin = await auth.login({ username: 'student01', password: 'DevStudent!2026' });
  assert.equal(reactivatedLogin.success, true);

  // Records untouched across all transitions
  const afterRecords = await recitationRecordService.listStudentRecords('student-1');
  assert.equal(afterRecords.length, beforeRecords.length);

  const logs = await mockAccountService.listAccountAuditLogs('student-1');
  assert.deepEqual(
    logs.map((l) => l.action),
    ['reactivated', 'suspended', 'activated', 'deactivated'],
  );
});

test('password reset updates mock auth, logs audit event without leaking plaintext password', async () => {
  memoryStore.clear();
  await mockAccountService.resetStudentPassword(
    'student-1',
    'NewSecret!2026',
    adminActor,
    'Requested by student',
  );

  const oldPass = await auth.login({ username: 'student01', password: 'DevStudent!2026' });
  assert.equal(oldPass.success, false);

  const newPass = await auth.login({ username: 'student01', password: 'NewSecret!2026' });
  assert.equal(newPass.success, true, JSON.stringify(newPass));

  const logs = await mockAccountService.listAccountAuditLogs('student-1');
  assert.equal(logs[0].action, 'password_reset');
  assert.equal(JSON.stringify(logs[0]).includes('NewSecret!2026'), false);
});

test('unauthorized student actors are blocked from all account management operations', async () => {
  memoryStore.clear();
  assert.equal(hasRequiredRole('student', ['admin', 'super_admin']), false);
  assert.equal(hasRequiredRole('admin', ['admin', 'super_admin']), true);
  assert.equal(hasRequiredRole('super_admin', ['admin', 'super_admin']), true);

  await assert.rejects(
    mockAccountService.createStudent(
      {
        fullName: 'Hacker',
        username: 'hacker01',
        studentId: 'STU-9000',
        groupName: 'None',
      },
      studentActor,
    ),
    /Unauthorized/i,
  );
  await assert.rejects(
    mockAccountService.changeAccountStatus('student-2', 'active', studentActor),
    /Unauthorized/i,
  );
  await assert.rejects(
    mockAccountService.resetStudentPassword('student-2', 'Password123', studentActor),
    /Unauthorized/i,
  );
});
