import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calculateAdminProgressSummary,
  calculateStudentProgress,
  runCompletionCycleEngine,
} from '../src/modules/progress/utils';
import { TOTAL_AYAHS } from '../src/modules/quran/constants';
import type { RecitationRecord } from '../src/modules/recitation/types';

function makeRecord(overrides: Partial<RecitationRecord> & { id: string; studentId: string; startPosition: number; endPosition: number }): RecitationRecord {
  const totalAyahs = overrides.endPosition - overrides.startPosition + 1;
  return {
    studentName: overrides.studentId,
    username: overrides.studentId,
    date: '2026-12-28',
    startTime: '06:00',
    endTime: '07:00',
    startSurah: 1,
    startAyah: 1,
    endSurah: 1,
    endAyah: 7,
    startPage: 1,
    endPage: 1,
    startJuz: 1,
    endJuz: 1,
    totalAyahs,
    referenceMethod: 'surah_ayah',
    source: 'manual',
    flag: 'normal',
    createdAt: '2026-12-28T06:00:00Z',
    updatedAt: '2026-12-28T06:00:00Z',
    ...overrides,
  };
}

test('A. Basic progress: zero, one, partial (3000), and exactly 6236 ayahs', () => {
  const zero = calculateStudentProgress('s0', [], { todayIso: '2026-12-28' });
  assert.equal(zero.completedCyclesCount, 0);
  assert.equal(zero.activeCycleUniqueAyahs, 0);
  assert.equal(zero.remainingAyahs, TOTAL_AYAHS);
  assert.equal(zero.currentCycleNumber, 1);

  const one = calculateStudentProgress(
    's1',
    [makeRecord({ id: 'r1', studentId: 's1', startPosition: 1, endPosition: 1 })],
    { todayIso: '2026-12-28' },
  );
  assert.equal(one.completedCyclesCount, 0);
  assert.equal(one.activeCycleUniqueAyahs, 1);
  assert.equal(one.remainingAyahs, 6235);

  // Student C: 3,000 unique ayahs
  const partial = calculateStudentProgress(
    'sc',
    [makeRecord({ id: 'rc1', studentId: 'sc', startPosition: 1, endPosition: 3000 })],
    { todayIso: '2026-12-28' },
  );
  assert.equal(partial.completedCyclesCount, 0);
  assert.equal(partial.activeCycleUniqueAyahs, 3000);
  assert.equal(partial.remainingAyahs, 3236);

  // Exactly 6,236 ayahs
  const exact = calculateStudentProgress(
    'se',
    [makeRecord({ id: 're1', studentId: 'se', startPosition: 1, endPosition: 6236 })],
    { todayIso: '2026-12-28' },
  );
  assert.equal(exact.completedCyclesCount, 1);
  assert.equal(exact.currentCycleNumber, 2);
  assert.equal(exact.activeCycleUniqueAyahs, 0);
  assert.equal(exact.completedCycles[0].totalAyahsCovered, 6236);
  assert.equal(exact.completedCycles[0].percentage, 100);
});

test('B. Multiple completion cycles: 1, 2, 3 complete + Student A (2 + 50%) and Student B (1 + 80%)', () => {
  // Student A: 2 complete + 50% of 3rd (3,118 ayahs)
  const studentARecords: RecitationRecord[] = [
    makeRecord({ id: 'a1', studentId: 'sa', date: '2026-12-10', startPosition: 1, endPosition: 6236, createdAt: '2026-12-10T10:00:00Z' }),
    makeRecord({ id: 'a2', studentId: 'sa', date: '2026-12-20', startPosition: 1, endPosition: 6236, createdAt: '2026-12-20T10:00:00Z' }),
    makeRecord({ id: 'a3', studentId: 'sa', date: '2026-12-28', startPosition: 1, endPosition: 3118, createdAt: '2026-12-28T10:00:00Z' }),
  ];
  const resA = calculateStudentProgress('sa', studentARecords, { todayIso: '2026-12-28' });
  assert.equal(resA.completedCyclesCount, 2);
  assert.equal(resA.currentCycleNumber, 3);
  assert.equal(resA.activeCycleUniqueAyahs, 3118);
  assert.equal(resA.activeCyclePercent, 50);
  assert.equal(resA.completedCycles[0].sourceRecordIds[0], 'a1');
  assert.equal(resA.completedCycles[1].sourceRecordIds[0], 'a2');

  // Student B: 1 complete + 80% of 2nd (4,989 / 6,236 = 80.0%)
  const studentBRecords: RecitationRecord[] = [
    makeRecord({ id: 'b1', studentId: 'sb', date: '2026-12-15', startPosition: 1, endPosition: 6236 }),
    makeRecord({ id: 'b2', studentId: 'sb', date: '2026-12-28', startPosition: 1, endPosition: 4989 }),
  ];
  const resB = calculateStudentProgress('sb', studentBRecords, { todayIso: '2026-12-28' });
  assert.equal(resB.completedCyclesCount, 1);
  assert.equal(resB.currentCycleNumber, 2);
  assert.equal(resB.activeCyclePercent, 80);

  // 3 complete Quran readings
  const threeRecords: RecitationRecord[] = [
    makeRecord({ id: 't1', studentId: 's3', date: '2026-12-05', startPosition: 1, endPosition: 6236 }),
    makeRecord({ id: 't2', studentId: 's3', date: '2026-12-15', startPosition: 1, endPosition: 6236 }),
    makeRecord({ id: 't3', studentId: 's3', date: '2026-12-25', startPosition: 1, endPosition: 6236 }),
  ];
  const res3 = calculateStudentProgress('s3', threeRecords, { todayIso: '2026-12-28' });
  assert.equal(res3.completedCyclesCount, 3);
  assert.equal(res3.allCycles.length, 4); // 3 completed + active #4
});

test('C. Strict sequential Khatm rejects out-of-order/repeated starts while retaining total session count', () => {
  const records: RecitationRecord[] = [
    // Al-Fatihah read 3 times inside incomplete Khatm #1
    makeRecord({ id: 'f1', studentId: 'sr', startPosition: 1, endPosition: 7, startTime: '05:00' }),
    makeRecord({ id: 'f2', studentId: 'sr', startPosition: 1, endPosition: 7, startTime: '12:00' }),
    makeRecord({ id: 'f3', studentId: 'sr', startPosition: 1, endPosition: 7, startTime: '20:00' }),
    // Overlapping range 5..12 does NOT start at expected #8 -> does not advance cursor
    makeRecord({ id: 'ov', studentId: 'sr', startPosition: 5, endPosition: 12, startTime: '21:00' }),
  ];
  const res = calculateStudentProgress('sr', records, { todayIso: '2026-12-28' });
  assert.equal(res.completedCyclesCount, 0);
  assert.equal(res.totalSessions, 4); // all sessions preserved in history
  assert.equal(res.totalAyahsRecited, 29); // 7+7+7+8
  assert.equal(res.activeCycleUniqueAyahs, 7); // cursor stays strictly at #8 (after 1..7)
  assert.equal(res.sequential.nextExpectedPosition, 8);
});

test('D. Integrity: duplicate processing is idempotent; flagged counted; excluded removed; edit/delete recalculates', () => {
  const rFull = makeRecord({ id: 'dup-id', studentId: 'si', startPosition: 1, endPosition: 6236 });
  const rFlagged = makeRecord({
    id: 'flag-id',
    studentId: 'si',
    date: '2026-12-29',
    startPosition: 1,
    endPosition: 100,
    flag: 'flagged',
  });
  const rExcluded = makeRecord({
    id: 'excl-id',
    studentId: 'si',
    date: '2026-12-30',
    startPosition: 101,
    endPosition: 300,
    flag: 'excluded',
  });

  // Pass rFull TWICE with same ID — must NOT create 2 completions!
  const res = runCompletionCycleEngine('si', [rFull, rFull, rFlagged, rExcluded]);
  assert.equal(res.completedCycles.length, 1);
  assert.equal(res.flaggedSessions, 1);
  assert.equal(res.excludedSessions, 1);
  assert.equal(res.activeCycle.totalAyahsCovered, 100); // flagged counted, excluded ignored

  // Simulate editing/deleting rFull -> recalculates to 0 completions & 100 ayahs in Cycle 1
  const afterDelete = runCompletionCycleEngine('si', [rFlagged, rExcluded]);
  assert.equal(afterDelete.completedCycles.length, 0);
  assert.equal(afterDelete.activeCycle.completionNumber, 1);
  assert.equal(afterDelete.activeCycle.totalAyahsCovered, 100);
});

test('E. Multi-student isolation & admin cohort aggregation', () => {
  const records: RecitationRecord[] = [
    makeRecord({ id: 'm1', studentId: 'stu-1', studentName: 'Amina', username: 'amina', startPosition: 1, endPosition: 6236 }),
    makeRecord({ id: 'm2', studentId: 'stu-2', studentName: 'Mariam', username: 'mariam', startPosition: 1, endPosition: 1000 }),
  ];

  const stu2Only = calculateStudentProgress('stu-2', records, { todayIso: '2026-12-28' });
  assert.equal(stu2Only.completedCyclesCount, 0);
  assert.equal(stu2Only.activeCycleUniqueAyahs, 1000);

  const admin = calculateAdminProgressSummary(records, [
    { id: 'stu-1', fullName: 'Amina', username: 'amina' },
    { id: 'stu-2', fullName: 'Mariam', username: 'mariam' },
    { id: 'stu-3', fullName: 'Omar', username: 'omar' },
  ]);
  assert.equal(admin.totalRegisteredStudents, 3);
  assert.equal(admin.activeReadingStudents, 2);
  assert.equal(admin.totalQuranCompletions, 1);
  assert.equal(admin.studentsWithCompletion, 1);
  assert.equal(admin.totalReportedAyahs, 7236);
});
