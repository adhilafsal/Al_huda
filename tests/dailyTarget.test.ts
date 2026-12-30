import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  buildCampaignPeriodReport,
  calculateRangeJuzBreakdown,
  CANONICAL_JUZ_BOUNDARIES,
  computeAdminDailyCampaignSummary,
  computeStudentDailyTargetSummary,
  computeStudentSequentialProgress,
  DEFAULT_DAILY_JUZ_TARGET,
  getDateInTimeZone,
} from '../src/modules/progress/utils';
import type { RecitationRecord } from '../src/modules/recitation/types';
import { QuranMetadataEngine } from '../src/modules/quran/utils';
import type { QuranMetaDataset } from '../src/modules/quran/types';

// Load verified canonical Quran metadata dataset from disk for exact boundary verification
const metaPath = path.resolve(process.cwd(), 'public/data/quran/quran-meta.json');
const metaDataset = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as QuranMetaDataset;
const engine = new QuranMetadataEngine(metaDataset);

function makeRec(overrides: Partial<RecitationRecord> & { id: string; startPosition: number; endPosition: number }): RecitationRecord {
  const startMeta = engine.getAyahByGlobal(overrides.startPosition)!;
  const endMeta = engine.getAyahByGlobal(overrides.endPosition)!;
  const date = overrides.date ?? '2026-12-30';
  const startTime = overrides.startTime ?? '05:00';
  return {
    studentId: 'stu-1',
    studentName: 'Student One',
    username: 'student01',
    date,
    prayerTime: 'subh',
    startTime,
    endTime: startTime,
    startSurah: startMeta.surahNumber,
    startAyah: startMeta.ayahNumber,
    endSurah: endMeta.surahNumber,
    endAyah: endMeta.ayahNumber,
    startPage: startMeta.page,
    endPage: endMeta.page,
    startJuz: startMeta.juz,
    endJuz: endMeta.juz,
    totalAyahs: overrides.endPosition - overrides.startPosition + 1,
    referenceMethod: 'surah_ayah',
    source: 'manual',
    flag: 'normal',
    createdAt: `${date}T${startTime}:00Z`,
    updatedAt: `${date}T${startTime}:00Z`,
    ...overrides,
  };
}

test('canonical Juz fallback boundaries match verified quran-meta.json byte-for-byte', () => {
  const metaJuzs = engine.getAllJuzs();
  assert.equal(metaJuzs.length, 30);
  assert.equal(CANONICAL_JUZ_BOUNDARIES.length, 30);
  let total = 0;
  for (let i = 0; i < 30; i += 1) {
    assert.equal(CANONICAL_JUZ_BOUNDARIES[i].number, metaJuzs[i].number);
    assert.equal(CANONICAL_JUZ_BOUNDARIES[i].startGlobalAyah, metaJuzs[i].startGlobalAyah);
    assert.equal(CANONICAL_JUZ_BOUNDARIES[i].endGlobalAyah, metaJuzs[i].endGlobalAyah);
    assert.equal(CANONICAL_JUZ_BOUNDARIES[i].ayahCount, metaJuzs[i].ayahCount);
    total += CANONICAL_JUZ_BOUNDARIES[i].ayahCount;
  }
  assert.equal(total, 6236);
  // Confirm non-uniform canonical Juz sizes (Juz 6 = 110, Juz 30 = 564)
  assert.equal(metaJuzs[5].ayahCount, 110);
  assert.equal(metaJuzs[29].ayahCount, 564);
  assert.equal(DEFAULT_DAILY_JUZ_TARGET, 3);
});

test('1. student reads exactly 3 canonical Juz (Juz 1–3 = 385 ayahs)', () => {
  const records = [makeRec({ id: 'r1', startPosition: 1, endPosition: 385, date: '2026-12-30' })];
  const summary = computeStudentDailyTargetSummary('stu-1', records, {
    todayIso: '2026-12-30',
    engine,
  });

  assert.equal(summary.dailyTarget, 3);
  assert.equal(summary.daysPerKhatm, 10);
  assert.equal(summary.today.completedJuzs, 3);
  assert.equal(summary.today.juzReadToday, 3);
  assert.equal(summary.today.remainingJuz, 0);
  assert.equal(summary.today.achievementPercent, 100);
  assert.equal(summary.today.status, 'target_achieved');
  assert.equal(summary.today.totalAyahsRecited, 385);
  assert.equal(summary.totalJuzCompleted, 3);
  assert.equal(summary.targetStreakDays, 1);
});

test('2. student reads less than 3 Juz (2 Juz = 66.67%, partial Juz calculated canonically)', () => {
  const records = [makeRec({ id: 'r1', startPosition: 1, endPosition: 259, date: '2026-12-30' })];
  const summary = computeStudentDailyTargetSummary('stu-1', records, {
    todayIso: '2026-12-30',
    engine,
  });

  assert.equal(summary.today.completedJuzs, 2);
  assert.equal(summary.today.juzReadToday, 2);
  assert.equal(summary.today.remainingJuz, 1);
  assert.equal(summary.today.achievementPercent, 66.67);
  assert.equal(summary.today.status, 'in_progress');

  // Half of Juz 1 = 74 / 148 = 0.5 Juz (NOT 74 / (6236/30) = 0.356!)
  const halfJuz = calculateRangeJuzBreakdown(1, 74, engine);
  assert.equal(halfJuz.juzFractionTotal, 0.5);
  assert.deepEqual(halfJuz.completedJuzNumbers, []);
});

test('3. student reads more than 3 Juz (4 Juz = target_exceeded)', () => {
  const records = [makeRec({ id: 'r1', startPosition: 1, endPosition: 516, date: '2026-12-30' })];
  const summary = computeStudentDailyTargetSummary('stu-1', records, {
    todayIso: '2026-12-30',
    engine,
  });

  assert.equal(summary.today.completedJuzs, 4);
  assert.equal(summary.today.juzReadToday, 4);
  assert.equal(summary.today.remainingJuz, 0);
  assert.equal(summary.today.achievementPercent, 133.33);
  assert.equal(summary.today.progressBarPercent, 100);
  assert.equal(summary.today.status, 'target_exceeded');
});

test('4. student completes 3 Juz across multiple sessions on the same day', () => {
  const records = [
    makeRec({ id: 's1', startPosition: 1, endPosition: 148, startTime: '05:00' }), // Juz 1 (Subh)
    makeRec({ id: 's2', startPosition: 149, endPosition: 259, startTime: '12:30' }), // Juz 2 (Zuhr)
    makeRec({ id: 's3', startPosition: 260, endPosition: 385, startTime: '16:00' }), // Juz 3 (Asar)
  ];
  const summary = computeStudentDailyTargetSummary('stu-1', records, {
    todayIso: '2026-12-30',
    engine,
  });

  assert.equal(summary.today.sessionCount, 3);
  assert.equal(summary.today.completedJuzs, 3);
  assert.equal(summary.today.juzReadToday, 3);
  assert.equal(summary.today.status, 'target_achieved');
  assert.equal(summary.today.firstPosition?.globalAyah, 1);
  assert.equal(summary.today.lastPosition?.globalAyah, 385);
});

test('5. student reads across a Juz boundary in one submission', () => {
  // Half of Juz 1 (74 ayahs) + all of Juz 2 (111 ayahs) + half of Juz 3 (63 ayahs)
  // From global 75 to 322 -> 74/148 + 111/111 + 63/126 = 2.0 Juz
  const breakdown = calculateRangeJuzBreakdown(75, 322, engine);
  assert.equal(Math.round(breakdown.juzFractionTotal * 100) / 100, 2);
  assert.deepEqual(breakdown.completedJuzNumbers, [1, 2]);
  assert.equal(breakdown.perJuz.length, 3);
});

test('6. duplicate recitation record IDs do not inflate Juz progress', () => {
  const r1 = makeRec({ id: 'dup-1', startPosition: 1, endPosition: 148 });
  const summary = computeStudentDailyTargetSummary('stu-1', [r1, r1, { ...r1 }], {
    todayIso: '2026-12-30',
    engine,
  });

  assert.equal(summary.today.sessionCount, 1);
  assert.equal(summary.today.completedJuzs, 1);
  assert.equal(summary.today.juzReadToday, 1);
  assert.equal(summary.today.totalAyahsRecited, 148);
});

test('7. student continues reading after completing the daily target', () => {
  const records = [
    makeRec({ id: 'a1', startPosition: 1, endPosition: 385, startTime: '05:00' }), // 3 Juz
    makeRec({ id: 'a2', startPosition: 386, endPosition: 516, startTime: '20:00' }), // +1 Juz
  ];
  const summary = computeStudentDailyTargetSummary('stu-1', records, {
    todayIso: '2026-12-30',
    engine,
  });

  assert.equal(summary.today.completedJuzs, 4);
  assert.equal(summary.today.juzReadToday, 4);
  assert.equal(summary.today.status, 'target_exceeded');
  assert.equal(summary.today.sessionCount, 2);
});

test('8 & 9. student completes full Khatm (6,236 ayahs) and starts new Khatm on same/next day', () => {
  const records = [
    makeRec({ id: 'k1-a', startPosition: 1, endPosition: 5672, date: '2026-12-29', startTime: '05:00' }), // Juz 1..29
    makeRec({ id: 'k1-b', startPosition: 5673, endPosition: 6236, date: '2026-12-30', startTime: '05:00' }), // Juz 30 (564 ayahs) -> completes Khatm #1
    makeRec({ id: 'k2-a', startPosition: 1, endPosition: 259, date: '2026-12-30', startTime: '12:30' }), // Khatm #2 Juz 1 & 2
  ];
  const seq = computeStudentSequentialProgress('stu-1', records, engine);
  assert.equal(seq.completedKhatms, 1);
  assert.equal(seq.currentKhatmNumber, 2);

  const summary = computeStudentDailyTargetSummary('stu-1', records, {
    todayIso: '2026-12-30',
    engine,
  });

  assert.equal(summary.completedKhatms, 1);
  assert.equal(summary.currentKhatmNumber, 2);
  assert.equal(summary.currentKhatmCompletedJuzs, 2);
  assert.equal(summary.totalJuzCompleted, 32);
  assert.equal(summary.today.completedJuzs, 3); // Juz 30 (Khatm #1) + Juz 1, 2 (Khatm #2)
  assert.equal(summary.today.juzReadToday, 3);
  assert.equal(summary.today.status, 'target_achieved');
  assert.equal(summary.targetStreakDays, 2); // Both Dec 29 & Dec 30 hit >=3 Juz!
});

test('10. reading date respects institution timezone across midnight boundary', () => {
  // 2026-12-29T20:00:00Z is 2026-12-30 01:30 AM IST (Asia/Kolkata = UTC+5:30)
  const utcIso = '2026-12-29T20:00:00Z';
  assert.equal(getDateInTimeZone(utcIso, 'UTC'), '2026-12-29');
  assert.equal(getDateInTimeZone(utcIso, 'Asia/Kolkata'), '2026-12-30');

  const records = [
    makeRec({
      id: 'tz-1',
      startPosition: 1,
      endPosition: 148,
      date: '2026-12-29',
      createdAt: utcIso,
    }),
  ];
  const istSummary = computeStudentDailyTargetSummary('stu-1', records, {
    timeZone: 'Asia/Kolkata',
    todayIso: '2026-12-30',
    deriveDateFromTimestamp: true,
    engine,
  });
  assert.equal(istSummary.today.completedJuzs, 1);
  assert.equal(istSummary.today.date, '2026-12-30');
});

test('11. different students daily records remain completely isolated', () => {
  const records = [
    makeRec({ id: 'a1', studentId: 'stu-a', startPosition: 1, endPosition: 385 }),
    makeRec({ id: 'b1', studentId: 'stu-b', startPosition: 1, endPosition: 148 }),
  ];

  const sumA = computeStudentDailyTargetSummary('stu-a', records, { todayIso: '2026-12-30', engine });
  const sumB = computeStudentDailyTargetSummary('stu-b', records, { todayIso: '2026-12-30', engine });

  assert.equal(sumA.today.completedJuzs, 3);
  assert.equal(sumA.today.status, 'target_achieved');
  assert.equal(sumB.today.completedJuzs, 1);
  assert.equal(sumB.today.status, 'in_progress');
});

test('12. admin dashboard statistics and period reports match actual recitation records', () => {
  const students = [
    { id: 'stu-a', fullName: 'Amina', username: 'amina', groupName: 'Group A' },
    { id: 'stu-b', fullName: 'Mariam', username: 'mariam', groupName: 'Group A' },
    { id: 'stu-c', fullName: 'Omar', username: 'omar', groupName: 'Group B' },
  ];
  const records = [
    makeRec({ id: 'a1', studentId: 'stu-a', startPosition: 1, endPosition: 516, date: '2026-12-30' }), // 4 Juz (exceeded)
    makeRec({ id: 'b1', studentId: 'stu-b', startPosition: 1, endPosition: 148, date: '2026-12-30' }), // 1 Juz (in_progress)
    // stu-c has not started
  ];

  const admin = computeAdminDailyCampaignSummary(students, records, {
    targetDate: '2026-12-30',
    engine,
  });

  assert.equal(admin.totalEnrolledStudents, 3);
  assert.equal(admin.studentsAchievedTarget, 1);
  assert.equal(admin.studentsExceededTarget, 1);
  assert.equal(admin.studentsBelowTarget, 1);
  assert.equal(admin.studentsNotStarted, 1);
  assert.equal(admin.totalJuzReadToday, 5);
  assert.equal(admin.totalJuzCompletedToday, 5);
  assert.equal(admin.overallAchievementPercent, 33.3);
  assert.equal(admin.groupRows.length, 2);
  assert.equal(admin.groupRows[0].groupName, 'Group A');
  assert.equal(admin.groupRows[0].totalJuzRead, 5);
  assert.equal(admin.groupRows[0].achievementPercent, 50);
  assert.equal(admin.groupRows[1].groupName, 'Group B');
  assert.equal(admin.groupRows[1].notStartedCount, 1);

  const weekly = buildCampaignPeriodReport(students, records, 'weekly', { engine });
  assert.equal(weekly.length, 1);
  assert.equal(weekly[0].totalJuzRead, 5);
  assert.equal(weekly[0].targetAchievedDays, 1);
});
