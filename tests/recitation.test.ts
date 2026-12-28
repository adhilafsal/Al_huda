import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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

import type { QuranMetaDataset } from '../src/modules/quran/types';
import { QuranMetadataEngine } from '../src/modules/quran/utils';
import { recitationRecordService } from '../src/modules/recitation/services/recitationRecordService';
import {
  analyzeRangeOverlap,
  computeOfficialCoverage,
  resolveRecitationRange,
} from '../src/modules/recitation/utils/recitationRangeEngine';

const metaDataset = JSON.parse(
  fs.readFileSync(path.resolve('public/data/quran/quran-meta.json'), 'utf8'),
) as QuranMetaDataset;
const engine = new QuranMetadataEngine(metaDataset);

test('1. Immediate recording & immediate progress update (no approval queue)', async () => {
  memoryStore.clear();
  const range = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 1,
    startAyah: 1,
    endSurah: 1,
    endAyah: 7,
  });
  assert.equal(range.valid, true);

  const rec = await recitationRecordService.submitRecord({
    studentId: 'stu-auto',
    studentName: 'Auto Student',
    username: 'autostu',
    date: '2026-12-28',
    startTime: '06:00',
    endTime: '06:10',
    range,
    referenceMethod: 'surah_ayah',
    source: 'quran_reader',
  });

  assert.equal(rec.flag, 'normal');
  const mine = await recitationRecordService.listStudentRecords('stu-auto');
  const stats = computeOfficialCoverage(mine, '2026-12-28');
  assert.equal(stats.uniqueAyahsCovered, 7);
  assert.equal(stats.todaySessions, 1);
  assert.equal(stats.todayAyahs, 7);
});

test('2. Multiple daily sessions, repeated recitations & overlapping ranges deduplicate accurately', async () => {
  memoryStore.clear();
  const r1 = resolveRecitationRange(engine, { method: 'page', startPage: 1, endPage: 1 }); // 1..7 (7 ayahs)
  const r2 = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 1,
    startAyah: 5,
    endSurah: 2,
    endAyah: 5,
  }); // 5..12 (8 ayahs, 3 overlap)
  const rRepeat = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 1,
    startAyah: 1,
    endSurah: 1,
    endAyah: 7,
  }); // exact repeat of r1

  await recitationRecordService.submitRecord({
    studentId: 'stu-dup',
    studentName: 'Dup Student',
    username: 'dup',
    date: '2026-12-28',
    startTime: '05:00',
    endTime: '05:10',
    range: r1,
    referenceMethod: 'page',
    source: 'manual',
  });
  const rec2 = await recitationRecordService.submitRecord({
    studentId: 'stu-dup',
    studentName: 'Dup Student',
    username: 'dup',
    date: '2026-12-28',
    startTime: '12:00',
    endTime: '12:20',
    range: r2,
    referenceMethod: 'surah_ayah',
    source: 'manual',
  });
  const rec3 = await recitationRecordService.submitRecord({
    studentId: 'stu-dup',
    studentName: 'Dup Student',
    username: 'dup',
    date: '2026-12-28',
    startTime: '20:00',
    endTime: '20:10',
    range: rRepeat,
    referenceMethod: 'surah_ayah',
    source: 'manual',
  });

  const mine = await recitationRecordService.listStudentRecords('stu-dup');
  assert.equal(mine.length, 3);

  const overlap2 = analyzeRangeOverlap(r2.startPosition, r2.endPosition, mine, rec2.id);
  assert.equal(overlap2.hasOverlap, true);
  assert.equal(overlap2.overlappingAyahs, 3);

  const repeatCheck = analyzeRangeOverlap(
    rRepeat.startPosition,
    rRepeat.endPosition,
    mine,
    rec3.id,
  );
  assert.equal(repeatCheck.isExactDuplicate, true);
  assert.equal(repeatCheck.newUniqueAyahs, 0);

  const stats = computeOfficialCoverage(mine, '2026-12-28');
  assert.equal(stats.todaySessions, 3);
  assert.equal(stats.totalRecordedAyahs, 22); // 7 + 8 + 7
  assert.equal(stats.uniqueAyahsCovered, 12); // global ayahs 1..12 only
  assert.equal(stats.repeatedAyahs, 10);
});

test('3. Edit & delete records automatically recalculate coverage and keep audit history', async () => {
  memoryStore.clear();
  const r1 = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 2,
    startAyah: 1,
    endSurah: 2,
    endAyah: 10,
  });
  const rExpanded = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 2,
    startAyah: 1,
    endSurah: 2,
    endAyah: 20,
  });

  const rec = await recitationRecordService.submitRecord({
    studentId: 'stu-edit',
    studentName: 'Edit Student',
    username: 'editstu',
    date: '2026-12-28',
    startTime: '06:00',
    endTime: '06:15',
    range: r1,
    referenceMethod: 'surah_ayah',
    source: 'manual',
  });
  assert.equal(
    computeOfficialCoverage(await recitationRecordService.listStudentRecords('stu-edit'))
      .uniqueAyahsCovered,
    10,
  );

  await recitationRecordService.updateRecord({
    recordId: rec.id,
    actorId: 'stu-edit',
    actorName: 'Edit Student',
    actorRole: 'student',
    date: '2026-12-28',
    startTime: '06:00',
    endTime: '06:25',
    range: rExpanded,
    referenceMethod: 'surah_ayah',
  });
  assert.equal(
    computeOfficialCoverage(await recitationRecordService.listStudentRecords('stu-edit'))
      .uniqueAyahsCovered,
    20,
  );

  const auditBeforeDelete = await recitationRecordService.getAuditLogsForRecord(rec.id);
  assert.equal(auditBeforeDelete.length, 2);
  assert.match(auditBeforeDelete[0].previousSummary ?? '', /10 ayahs/);
  assert.match(auditBeforeDelete[0].newSummary ?? '', /20 ayahs/);

  await recitationRecordService.deleteRecord({
    recordId: rec.id,
    actorId: 'stu-edit',
    actorName: 'Edit Student',
    actorRole: 'student',
  });
  assert.equal(
    computeOfficialCoverage(await recitationRecordService.listStudentRecords('stu-edit'))
      .uniqueAyahsCovered,
    0,
  );

  const auditAfterDelete = await recitationRecordService.getAuditLogsForRecord(rec.id);
  assert.equal(auditAfterDelete.length, 3);
  assert.equal(auditAfterDelete[0].action, 'deleted');
});

test('4. Admin flagging KEEPS record counted; only explicit exclusion removes it', async () => {
  memoryStore.clear();
  const r = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 3,
    startAyah: 1,
    endSurah: 3,
    endAyah: 15,
  });

  const rec = await recitationRecordService.submitRecord({
    studentId: 'stu-flag',
    studentName: 'Flag Student',
    username: 'flagstu',
    date: '2026-12-28',
    startTime: '07:00',
    endTime: '07:20',
    range: r,
    referenceMethod: 'surah_ayah',
    source: 'manual',
  });

  // Flagging requires reason
  await assert.rejects(
    recitationRecordService.setRecordFlag({
      recordId: rec.id,
      flag: 'flagged',
      administratorId: 'usr-admin-1',
      administratorName: 'Admin',
      administratorRole: 'admin',
      reason: '',
    }),
    /reason/i,
  );

  // Flagged STILL counts in official progress!
  await recitationRecordService.setRecordFlag({
    recordId: rec.id,
    flag: 'flagged',
    administratorId: 'usr-admin-1',
    administratorName: 'Admin',
    administratorRole: 'admin',
    reason: 'Double-check session time.',
  });
  const afterFlag = computeOfficialCoverage(
    await recitationRecordService.listStudentRecords('stu-flag'),
  );
  assert.equal(afterFlag.flaggedSessions, 1);
  assert.equal(afterFlag.uniqueAyahsCovered, 15);

  // Explicit exclusion removes from official coverage
  await recitationRecordService.setRecordFlag({
    recordId: rec.id,
    flag: 'excluded',
    administratorId: 'usr-admin-1',
    administratorName: 'Admin',
    administratorRole: 'admin',
    reason: 'Confirmed accidental duplicate entry.',
  });
  const afterExclude = computeOfficialCoverage(
    await recitationRecordService.listStudentRecords('stu-flag'),
  );
  assert.equal(afterExclude.excludedSessions, 1);
  assert.equal(afterExclude.uniqueAyahsCovered, 0);

  // Restore to normal puts it back immediately
  await recitationRecordService.setRecordFlag({
    recordId: rec.id,
    flag: 'normal',
    administratorId: 'usr-admin-1',
    administratorName: 'Admin',
    administratorRole: 'admin',
    reason: 'Confirmed valid after check.',
  });
  const afterRestore = computeOfficialCoverage(
    await recitationRecordService.listStudentRecords('stu-flag'),
  );
  assert.equal(afterRestore.uniqueAyahsCovered, 15);

  const audit = await recitationRecordService.getAuditLogsForRecord(rec.id);
  assert.equal(audit.length, 4); // recorded, flagged, excluded, restored
});

test('5. Student data isolation & admin-only flag enforcement', async () => {
  memoryStore.clear();
  const r = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 1,
    startAyah: 1,
    endSurah: 1,
    endAyah: 7,
  });

  const rec = await recitationRecordService.submitRecord({
    studentId: 'student-a',
    studentName: 'Student A',
    username: 'stua',
    date: '2026-12-28',
    startTime: '06:00',
    endTime: '06:10',
    range: r,
    referenceMethod: 'surah_ayah',
    source: 'manual',
  });

  await assert.rejects(
    recitationRecordService.updateRecord({
      recordId: rec.id,
      actorId: 'student-b',
      actorName: 'Student B',
      actorRole: 'student',
      date: '2026-12-28',
      startTime: '06:00',
      endTime: '06:10',
      range: r,
      referenceMethod: 'surah_ayah',
    }),
    /own recitation records/i,
  );

  await assert.rejects(
    recitationRecordService.deleteRecord({
      recordId: rec.id,
      actorId: 'student-b',
      actorName: 'Student B',
      actorRole: 'student',
    }),
    /own recitation records/i,
  );

  await assert.rejects(
    recitationRecordService.setRecordFlag({
      recordId: rec.id,
      flag: 'excluded',
      administratorId: 'student-a',
      administratorName: 'Student A',
      administratorRole: 'student',
      reason: 'Trying to self-exclude',
    }),
    /Only administrators/i,
  );
});

test('6. Combined reference validation & Juz/Page/Surah-Ayah integrity remain intact', () => {
  const valid = resolveRecitationRange(engine, {
    method: 'combined',
    startPage: 2,
    endPage: 5,
    startSurah: 2,
    startAyah: 1,
    endSurah: 2,
    endAyah: 29,
    startJuz: 1,
    endJuz: 1,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.totalAyahs, 29);

  const badPage = resolveRecitationRange(engine, {
    method: 'combined',
    startPage: 3,
    endPage: 5,
    startSurah: 2,
    startAyah: 1,
    endSurah: 2,
    endAyah: 29,
    startJuz: 1,
    endJuz: 1,
  });
  assert.equal(badPage.valid, false);
  assert.match(badPage.error ?? '', /Starting Page 3/i);

  const badJuz = resolveRecitationRange(engine, {
    method: 'combined',
    startPage: 2,
    endPage: 5,
    startSurah: 2,
    startAyah: 1,
    endSurah: 2,
    endAyah: 29,
    startJuz: 2,
    endJuz: 2,
  });
  assert.equal(badJuz.valid, false);
  assert.match(badJuz.error ?? '', /Starting Juz 2/i);

  const crossSurah = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 2,
    startAyah: 280,
    endSurah: 3,
    endAyah: 15,
  });
  assert.equal(crossSurah.valid, true);
  assert.equal(crossSurah.isCrossSurah, true);
  assert.equal(crossSurah.totalAyahs, 22);
});

test('7. Admin summary aggregates cohort stats & most active students accurately', async () => {
  memoryStore.clear();
  const r = resolveRecitationRange(engine, { method: 'page', startPage: 604, endPage: 604 });
  await recitationRecordService.submitRecord({
    studentId: 'stu-1',
    studentName: 'Amina',
    username: 'amina',
    date: new Date().toISOString().slice(0, 10),
    startTime: '06:00',
    endTime: '06:10',
    range: r,
    referenceMethod: 'page',
    source: 'manual',
  });

  const all = await recitationRecordService.listAllRecords();
  const summary = recitationRecordService.computeAdminSummary(all, 5);
  assert.equal(summary.totalStudents, 5);
  assert.ok(summary.recordedToday >= 1);
  assert.ok(summary.mostActiveStudents.length >= 1);
  assert.ok(summary.totalUniqueAyahsAcrossCohort > 0);
});
