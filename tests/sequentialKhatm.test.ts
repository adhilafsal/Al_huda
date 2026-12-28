import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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

import type { QuranMetaDataset } from '../src/modules/quran/types';
import { QuranMetadataEngine } from '../src/modules/quran/utils';
import {
  calculateAdminProgressSummary,
  computeStudentSequentialProgress,
  validateSequentialSubmission,
} from '../src/modules/progress/utils';
import { recitationRecordService } from '../src/modules/recitation/services/recitationRecordService';
import { resolveRecitationRange } from '../src/modules/recitation/utils/recitationRangeEngine';
import type { RecitationRecord } from '../src/modules/recitation/types';

const metaDataset = JSON.parse(
  fs.readFileSync(path.resolve('public/data/quran/quran-meta.json'), 'utf8'),
) as QuranMetaDataset;
const engine = new QuranMetadataEngine(metaDataset);

function seqRecord(
  id: string,
  studentId: string,
  startSurah: number,
  startAyah: number,
  endSurah: number,
  endAyah: number,
  date = '2026-12-28',
  startTime = '06:00',
): RecitationRecord {
  const r = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah,
    startAyah,
    endSurah,
    endAyah,
  });
  assert.equal(r.valid, true);
  return {
    id,
    studentId,
    studentName: studentId,
    username: studentId,
    date,
    startTime,
    endTime: '06:30',
    startPosition: r.startPosition,
    endPosition: r.endPosition,
    startSurah: r.startSurah,
    startAyah: r.startAyah,
    endSurah: r.endSurah,
    endAyah: r.endAyah,
    startPage: r.startPage,
    endPage: r.endPage,
    startJuz: r.startJuz,
    endJuz: r.endJuz,
    totalAyahs: r.totalAyahs,
    referenceMethod: 'surah_ayah',
    source: 'manual',
    flag: 'normal',
    createdAt: `${date}T${startTime}:00Z`,
    updatedAt: `${date}T${startTime}:00Z`,
  };
}

test('1-5. First submission starts at 1:1; 5:1-5:16 advances to 5:17; cross-Surah/Juz/page supported', () => {
  const empty = computeStudentSequentialProgress('s1', [], engine);
  assert.equal(empty.nextExpectedPosition, 1);
  assert.equal(empty.nextExpectedSurah, 1);
  assert.equal(empty.nextExpectedAyah, 1);

  // Skip directly to 5:1 rejected
  const skipCheck = validateSequentialSubmission(empty, 670, 685, engine);
  assert.equal(skipCheck.valid, false);
  assert.match(skipCheck.error ?? '', /Surah 1:1/i);

  // Sequential records up to Surah 5:16 (crossing Surahs, Juzs, and Pages)
  const recs = [
    seqRecord('r1', 's1', 1, 1, 4, 176, '2026-12-25', '05:00'),
    seqRecord('r2', 's1', 5, 1, 5, 16, '2026-12-26', '06:00'),
  ];
  const after = computeStudentSequentialProgress('s1', recs, engine);
  assert.equal(after.nextExpectedSurah, 5);
  assert.equal(after.nextExpectedAyah, 17);
  assert.equal(after.completedKhatms, 0);
  assert.equal(after.currentKhatmNumber, 1);
});

test('6-8. Out-of-order, skipped ayah, and duplicate submission protection enforced by service', async () => {
  memoryStore.clear();
  const r1 = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 1,
    startAyah: 1,
    endSurah: 1,
    endAyah: 7,
  });
  await recitationRecordService.submitRecord({
    studentId: 'stu-guard',
    studentName: 'Guard',
    username: 'guard',
    date: '2026-12-28',
    startTime: '06:00',
    endTime: '06:10',
    range: r1,
    referenceMethod: 'surah_ayah',
    source: 'manual',
    enforceSequential: true,
  });

  // Duplicate exact submission rejected
  await assert.rejects(
    recitationRecordService.submitRecord({
      studentId: 'stu-guard',
      studentName: 'Guard',
      username: 'guard',
      date: '2026-12-28',
      startTime: '06:00',
      endTime: '06:10',
      range: r1,
      referenceMethod: 'surah_ayah',
      source: 'manual',
      enforceSequential: true,
    }),
    /Duplicate submission/i,
  );

  // Skipped ayah (2:5 instead of 2:1) rejected
  const skipped = resolveRecitationRange(engine, {
    method: 'surah_ayah',
    startSurah: 2,
    startAyah: 5,
    endSurah: 2,
    endAyah: 10,
  });
  await assert.rejects(
    recitationRecordService.submitRecord({
      studentId: 'stu-guard',
      studentName: 'Guard',
      username: 'guard',
      date: '2026-12-28',
      startTime: '07:00',
      endTime: '07:10',
      range: skipped,
      referenceMethod: 'surah_ayah',
      source: 'manual',
      enforceSequential: true,
    }),
    /Skipped ayahs/i,
  );

  // Already-completed start (1:1 again before finishing 114:6) rejected
  await assert.rejects(
    recitationRecordService.submitRecord({
      studentId: 'stu-guard',
      studentName: 'Guard',
      username: 'guard',
      date: '2026-12-28',
      startTime: '08:00',
      endTime: '08:10',
      range: r1,
      referenceMethod: 'surah_ayah',
      source: 'manual',
      enforceSequential: true,
    }),
    /already-completed/i,
  );
});

test('9-12. Completion at 114:6 restarts at 1:1; 2 and 10 consecutive Khatms supported', () => {
  // 2 consecutive Khatms + partial 3rd at 1:1..2:10
  const twoPlus = [
    seqRecord('k1', 's2', 1, 1, 114, 6, '2026-12-01', '05:00'),
    seqRecord('k2', 's2', 1, 1, 114, 6, '2026-12-10', '05:00'),
    seqRecord('k3', 's2', 1, 1, 2, 10, '2026-12-20', '05:00'),
  ];
  const p2 = computeStudentSequentialProgress('s2', twoPlus, engine);
  assert.equal(p2.completedKhatms, 2);
  assert.equal(p2.currentKhatmNumber, 3);
  assert.equal(p2.nextExpectedSurah, 2);
  assert.equal(p2.nextExpectedAyah, 11);

  // 10 consecutive Khatms!
  const ten = Array.from({ length: 10 }, (_, idx) =>
    seqRecord(`ten-${idx + 1}`, 's10', 1, 1, 114, 6, `2026-12-${String(idx + 1).padStart(2, '0')}`, '05:00'),
  );
  const p10 = computeStudentSequentialProgress('s10', ten, engine);
  assert.equal(p10.completedKhatms, 10);
  assert.equal(p10.currentKhatmNumber, 11);
  assert.equal(p10.nextExpectedSurah, 1);
  assert.equal(p10.nextExpectedAyah, 1);
  assert.equal(p10.currentKhatmAyahsCompleted, 0);
});

test('13-14. Independent cursors, historical recalculation, and Khatm-first admin ranking', () => {
  const recs = [
    // Student A: 10 Khatms
    ...Array.from({ length: 10 }, (_, i) =>
      seqRecord(`a-${i}`, 'stu-a', 1, 1, 114, 6, `2026-12-${String(i + 1).padStart(2, '0')}`, '05:00'),
    ),
    // Student B: 5 Khatms + partial
    ...Array.from({ length: 5 }, (_, i) =>
      seqRecord(`b-${i}`, 'stu-b', 1, 1, 114, 6, `2026-12-${String(i + 1).padStart(2, '0')}`, '06:00'),
    ),
    seqRecord('b-partial', 'stu-b', 1, 1, 2, 100, '2026-12-20', '06:00'),
    // Student C: 1 Khatm
    seqRecord('c-1', 'stu-c', 1, 1, 114, 6, '2026-12-05', '07:00'),
  ];

  const admin = calculateAdminProgressSummary(
    recs,
    [
      { id: 'stu-c', fullName: 'Student C', username: 'c' },
      { id: 'stu-b', fullName: 'Student B', username: 'b' },
      { id: 'stu-a', fullName: 'Student A', username: 'a' },
    ],
    { engine },
  );

  // Strict primary ranking: A (10) > B (5) > C (1)
  assert.deepEqual(
    admin.rows.map((r) => [r.studentId, r.completedCyclesCount]),
    [
      ['stu-a', 10],
      ['stu-b', 5],
      ['stu-c', 1],
    ],
  );

  // Delete one of A's Khatms -> safely recalculates to 9
  const recalcedA = computeStudentSequentialProgress(
    'stu-a',
    recs.filter((r) => r.id !== 'a-9'),
    engine,
  );
  assert.equal(recalcedA.completedKhatms, 9);
  assert.equal(recalcedA.nextExpectedSurah, 1);
});
