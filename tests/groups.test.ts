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

  // Rename an existing group containing students -> keeps students linked!
  const groups = await groupService.listGroups();
  const youth = groups.find((g) => g.name === 'Al-Huda Youth Circle');
  assert.ok(youth);

  await groupService.updateGroup(
    youth.id,
    { name: 'Darul Hasanath Youth', description: 'Renamed circle' },
    adminActor,
  );
  const stu1 = await mockAccountService.getAccountById('student-1');
  assert.equal(stu1?.groupName, 'Darul Hasanath Youth');
});

test('bulk assign, transfer, and remove keep single group invariant and preserve all Khatms & records', async () => {
  memoryStore.clear();
  const beforeRecs = await recitationRecordService.listStudentRecords('student-2');
  const beforeProg = computeStudentSequentialProgress('student-2', beforeRecs);
  assert.equal(beforeProg.completedKhatms, 1);

  // Transfer student-1 & student-2 to Evening Circle
  const changed = await groupService.assignStudentsToGroup(
    ['student-1', 'student-2'],
    'Evening Circle',
    adminActor,
    'Rebalancing circles',
  );
  assert.equal(changed, 2);

  const s1 = await mockAccountService.getAccountById('student-1');
  const s2 = await mockAccountService.getAccountById('student-2');
  assert.equal(s1?.groupName, 'Evening Circle');
  assert.equal(s2?.groupName, 'Evening Circle');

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
  const youthStat = summary.groupStats.find((g) => g.group.name === 'Al-Huda Youth Circle');
  assert.ok(youthStat);
  // student-1 has 0 Khatms (56 partial ayahs), student-2 has 1 completed Khatm + 27 partial
  assert.equal(youthStat.studentCount, 2);
  assert.equal(youthStat.totalCompletedKhatms, 1);
  assert.equal(youthStat.combinedPartialAyahs, 83);
});

test('unauthorized student actors are blocked from managing groups', async () => {
  await assert.rejects(
    groupService.createGroup({ name: 'Unauthorized Group' }, studentActor),
    /Unauthorized/i,
  );
  await assert.rejects(
    groupService.assignStudentsToGroup(['student-1'], 'Evening Circle', studentActor),
    /Unauthorized/i,
  );
});
