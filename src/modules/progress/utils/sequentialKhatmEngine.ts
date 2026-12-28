import { TOTAL_AYAHS } from '../../quran/constants';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type {
  KhatmCycle,
  SequentialValidationResult,
  StudentQuranProgress,
} from '../types/progress';

function compareDeterministically(a: RecitationRecord, b: RecitationRecord): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
  if (a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
  return a.id.localeCompare(b.id);
}

function makeCycle(studentId: string, khatmNumber: number): KhatmCycle {
  return {
    id: `KHATM-${studentId}-${khatmNumber}`,
    studentId,
    khatmNumber,
    startDate: null,
    completionDate: null,
    status: 'in_progress',
    ayahsCompleted: 0,
    ayahsRemaining: TOTAL_AYAHS,
    percentage: 0,
    recitationRecordIds: [],
  };
}

function positionToCoords(
  globalPos: number,
  engine?: QuranMetadataEngine,
): { surah: number; ayah: number; page: number; juz: number } {
  const safe = Math.max(1, Math.min(TOTAL_AYAHS, globalPos));
  const meta = engine?.getAyahByGlobal(safe);
  if (meta) {
    return {
      surah: meta.surahNumber,
      ayah: meta.ayahNumber,
      page: meta.page,
      juz: meta.juz,
    };
  }
  return { surah: safe === 1 ? 1 : 0, ayah: safe === 1 ? 1 : 0, page: safe === 1 ? 1 : 0, juz: safe === 1 ? 1 : 0 };
}

/**
 * Deterministic, idempotent STRICT SEQUENTIAL Quran Khatm engine.
 *
 * Rules:
 * - Every student has an independent reading cursor starting at Surah 1:1 (global 1).
 * - Only canonical sequential records advancing directly from `nextExpectedPosition`
 *   advance the official Khatm cursor.
 * - Reaching Surah 114:6 (global 6236):
 *     1. Marks the current Khatm cycle `completed` with its completion timestamp.
 *     2. Increments `completedKhatms`.
 *     3. Opens the next Khatm cycle (`khatmNumber + 1`).
 *     4. Resets `nextExpectedPosition` to Surah 1:1 (global 1).
 * - Zero maximum Khatm limit (supports 1, 2, 10, 100+ consecutive Khatms).
 * - Flagged records still count; excluded & deleted records are skipped and replay safely.
 * - Duplicate record IDs are ignored so re-running never double-advances the cursor.
 */
export function computeStudentSequentialProgress(
  studentId: string,
  allRecords: RecitationRecord[],
  engine?: QuranMetadataEngine,
): StudentQuranProgress {
  const byId = new Map<string, RecitationRecord>();
  let excludedSessions = 0;

  for (const r of allRecords) {
    if (r.studentId !== studentId) continue;
    if (byId.has(r.id)) continue;
    byId.set(r.id, r);
  }

  const eligible: RecitationRecord[] = [];
  let flaggedSessions = 0;
  for (const r of byId.values()) {
    if (r.flag === 'excluded') {
      excludedSessions += 1;
      continue;
    }
    if (r.startPosition < 1 || r.endPosition > TOTAL_AYAHS || r.startPosition > r.endPosition) {
      continue;
    }
    if (r.flag === 'flagged') flaggedSessions += 1;
    eligible.push(r);
  }

  eligible.sort(compareDeterministically);

  const completedCycles: KhatmCycle[] = [];
  let currentCycle = makeCycle(studentId, 1);
  let nextExpectedPosition = 1;
  let totalAyahsRecited = 0;
  let lastRecordedAt: string | null = null;
  let lastRecordedDate: string | null = null;
  let lastRangeLabel: string | null = null;
  let sequenceWarning: string | null = null;

  for (const rec of eligible) {
    const span = rec.endPosition - rec.startPosition + 1;
    totalAyahsRecited += span;
    lastRecordedAt = rec.createdAt;
    lastRecordedDate = rec.date;
    lastRangeLabel = `Surah ${rec.startSurah}:${rec.startAyah} – ${rec.endSurah}:${rec.endAyah}`;

    // Strict sequential check during replay (flags historical gap if an earlier record was deleted/excluded)
    if (rec.startPosition !== nextExpectedPosition) {
      if (rec.startPosition > nextExpectedPosition && !sequenceWarning) {
        sequenceWarning = `Sequence gap detected at record ${rec.id}: expected global ayah #${nextExpectedPosition}, found #${rec.startPosition}.`;
      }
      continue;
    }

    if (!currentCycle.startDate) {
      currentCycle.startDate = rec.date;
    }
    currentCycle.recitationRecordIds.push(rec.id);
    currentCycle.ayahsCompleted += span;
    currentCycle.ayahsRemaining = Math.max(0, TOTAL_AYAHS - currentCycle.ayahsCompleted);
    currentCycle.percentage =
      currentCycle.ayahsCompleted >= TOTAL_AYAHS
        ? 100
        : Number(((currentCycle.ayahsCompleted / TOTAL_AYAHS) * 100).toFixed(1));

    if (rec.endPosition === TOTAL_AYAHS) {
      // Completed full Quran in canonical order!
      currentCycle.status = 'completed';
      currentCycle.completionDate = rec.createdAt;
      currentCycle.ayahsCompleted = TOTAL_AYAHS;
      currentCycle.ayahsRemaining = 0;
      currentCycle.percentage = 100;
      completedCycles.push(currentCycle);

      // Immediately open next Khatm cycle and reset cursor to Surah 1:1
      currentCycle = makeCycle(studentId, completedCycles.length + 1);
      nextExpectedPosition = 1;
    } else {
      nextExpectedPosition = rec.endPosition + 1;
    }
  }

  const coords = positionToCoords(nextExpectedPosition, engine);

  return {
    studentId,
    completedKhatms: completedCycles.length,
    currentKhatmNumber: currentCycle.khatmNumber,
    nextExpectedPosition,
    nextExpectedSurah: coords.surah,
    nextExpectedAyah: coords.ayah,
    nextExpectedPage: coords.page,
    nextExpectedJuz: coords.juz,
    currentKhatmAyahsCompleted: currentCycle.ayahsCompleted,
    currentKhatmAyahsRemaining: currentCycle.ayahsRemaining,
    currentKhatmPercentage: currentCycle.percentage,
    totalSessions: eligible.length,
    totalAyahsRecited,
    excludedSessions,
    flaggedSessions,
    lastRecordedAt,
    lastRecordedDate,
    lastRangeLabel,
    completedCycles,
    activeCycle: currentCycle,
    allCycles: [...completedCycles, currentCycle],
    sequenceWarning,
  };
}

/**
 * Validates a candidate recitation submission against a student's strict sequential cursor.
 */
export function validateSequentialSubmission(
  progress: StudentQuranProgress,
  startPosition: number,
  endPosition: number,
  engine?: QuranMetadataEngine,
): SequentialValidationResult {
  const expected = progress.nextExpectedPosition;
  const expectedCoords = positionToCoords(expected, engine);
  const expectedLabel =
    expectedCoords.surah > 0
      ? `Surah ${expectedCoords.surah}:${expectedCoords.ayah}`
      : `global ayah #${expected}`;

  if (startPosition < expected) {
    return {
      valid: false,
      error: `This range overlaps already-completed reading. Your next expected starting position is ${expectedLabel} (Khatm #${progress.currentKhatmNumber}).`,
      expectedPosition: expected,
      expectedSurah: expectedCoords.surah,
      expectedAyah: expectedCoords.ayah,
      expectedPage: expectedCoords.page,
      expectedJuz: expectedCoords.juz,
      completesKhatm: false,
      totalAyahs: 0,
    };
  }

  if (startPosition > expected) {
    return {
      valid: false,
      error: `Skipped ayahs are not allowed. You must start at ${expectedLabel} (Khatm #${progress.currentKhatmNumber}) before recording later ayahs.`,
      expectedPosition: expected,
      expectedSurah: expectedCoords.surah,
      expectedAyah: expectedCoords.ayah,
      expectedPage: expectedCoords.page,
      expectedJuz: expectedCoords.juz,
      completesKhatm: false,
      totalAyahs: 0,
    };
  }

  if (endPosition < startPosition) {
    return {
      valid: false,
      error: 'Ending position must be at or after the starting position.',
      expectedPosition: expected,
      expectedSurah: expectedCoords.surah,
      expectedAyah: expectedCoords.ayah,
      expectedPage: expectedCoords.page,
      expectedJuz: expectedCoords.juz,
      completesKhatm: false,
      totalAyahs: 0,
    };
  }

  if (endPosition > TOTAL_AYAHS) {
    return {
      valid: false,
      error: 'Ending position cannot exceed Surah 114:6 (the end of the Quran).',
      expectedPosition: expected,
      expectedSurah: expectedCoords.surah,
      expectedAyah: expectedCoords.ayah,
      expectedPage: expectedCoords.page,
      expectedJuz: expectedCoords.juz,
      completesKhatm: false,
      totalAyahs: 0,
    };
  }

  return {
    valid: true,
    expectedPosition: expected,
    expectedSurah: expectedCoords.surah,
    expectedAyah: expectedCoords.ayah,
    expectedPage: expectedCoords.page,
    expectedJuz: expectedCoords.juz,
    completesKhatm: endPosition === TOTAL_AYAHS,
    totalAyahs: endPosition - startPosition + 1,
  };
}
