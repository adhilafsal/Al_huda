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

import { computeCompetitionMetrics } from '../src/modules/competition/utils/competitionMetrics';
import {
  buildCompetitionSummaryExportData,
  buildGroupReportExportData,
  buildKhatmHistoryExportData,
  buildLeaderboardExportData,
  buildRecitationRecordsExportData,
  buildSafeCsvContent,
  buildSafeXlsxBuffer,
  buildSimplePdfBytes,
  buildStudentReportExportData,
  buildWinnerListExportData,
} from '../src/modules/competition/utils/reportExportUtils';
import {
  aggregateGlobalAuditLogs,
  filterGlobalAuditLogs,
} from '../src/modules/system/utils/globalAudit';
import type { CompetitionConfig } from '../src/modules/competition/types/competition';
import type { RecitationRecord } from '../src/modules/recitation/types';
import { mockAccountService } from '../src/services/mock/accountService';
import type { UserAccount } from '../src/types';

const superAdminActor = {
  actorId: 'usr-super-1',
  actorName: 'Yusuf Al-Huda',
  actorRole: 'super_admin' as const,
};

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

function makeStudent(id: string, name: string, groupName: string): UserAccount {
  return {
    id,
    fullName: name,
    username: name.toLowerCase().replace(/\s+/g, ''),
    studentId: `DH-${id}`,
    role: 'student',
    status: 'active',
    groupName,
    avatarInitials: name.slice(0, 2).toUpperCase(),
    createdAt: '2026-02-01T00:00:00Z',
  };
}

function makeRec(id: string, studentId: string, start: number, end: number, count: number): RecitationRecord {
  return {
    id,
    studentId,
    studentName: studentId,
    username: studentId,
    date: '2026-12-25',
    startTime: '06:00',
    endTime: '06:30',
    referenceMethod: 'surah_ayah',
    source: 'manual',
    startPosition: start,
    endPosition: end,
    startSurah: 1,
    startAyah: 1,
    endSurah: 114,
    endAyah: 6,
    startPage: 1,
    endPage: 604,
    startJuz: 1,
    endJuz: 30,
    totalAyahs: count,
    flag: 'normal',
    notes: '=SUM(1+1)', // Formula injection payload for testing
    createdAt: '2026-12-25T06:30:00Z',
    updatedAt: '2026-12-25T06:30:00Z',
  };
}

test('leaderboard & group metrics rank strictly by completed Khatms DESC and keep partial secondary', () => {
  const s1 = makeStudent('s1', 'Amina', 'Group A');
  const s2 = makeStudent('s2', 'Bilal', 'Group A');
  const s3 = makeStudent('s3', 'Caleb', 'Group B');
  const comp: CompetitionConfig = {
    id: 'c1',
    name: 'Test Comp',
    description: '',
    year: 2026,
    startDate: '2026-12-01',
    endDate: '2026-12-30',
    timeZone: 'Asia/Kolkata',
    status: 'active',
    participationMode: 'all_active',
    selectedGroupNames: [],
    selectedStudentIds: [],
    individualKhatmTarget: 1,
    groupKhatmTarget: 3,
    rules: '',
    createdAt: '',
    updatedAt: '',
  };
  const recs = [
    makeRec('r1', 's1', 1, 6236, 6236), // 1 Khatm
    makeRec('r2', 's2', 1, 6235, 6235), // 0 Khatms (partial only!)
    makeRec('r3', 's3', 1, 6236, 6236), // 1 Khatm
  ];

  const metrics = computeCompetitionMetrics(comp, [s1, s2, s3], recs);
  assert.equal(metrics.leaderboard[0].completedKhatms, 1);
  assert.equal(metrics.leaderboard[1].completedKhatms, 1);
  assert.equal(metrics.leaderboard[2].completedKhatms, 0);
  assert.equal(metrics.groupPerformance[0].totalCompletedKhatms, 1);
  assert.equal(metrics.groupPerformance[1].totalCompletedKhatms, 1);
});

test('CSV, Excel (.xlsx), and PDF exports work, sanitize formulas, and omit passwords', () => {
  const s1 = makeStudent('s1', '=EVIL() Amina', 'Group A');
  const recs = [makeRec('r1', 's1', 1, 6236, 6236)];
  const comp: CompetitionConfig = {
    id: 'c1',
    name: 'Darul Hasanath 2026',
    description: '',
    year: 2026,
    startDate: '2026-12-01',
    endDate: '2026-12-30',
    timeZone: 'Asia/Kolkata',
    status: 'active',
    participationMode: 'all_active',
    selectedGroupNames: [],
    selectedStudentIds: [],
    individualKhatmTarget: 1,
    rules: '',
    createdAt: '',
    updatedAt: '',
  };

  // All 7 builders run cleanly
  const studentMap = new Map([[s1.id, s1]]);
  const leaderboardPayload = buildLeaderboardExportData(comp, [], studentMap, false);
  const groupPayload = buildGroupReportExportData(comp, []);
  const compPayload = buildCompetitionSummaryExportData([comp]);
  const khatmPayload = buildKhatmHistoryExportData([s1], recs);
  const recPayload = buildRecitationRecordsExportData(recs);
  const stuPayload = buildStudentReportExportData(s1, recs);
  const winnerPayload = buildWinnerListExportData(comp, [], null);

  for (const p of [leaderboardPayload, groupPayload, compPayload, khatmPayload, recPayload, stuPayload, winnerPayload]) {
    assert.ok(p.headers.length > 0);
    assert.ok(!p.headers.some((h) => /password|secret|token/i.test(h)));
  }

  // Formula injection neutralized in CSV
  const csv = buildSafeCsvContent(stuPayload);
  assert.ok(csv.includes("'=SUM(1+1)"));

  // Real XLSX buffer starts with PK zip signature
  const xlsx = buildSafeXlsxBuffer(stuPayload);
  assert.equal(xlsx[0], 0x50); // P
  assert.equal(xlsx[1], 0x4b); // K

  // Real PDF starts with %PDF-1.4, includes institution branding, and ends with %%EOF
  const pdfBytes = buildSimplePdfBytes(stuPayload);
  const pdfStr = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfStr.startsWith('%PDF-1.4'));
  assert.ok(pdfStr.includes('Darul Hasanath'));
  assert.ok(pdfStr.endsWith('%%EOF'));
});

test('Super Admin manages admin accounts, blocks admin/student, and protects last active Super Admin', async () => {
  memoryStore.clear();

  // Regular admin and student CANNOT create, edit, suspend, or reset admin accounts
  await assert.rejects(
    mockAccountService.createAdminAccount(
      { fullName: 'Rogue Admin', username: 'rogue', role: 'super_admin', initialPassword: 'Password!1' },
      adminActor,
    ),
    /Unauthorized/i,
  );
  await assert.rejects(
    mockAccountService.changeAdminAccountStatus('usr-admin-1', 'suspended', studentActor),
    /Unauthorized/i,
  );

  // Last active Super Admin CANNOT be demoted, deactivated, or suspended
  await assert.rejects(
    mockAccountService.updateAdminAccount(
      'usr-super-1',
      { fullName: 'Yusuf Al-Huda', username: 'superadmin', role: 'admin' },
      superAdminActor,
    ),
    /last active Super Administrator/i,
  );
  await assert.rejects(
    mockAccountService.changeAdminAccountStatus('usr-super-1', 'suspended', superAdminActor),
    /last active Super Administrator/i,
  );
  await assert.rejects(
    mockAccountService.changeAdminAccountStatus('usr-super-1', 'inactive', superAdminActor),
    /last active Super Administrator/i,
  );

  // Super Admin creates a new admin and a second super_admin
  const newAdmin = await mockAccountService.createAdminAccount(
    { fullName: 'Hassan Ali', username: 'hassanadmin', role: 'admin', initialPassword: 'SafePass!123' },
    superAdminActor,
  );
  assert.equal(newAdmin.role, 'admin');
  assert.equal(newAdmin.status, 'active');

  const updatedAdmin = await mockAccountService.updateAdminAccount(
    newAdmin.id,
    { fullName: 'Hassan Ali Senior', username: 'hassanadmin', role: 'super_admin' },
    superAdminActor,
  );
  assert.equal(updatedAdmin.role, 'super_admin');

  // Password reset never leaks plaintext password in audit log
  await mockAccountService.resetAdminPassword(newAdmin.id, 'TopSecret!999', superAdminActor);
  const logs = await mockAccountService.listAccountAuditLogs(newAdmin.id);
  const serialized = JSON.stringify(logs);
  assert.ok(!serialized.includes('SafePass!123'));
  assert.ok(!serialized.includes('TopSecret!999'));

  // Now suspending the second super_admin works because usr-super-1 is still active
  const suspended = await mockAccountService.changeAdminAccountStatus(
    newAdmin.id,
    'suspended',
    superAdminActor,
    'Leave of absence',
  );
  assert.equal(suspended.status, 'suspended');

  const reactivated = await mockAccountService.changeAdminAccountStatus(
    newAdmin.id,
    'active',
    superAdminActor,
  );
  assert.equal(reactivated.status, 'active');
});

test('global audit aggregator merges and filters across accounts, recitations, competitions, and prizes', () => {
  const entries = aggregateGlobalAuditLogs({
    accountLogs: [
      {
        id: 'a1',
        accountId: 's1',
        username: 'amina',
        action: 'updated',
        actorId: 'usr-admin-1',
        actorName: 'Fatima Zahra',
        actorRole: 'admin',
        reason: 'Updated group',
        newSummary: 'Group A',
        timestamp: '2026-12-26T10:00:00Z',
      },
    ],
    recitationLogs: [
      {
        id: 'r1',
        recordId: 'REC-1',
        action: 'flagged',
        actorId: 'usr-admin-1',
        actorName: 'Fatima Zahra',
        actorRole: 'admin',
        reason: 'Double-check pages',
        timestamp: '2026-12-27T10:00:00Z',
      },
    ],
    competitionLogs: [
      {
        id: 'c1',
        competitionId: 'comp-dh-2026',
        competitionName: 'Ramadan 2026',
        action: 'status_changed',
        actorId: 'usr-super-1',
        actorName: 'Yusuf Al-Huda',
        actorRole: 'super_admin',
        reason: 'Activated',
        timestamp: '2026-12-28T10:00:00Z',
      },
    ],
    prizeLogs: [
      {
        id: 'p1',
        competitionId: 'comp-dh-2026',
        action: 'prize_created',
        targetName: 'First Prize',
        actorId: 'usr-super-1',
        actorName: 'Yusuf Al-Huda',
        actorRole: 'super_admin',
        timestamp: '2026-12-28T12:00:00Z',
      },
    ],
  });

  assert.equal(entries.length, 4);
  assert.equal(entries[0].id, 'p1'); // newest first

  assert.equal(filterGlobalAuditLogs(entries, { actor: 'Yusuf' }).length, 2);
  assert.equal(filterGlobalAuditLogs(entries, { competitionId: 'comp-dh-2026' }).length, 2);
  assert.equal(filterGlobalAuditLogs(entries, { dateFrom: '2026-12-28' }).length, 2);
  assert.equal(filterGlobalAuditLogs(entries, { action: 'flagged' }).length, 1);
  assert.equal(filterGlobalAuditLogs(entries, { source: 'account' }).length, 1);
});
