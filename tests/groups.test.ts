import assert from 'node:assert/strict';
import test from 'node:test';

// In-memory localStorage polyfill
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

import { groupService } from '../src/modules/groups/services/groupService';
import { computeGroupDashboardSummary } from '../src/modules/groups/utils/groupStats';
import { computeStudentSequentialProgress } from '../src/modules/progress/utils';
import { recitationRecordService } from '../src/modules/recitation/services/recitationRecordService';
import { SERVICE_CONFIG } from '../src/services/config';
import { mockAccountService } from '../src/services/mock/accountService';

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

test('official institution identity is Darul Hasanath', () => {
  assert.equal(SERVICE_CONFIG.institutionName, 'Darul Hasanath');
});

test('group creation, duplicate rejection, and rename syncing work safely', async () => {
  memoryStore.clear();
  const created = await groupService.createGroup(
    { name: 'Tahajjud Circle', description: 'Night reading cohort' },
    adminActor,
  );
  assert.equal(created.name, 'Tahajjud Circle');
  assert.equal(created.status, 'active');

  await assert.rejects(
    groupService.createGroup({ name: 'tahajjud circle' }, adminActor),
    /already exists/i,
  );

  // Rename an existing class containing students -> keeps students linked!
  const groups = await groupService.listGroups();
  assert.ok(groups.some((g) => g.name === 'Class 1'));
  assert.ok(groups.some((g) => g.name === 'Class 10'));
  const class1 = groups.find((g) => g.name === 'Class 1');
  assert.ok(class1);

  await groupService.updateGroup(
    class1.id,
    { name: 'Class 1 - A', description: 'Renamed section' },
    adminActor,
  );
  const stu1 = await mockAccountService.getAccountById('student-1');
  assert.equal(stu1?.groupName, 'Class 1 - A');
});

test('bulk assign, transfer, and remove keep single group invariant and preserve all Khatms & records', async () => {
  memoryStore.clear();
  const beforeRecs = await recitationRecordService.listStudentRecords('student-2');
  const beforeProg = computeStudentSequentialProgress('student-2', beforeRecs);
  assert.equal(beforeProg.completedKhatms, 1);

  // Transfer student-1 & student-2 to Class 2
  const changed = await groupService.assignStudentsToGroup(
    ['student-1', 'student-2'],
    'Class 2',
    adminActor,
    'Rebalancing classes',
  );
  assert.equal(changed, 2);

  const s1 = await mockAccountService.getAccountById('student-1');
  const s2 = await mockAccountService.getAccountById('student-2');
  assert.equal(s1?.groupName, 'Class 2');
  assert.equal(s2?.groupName, 'Class 2');

  // Remove student-2 from group -> unassigned
  await groupService.assignStudentsToGroup(['student-2'], '', adminActor);
  const s2AfterRemove = await mockAccountService.getAccountById('student-2');
  assert.equal(s2AfterRemove?.groupName, '');

  // Verify zero progress loss
  const afterRecs = await recitationRecordService.listStudentRecords('student-2');
  const afterProg = computeStudentSequentialProgress('student-2', afterRecs);
  assert.equal(afterRecs.length, beforeRecs.length);
  assert.equal(afterProg.completedKhatms, 1);

  // Verify audit logs created
  const logs = await mockAccountService.listAccountAuditLogs('student-2');
  assert.deepEqual(
    logs.map((l) => l.action),
    ['group_removed', 'group_transferred'],
  );
});

test('group statistics use sequential Khatm engine (partial progress never counts as completed)', async () => {
  memoryStore.clear();
  const [groups, students, records] = await Promise.all([
    groupService.listGroups(),
    mockAccountService.listAccounts({ role: 'student' }),
    recitationRecordService.listAllRecords(),
  ]);

  const summary = computeGroupDashboardSummary(groups, students, records);
  assert.equal(summary.totalStudents, 3);
  const class1Stat = summary.groupStats.find((g) => g.group.name === 'Class 1');
  assert.ok(class1Stat);
  // student-1 has 0 Khatms (56 partial ayahs), student-2 has 1 completed Khatm + 27 partial
  assert.equal(class1Stat.studentCount, 2);
  assert.equal(class1Stat.totalCompletedKhatms, 1);
  assert.equal(class1Stat.combinedPartialAyahs, 83);
});

test('unauthorized student actors are blocked from managing groups', async () => {
  await assert.rejects(
    groupService.createGroup({ name: 'Unauthorized Group' }, studentActor),
    /Unauthorized/i,
  );
  await assert.rejects(
    groupService.assignStudentsToGroup(['student-1'], 'Class 2', studentActor),
    /Unauthorized/i,
  );
});
