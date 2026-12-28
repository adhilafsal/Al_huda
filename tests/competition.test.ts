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

import { competitionManagementService } from '../src/modules/competition/services/competitionManagementService';
import {
  computeCompetitionMetrics,
  getEligibleStudents,
} from '../src/modules/competition/utils/competitionMetrics';
import type { RecitationRecord } from '../src/modules/recitation/types';
import type { UserAccount } from '../src/types';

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

function makeStudent(overrides: Partial<UserAccount> & { id: string; username: string }): UserAccount {
  return {
    fullName: overrides.username,
    studentId: `DH-${overrides.id}`,
    role: 'student',
    status: 'active',
    groupName: 'Al-Huda Youth Circle',
    createdAt: '2026-02-01T00:00:00Z',
    lastLoginAt: null,
    ...overrides,
  };
}

function makeRecord(params: {
  id: string;
  studentId: string;
  startPosition: number;
  endPosition: number;
  totalAyahs: number;
  date?: string;
}): RecitationRecord {
  return {
    id: params.id,
    studentId: params.studentId,
    studentName: params.studentId,
    studentUsername: params.studentId,
    date: params.date ?? '2026-12-24',
    startTime: '06:00',
    endTime: '06:30',
    referenceMethod: 'surah_ayah',
    startPosition: params.startPosition,
    endPosition: params.endPosition,
    startSurah: 1,
    startAyah: 1,
    endSurah: 114,
    endAyah: 6,
    startPage: 1,
    endPage: 604,
    startJuz: 1,
    endJuz: 30,
    totalAyahs: params.totalAyahs,
    totalPages: 604,
    flag: 'normal',
    createdAt: `${params.date ?? '2026-12-24'}T06:30:00Z`,
    updatedAt: `${params.date ?? '2026-12-24'}T06:30:00Z`,
  };
}

test('creates competition with validation and preserves multiple historical records', async () => {
  memoryStore.clear();

  // Reject empty name
  await assert.rejects(
    competitionManagementService.createCompetition(
      {
        name: '   ',
        description: 'Invalid',
        year: 2027,
        startDate: '2027-02-01',
        endDate: '2027-03-01',
        timeZone: 'Asia/Kolkata',
        participationMode: 'all_active',
        individualKhatmTarget: 1,
      },
      adminActor,
    ),
    /name is required/i,
  );

  // Reject reversed dates
  await assert.rejects(
    competitionManagementService.createCompetition(
      {
        name: 'Reversed Dates',
        description: 'Invalid',
        year: 2027,
        startDate: '2027-03-10',
        endDate: '2027-03-01',
        timeZone: 'Asia/Kolkata',
        participationMode: 'all_active',
        individualKhatmTarget: 1,
      },
      adminActor,
    ),
    /End date must be on or after/i,
  );

  // Reject invalid target < 1
  await assert.rejects(
    competitionManagementService.createCompetition(
      {
        name: 'Zero Target',
        description: 'Invalid',
        year: 2027,
        startDate: '2027-03-01',
        endDate: '2027-03-30',
        timeZone: 'Asia/Kolkata',
        participationMode: 'all_active',
        individualKhatmTarget: 0,
      },
      adminActor,
    ),
    /at least 1/i,
  );

  // Valid creation alongside seeded active & archived competitions
  const created = await competitionManagementService.createCompetition(
    {
      name: 'Darul Hasanath Ramadan 2027',
      description: 'Upcoming annual Khatm competition',
      year: 2027,
      startDate: '2027-02-08',
      endDate: '2027-03-09',
      timeZone: 'Asia/Kolkata',
      participationMode: 'all_active',
      individualKhatmTarget: 2,
      groupKhatmTarget: 10,
      participationTargetPercent: 95,
      status: 'draft',
    },
    adminActor,
  );

  assert.equal(created.status, 'draft');
  assert.equal(created.individualKhatmTarget, 2);
  assert.equal(created.groupKhatmTarget, 10);

  const all = await competitionManagementService.listCompetitions();
  assert.equal(all.length, 3); // 2027 draft + 2026 active + 2025 archived
});

test('supports editing active/draft competitions and locks completed/archived records', async () => {
  memoryStore.clear();

  const created = await competitionManagementService.createCompetition(
    {
      name: 'Draft Challenge',
      description: 'Initial desc',
      year: 2027,
      startDate: '2027-02-08',
      endDate: '2027-03-09',
      timeZone: 'Asia/Kolkata',
      participationMode: 'all_active',
      individualKhatmTarget: 1,
    },
    adminActor,
  );

  const updated = await competitionManagementService.updateCompetition(
    created.id,
    {
      name: 'Updated Challenge',
      individualKhatmTarget: 3,
      groupKhatmTarget: 12,
      reason: 'Raised Khatm target',
    },
    adminActor,
  );

  assert.equal(updated.name, 'Updated Challenge');
  assert.equal(updated.individualKhatmTarget, 3);
  assert.equal(updated.groupKhatmTarget, 12);

  // Date validation on update
  await assert.rejects(
    competitionManagementService.updateCompetition(
      created.id,
      { endDate: '2027-01-01' },
      adminActor,
    ),
    /End date must be on or after/i,
  );

  // Seeded 2025 competition is archived -> read-only
  await assert.rejects(
    competitionManagementService.updateCompetition(
      'comp-dh-2025',
      { name: 'Attempted Tamper' },
      adminActor,
    ),
    /read-only/i,
  );
});

test('enforces lifecycle transitions, prevents conflicting active competitions, and captures final snapshot', async () => {
  memoryStore.clear();

  const stuA = makeStudent({ id: 's-a', username: 'amina' });
  const stuB = makeStudent({ id: 's-b', username: 'bilal' });
  const recs: RecitationRecord[] = [
    makeRecord({ id: 'r1', studentId: 's-a', startPosition: 1, endPosition: 6236, totalAyahs: 6236 }),
    makeRecord({ id: 'r2', studentId: 's-b', startPosition: 1, endPosition: 500, totalAyahs: 500 }),
  ];

  const draft = await competitionManagementService.createCompetition(
    {
      name: 'Ramadan 2027',
      description: 'Test lifecycle',
      year: 2027,
      startDate: '2027-02-08',
      endDate: '2027-03-09',
      timeZone: 'Asia/Kolkata',
      participationMode: 'all_active',
      individualKhatmTarget: 1,
    },
    adminActor,
  );

  // Cannot jump directly from draft to completed
  await assert.rejects(
    competitionManagementService.transitionStatus(draft.id, 'completed', adminActor),
    /Invalid status transition/i,
  );

  // draft -> scheduled
  const scheduled = await competitionManagementService.transitionStatus(
    draft.id,
    'scheduled',
    adminActor,
  );
  assert.equal(scheduled.status, 'scheduled');

  // Cannot activate while seeded comp-dh-2026 is already active
  await assert.rejects(
    competitionManagementService.transitionStatus(draft.id, 'active', adminActor),
    /already active/i,
  );

  // Pause comp-dh-2026 first, then activate 2027
  const paused2026 = await competitionManagementService.transitionStatus(
    'comp-dh-2026',
    'paused',
    adminActor,
    { reason: 'Transitioning to 2027' },
  );
  assert.equal(paused2026.status, 'paused');

  const active2027 = await competitionManagementService.transitionStatus(
    draft.id,
    'active',
    adminActor,
    { reason: 'Official start' },
  );
  assert.equal(active2027.status, 'active');

  // active -> completed captures final snapshot
  const completed2027 = await competitionManagementService.transitionStatus(
    draft.id,
    'completed',
    adminActor,
    { allStudents: [stuA, stuB], allRecords: recs, reason: 'End of Ramadan' },
  );
  assert.equal(completed2027.status, 'completed');
  assert.ok(completed2027.finalResultsSnapshot);
  assert.equal(completed2027.finalResultsSnapshot.participantCount, 2);
  assert.equal(completed2027.finalResultsSnapshot.totalCompletedKhatms, 1);
  assert.equal(completed2027.finalResultsSnapshot.topRankings[0]?.studentId, 's-a');
  assert.equal(completed2027.finalResultsSnapshot.topRankings[0]?.completedKhatms, 1);
  assert.equal(completed2027.finalResultsSnapshot.topRankings[1]?.studentId, 's-b');
  assert.equal(completed2027.finalResultsSnapshot.topRankings[1]?.completedKhatms, 0);

  // completed -> cannot edit
  await assert.rejects(
    competitionManagementService.updateCompetition(
      draft.id,
      { name: 'Post-completion edit' },
      adminActor,
    ),
    /read-only/i,
  );

  // completed -> archived
  const archived2027 = await competitionManagementService.transitionStatus(
    draft.id,
    'archived',
    adminActor,
  );
  assert.equal(archived2027.status, 'archived');

  // archived has no valid outgoing transitions
  await assert.rejects(
    competitionManagementService.transitionStatus(draft.id, 'active', adminActor),
    /Invalid status transition/i,
  );
});

test('participation eligibility filters strictly to active students matching mode', () => {
  const s1 = makeStudent({ id: '1', username: 's1', status: 'active', groupName: 'Youth' });
  const s2 = makeStudent({ id: '2', username: 's2', status: 'active', groupName: 'Evening' });
  const s3 = makeStudent({ id: '3', username: 's3', status: 'inactive', groupName: 'Youth' });
  const s4 = makeStudent({ id: '4', username: 's4', status: 'suspended', groupName: 'Youth' });
  const all = [s1, s2, s3, s4];

  const base = {
    id: 'c1',
    name: 'Test',
    description: '',
    year: 2026,
    startDate: '2026-12-01',
    endDate: '2026-12-30',
    timeZone: 'Asia/Kolkata',
    status: 'active' as const,
    selectedGroupNames: ['Youth'],
    selectedStudentIds: ['2', '3'],
    individualKhatmTarget: 1,
    rules: '',
    createdAt: '',
    updatedAt: '',
  };

  assert.deepEqual(
    getEligibleStudents({ ...base, participationMode: 'all_active' }, all).map((s) => s.id),
    ['1', '2'],
  );
  assert.deepEqual(
    getEligibleStudents({ ...base, participationMode: 'selected_groups' }, all).map((s) => s.id),
    ['1'],
  );
  assert.deepEqual(
    getEligibleStudents({ ...base, participationMode: 'selected_students' }, all).map((s) => s.id),
    ['2'],
  );
});

test('ranks strictly by completed Khatms DESC, partial progress secondary, targets never alter Khatms', () => {
  const stuOneKhatm = makeStudent({ id: 's1', username: 'khatm1', groupName: 'Group A' });
  const stuPartialHigh = makeStudent({ id: 's2', username: 'partial99', groupName: 'Group A' });
  const stuPartialLow = makeStudent({ id: 's3', username: 'partial10', groupName: 'Group B' });

  const records: RecitationRecord[] = [
    // s1 completed 1 full sequential Khatm (6236 ayahs) + 0 partial
    makeRecord({ id: 'r1', studentId: 's1', startPosition: 1, endPosition: 6236, totalAyahs: 6236 }),
    // s2 read 6235 ayahs (99.98% partial, 0 completed Khatms!)
    makeRecord({ id: 'r2', studentId: 's2', startPosition: 1, endPosition: 6235, totalAyahs: 6235 }),
    // s3 read 100 ayahs (0 completed Khatms)
    makeRecord({ id: 'r3', studentId: 's3', startPosition: 1, endPosition: 100, totalAyahs: 100 }),
  ];

  const comp = {
    id: 'c-rank',
    name: 'Ranking Test',
    description: '',
    year: 2026,
    startDate: '2026-12-01',
    endDate: '2026-12-30',
    timeZone: 'Asia/Kolkata',
    status: 'active' as const,
    participationMode: 'all_active' as const,
    selectedGroupNames: [],
    selectedStudentIds: [],
    individualKhatmTarget: 2,
    groupKhatmTarget: 3,
    rules: '',
    createdAt: '',
    updatedAt: '',
  };

  const metrics = computeCompetitionMetrics(
    comp,
    [stuPartialHigh, stuPartialLow, stuOneKhatm],
    records,
  );

  // Ranking order: s1 (1 Khatm) > s2 (0 Khatms, 6235 partial) > s3 (0 Khatms, 100 partial)
  assert.deepEqual(
    metrics.leaderboard.map((r) => r.student.id),
    ['s1', 's2', 's3'],
  );
  assert.equal(metrics.totalCompletedKhatms, 1);
  assert.equal(metrics.leaderboard[0].completedKhatms, 1);
  assert.equal(metrics.leaderboard[0].meetsIndividualTarget, false); // target is 2
  assert.equal(metrics.leaderboard[1].completedKhatms, 0); // 6,235 ayahs != 1 Khatm!
  assert.equal(metrics.leaderboard[1].partialAyahs, 6235);
  assert.equal(metrics.studentsMeetingTarget, 0);

  // Group performance aggregation
  const groupA = metrics.groupPerformance.find((g) => g.groupName === 'Group A');
  assert.ok(groupA);
  assert.equal(groupA.totalCompletedKhatms, 1);
  assert.equal(groupA.groupTarget, 3);
  assert.equal(groupA.targetProgressPercent, 33);
});

test('blocks unauthorized student actors and records immutable audit trail on every change', async () => {
  memoryStore.clear();

  await assert.rejects(
    competitionManagementService.createCompetition(
      {
        name: 'Unauthorized',
        description: '',
        year: 2027,
        startDate: '2027-02-01',
        endDate: '2027-03-01',
        timeZone: 'Asia/Kolkata',
        participationMode: 'all_active',
        individualKhatmTarget: 1,
      },
      studentActor,
    ),
    /Unauthorized/i,
  );

  await assert.rejects(
    competitionManagementService.updateCompetition('comp-dh-2026', { name: 'Hack' }, studentActor),
    /Unauthorized/i,
  );

  await assert.rejects(
    competitionManagementService.transitionStatus('comp-dh-2026', 'paused', studentActor),
    /Unauthorized/i,
  );

  const created = await competitionManagementService.createCompetition(
    {
      name: 'Audit Test Competition',
      description: 'Testing audit logs',
      year: 2027,
      startDate: '2027-02-01',
      endDate: '2027-03-01',
      timeZone: 'Asia/Kolkata',
      participationMode: 'all_active',
      individualKhatmTarget: 1,
    },
    adminActor,
  );

  await competitionManagementService.updateCompetition(
    created.id,
    { individualKhatmTarget: 2, reason: 'Adjusted target' },
    adminActor,
  );
  await competitionManagementService.transitionStatus(created.id, 'scheduled', adminActor, {
    reason: 'Approved schedule',
  });

  const logs = await competitionManagementService.listAuditLogs(created.id);
  assert.equal(logs.length, 3);
  assert.deepEqual(
    logs.map((l) => l.action),
    ['status_changed', 'updated', 'created'],
  );
  assert.equal(logs[0].actorId, adminActor.actorId);
  assert.equal(logs[0].reason, 'Approved schedule');
});
