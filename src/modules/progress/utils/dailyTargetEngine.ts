import { TOTAL_AYAHS, TOTAL_JUZS } from '../../quran/constants';
import type { BoundaryMeta } from '../../quran/types';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import { computeStudentSequentialProgress } from './sequentialKhatmEngine';

export const DEFAULT_DAILY_JUZ_TARGET = 3;
export const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

export type DailyTargetStatus =
  | 'not_started'
  | 'in_progress'
  | 'target_achieved'
  | 'target_exceeded';

export const DAILY_TARGET_STATUS_LABELS: Record<DailyTargetStatus, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  target_achieved: 'Target Achieved',
  target_exceeded: 'Target Exceeded',
};

export interface CanonicalJuzRange {
  number: number;
  startGlobalAyah: number;
  endGlobalAyah: number;
  ayahCount: number;
}

/**
 * Verified canonical 30-Juz global ayah boundaries from public/data/quran/quran-meta.json.
 * Used strictly as fallback when a QuranMetadataEngine instance is not loaded (e.g. unit tests).
 * Notice each Juz has a different ayah count (range: 110 in Juz 6 up to 564 in Juz 30); total = 6,236.
 */
export const CANONICAL_JUZ_BOUNDARIES: readonly CanonicalJuzRange[] = [
  { number: 1, startGlobalAyah: 1, endGlobalAyah: 148, ayahCount: 148 },
  { number: 2, startGlobalAyah: 149, endGlobalAyah: 259, ayahCount: 111 },
  { number: 3, startGlobalAyah: 260, endGlobalAyah: 385, ayahCount: 126 },
  { number: 4, startGlobalAyah: 386, endGlobalAyah: 516, ayahCount: 131 },
  { number: 5, startGlobalAyah: 517, endGlobalAyah: 640, ayahCount: 124 },
  { number: 6, startGlobalAyah: 641, endGlobalAyah: 750, ayahCount: 110 },
  { number: 7, startGlobalAyah: 751, endGlobalAyah: 899, ayahCount: 149 },
  { number: 8, startGlobalAyah: 900, endGlobalAyah: 1041, ayahCount: 142 },
  { number: 9, startGlobalAyah: 1042, endGlobalAyah: 1200, ayahCount: 159 },
  { number: 10, startGlobalAyah: 1201, endGlobalAyah: 1327, ayahCount: 127 },
  { number: 11, startGlobalAyah: 1328, endGlobalAyah: 1478, ayahCount: 151 },
  { number: 12, startGlobalAyah: 1479, endGlobalAyah: 1648, ayahCount: 170 },
  { number: 13, startGlobalAyah: 1649, endGlobalAyah: 1802, ayahCount: 154 },
  { number: 14, startGlobalAyah: 1803, endGlobalAyah: 2029, ayahCount: 227 },
  { number: 15, startGlobalAyah: 2030, endGlobalAyah: 2214, ayahCount: 185 },
  { number: 16, startGlobalAyah: 2215, endGlobalAyah: 2483, ayahCount: 269 },
  { number: 17, startGlobalAyah: 2484, endGlobalAyah: 2673, ayahCount: 190 },
  { number: 18, startGlobalAyah: 2674, endGlobalAyah: 2875, ayahCount: 202 },
  { number: 19, startGlobalAyah: 2876, endGlobalAyah: 3214, ayahCount: 339 },
  { number: 20, startGlobalAyah: 3215, endGlobalAyah: 3385, ayahCount: 171 },
  { number: 21, startGlobalAyah: 3386, endGlobalAyah: 3563, ayahCount: 178 },
  { number: 22, startGlobalAyah: 3564, endGlobalAyah: 3732, ayahCount: 169 },
  { number: 23, startGlobalAyah: 3733, endGlobalAyah: 4089, ayahCount: 357 },
  { number: 24, startGlobalAyah: 4090, endGlobalAyah: 4264, ayahCount: 175 },
  { number: 25, startGlobalAyah: 4265, endGlobalAyah: 4510, ayahCount: 246 },
  { number: 26, startGlobalAyah: 4511, endGlobalAyah: 4705, ayahCount: 195 },
  { number: 27, startGlobalAyah: 4706, endGlobalAyah: 5104, ayahCount: 399 },
  { number: 28, startGlobalAyah: 5105, endGlobalAyah: 5241, ayahCount: 137 },
  { number: 29, startGlobalAyah: 5242, endGlobalAyah: 5672, ayahCount: 431 },
  { number: 30, startGlobalAyah: 5673, endGlobalAyah: 6236, ayahCount: 564 },
];

export interface ReadingPositionRef {
  globalAyah: number;
  surah: number;
  ayah: number;
  page: number;
  juz: number;
  khatmNumber: number;
}

export interface CompletedJuzEntry {
  khatmNumber: number;
  juzNumber: number;
}

export interface PartialJuzDetail {
  juzNumber: number;
  ayahsCompleted: number;
  totalAyahs: number;
  percentage: number;
}

/**
 * Derived daily reading progress record for a single student on a single YYYY-MM-DD date.
 * Never a separate source of truth — always computed deterministically from RecitationRecord[].
 */
export interface DailyReadingProgress {
  studentId: string;
  date: string; // YYYY-MM-DD in institution timezone
  /** Exact count of canonical Juz whose final ayah was completed on this date. */
  completedJuzs: number;
  completedJuzList: CompletedJuzEntry[];
  /** Exact canonical Juz units recited on this date (sum of ayahsReadInJuz / juz.ayahCount). */
  juzReadToday: number;
  /** Fractional partial portion beyond whole Juz units (0..0.99). */
  partialJuzProgress: number;
  totalAyahsRecited: number;
  firstPosition: ReadingPositionRef | null;
  lastPosition: ReadingPositionRef | null;
  dailyTarget: number;
  remainingJuz: number;
  /** Unclamped percentage (e.g., 133.33 when 4 / 3 Juz read). */
  achievementPercent: number;
  /** Clamped 0..100 percentage for progress bar display. */
  progressBarPercent: number;
  status: DailyTargetStatus;
  sessionCount: number;
  submissionTimestamps: string[];
  recordIds: string[];
}

export interface StudentDailyTargetSummary {
  studentId: string;
  todayDate: string;
  timeZone: string;
  dailyTarget: number;
  daysPerKhatm: number;
  today: DailyReadingProgress;
  /** Historical daily records sorted newest-first. Never cleared when a new day starts. */
  history: DailyReadingProgress[];
  completedKhatms: number;
  currentKhatmNumber: number;
  currentKhatmCompletedJuzs: number;
  currentKhatmPartialJuz: PartialJuzDetail | null;
  /** Total canonical Juz completed across all Khatm cycles (completedKhatms * 30 + currentKhatmCompletedJuzs). */
  totalJuzCompleted: number;
  daysWithReading: number;
  daysTargetAchieved: number;
  targetStreakDays: number;
  /** Percentage of reading days where daily target was achieved/exceeded (0..100). */
  campaignAchievementPercent: number;
  /** Average daily achievement percent across active reading days. */
  averageDailyAchievementPercent: number;
}

export interface AdminDailyStudentRow {
  studentId: string;
  studentName: string;
  username: string;
  groupName: string;
  daily: DailyReadingProgress;
  completedKhatms: number;
  totalJuzCompleted: number;
  targetStreakDays: number;
}

export interface AdminDailyGroupRow {
  groupName: string;
  studentCount: number;
  achievedCount: number;
  exceededCount: number;
  belowTargetCount: number;
  notStartedCount: number;
  totalJuzCompleted: number;
  totalJuzRead: number;
  totalAyahs: number;
  achievementPercent: number;
}

export interface AdminDailyCampaignSummary {
  date: string;
  timeZone: string;
  dailyTarget: number;
  daysPerKhatm: number;
  totalEnrolledStudents: number;
  studentsAchievedTarget: number; // target_achieved + target_exceeded
  studentsExceededTarget: number;
  studentsBelowTarget: number; // in_progress
  studentsNotStarted: number; // not_started
  totalJuzCompletedToday: number;
  totalJuzReadToday: number;
  totalAyahsToday: number;
  overallAchievementPercent: number;
  studentRows: AdminDailyStudentRow[];
  groupRows: AdminDailyGroupRow[];
}

export interface DailyTargetCalculationOptions {
  dailyTarget?: number;
  timeZone?: string;
  todayIso?: string;
  engine?: QuranMetadataEngine;
  /** When true, derives YYYY-MM-DD from record.createdAt in `timeZone` (for midnight-crossing checks). */
  deriveDateFromTimestamp?: boolean;
}

export interface CampaignPeriodRow {
  periodKey: string;
  periodLabel: string;
  activeStudentDays: number;
  targetAchievedDays: number;
  totalJuzCompleted: number;
  totalJuzRead: number;
  totalAyahs: number;
  achievementPercent: number;
}

const EPSILON = 1e-6;

function normalizeTarget(value?: number): number {
  if (!value || !Number.isFinite(value) || value < 1) return DEFAULT_DAILY_JUZ_TARGET;
  return Math.min(TOTAL_JUZS, Math.round(value));
}

function getJuzRanges(engine?: QuranMetadataEngine): readonly CanonicalJuzRange[] {
  if (engine) {
    const all: BoundaryMeta[] = engine.getAllJuzs();
    if (all.length === TOTAL_JUZS) {
      return all.map((j) => ({
        number: j.number,
        startGlobalAyah: j.startGlobalAyah,
        endGlobalAyah: j.endGlobalAyah,
        ayahCount: j.ayahCount,
      }));
    }
  }
  return CANONICAL_JUZ_BOUNDARIES;
}

/**
 * Formats an ISO timestamp (or Date) into YYYY-MM-DD in the specified IANA timezone.
 * Safely falls back to UTC if an unsupported timezone string is provided.
 */
export function getDateInTimeZone(
  input: Date | string,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const dateObj = typeof input === 'string' ? new Date(input) : input;
  if (!Number.isFinite(dateObj.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateObj);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateObj);
  }
}

export function getTodayDateInTimeZone(timeZone: string = DEFAULT_TIME_ZONE): string {
  return getDateInTimeZone(new Date(), timeZone);
}

function resolveRecordDate(
  record: RecitationRecord,
  timeZone: string,
  deriveDateFromTimestamp: boolean,
): string {
  if (deriveDateFromTimestamp && record.createdAt) {
    return getDateInTimeZone(record.createdAt, timeZone);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(record.date)) {
    return record.date;
  }
  return getDateInTimeZone(record.createdAt || new Date(), timeZone);
}

function compareDeterministically(a: RecitationRecord, b: RecitationRecord): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
  if (a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
  return a.id.localeCompare(b.id);
}

function makeEmptyDaily(studentId: string, date: string, dailyTarget: number): DailyReadingProgress {
  return {
    studentId,
    date,
    completedJuzs: 0,
    completedJuzList: [],
    juzReadToday: 0,
    partialJuzProgress: 0,
    totalAyahsRecited: 0,
    firstPosition: null,
    lastPosition: null,
    dailyTarget,
    remainingJuz: dailyTarget,
    achievementPercent: 0,
    progressBarPercent: 0,
    status: 'not_started',
    sessionCount: 0,
    submissionTimestamps: [],
    recordIds: [],
  };
}

function computeStatus(totalAyahs: number, rawJuzRead: number, dailyTarget: number): DailyTargetStatus {
  if (totalAyahs <= 0) return 'not_started';
  if (rawJuzRead > dailyTarget + EPSILON) return 'target_exceeded';
  if (rawJuzRead >= dailyTarget - EPSILON) return 'target_achieved';
  return 'in_progress';
}

function finalizeDailyBucket(
  studentId: string,
  date: string,
  dailyTarget: number,
  rawJuzRead: number,
  completedJuzList: CompletedJuzEntry[],
  totalAyahsRecited: number,
  firstPosition: ReadingPositionRef | null,
  lastPosition: ReadingPositionRef | null,
  submissionTimestamps: string[],
  recordIds: string[],
): DailyReadingProgress {
  const juzReadToday = Math.round(rawJuzRead * 100) / 100;
  const wholeEquivalent = Math.floor(rawJuzRead + EPSILON);
  const partialRaw = Math.max(0, rawJuzRead - wholeEquivalent);
  const partialJuzProgress = Math.round(partialRaw * 100) / 100;
  const remainingJuz = Math.max(0, Math.round((dailyTarget - rawJuzRead) * 100) / 100);
  const achievementPercent = Number(((rawJuzRead / dailyTarget) * 100).toFixed(2));
  const progressBarPercent = Math.min(100, achievementPercent);
  const status = computeStatus(totalAyahsRecited, rawJuzRead, dailyTarget);

  return {
    studentId,
    date,
    completedJuzs: completedJuzList.length,
    completedJuzList,
    juzReadToday,
    partialJuzProgress,
    totalAyahsRecited,
    firstPosition,
    lastPosition,
    dailyTarget,
    remainingJuz,
    achievementPercent,
    progressBarPercent,
    status,
    sessionCount: recordIds.length,
    submissionTimestamps,
    recordIds,
  };
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function computeTargetStreak(achievedDates: Set<string>, todayIso: string): number {
  let cursor = todayIso;
  if (!achievedDates.has(cursor)) {
    const yesterday = addDaysIso(todayIso, -1);
    if (!achievedDates.has(yesterday)) return 0;
    cursor = yesterday;
  }
  let streak = 0;
  while (achievedDates.has(cursor)) {
    streak += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return streak;
}

/**
 * Computes exact canonical Juz progress for an inclusive global ayah range [startPos, endPos].
 * Each Juz contributes `overlapAyahs / juz.ayahCount` (NEVER equal-division by 6236/30).
 */
export function calculateRangeJuzBreakdown(
  startPosition: number,
  endPosition: number,
  engine?: QuranMetadataEngine,
): {
  juzFractionTotal: number;
  completedJuzNumbers: number[];
  perJuz: Array<{ juzNumber: number; ayahsRead: number; juzTotalAyahs: number; completed: boolean }>;
} {
  const juzRanges = getJuzRanges(engine);
  const safeStart = Math.max(1, startPosition);
  const safeEnd = Math.min(TOTAL_AYAHS, endPosition);
  if (safeStart > safeEnd) {
    return { juzFractionTotal: 0, completedJuzNumbers: [], perJuz: [] };
  }

  let juzFractionTotal = 0;
  const completedJuzNumbers: number[] = [];
  const perJuz: Array<{
    juzNumber: number;
    ayahsRead: number;
    juzTotalAyahs: number;
    completed: boolean;
  }> = [];

  for (const juz of juzRanges) {
    const overlapStart = Math.max(safeStart, juz.startGlobalAyah);
    const overlapEnd = Math.min(safeEnd, juz.endGlobalAyah);
    if (overlapStart > overlapEnd) continue;

    const ayahsRead = overlapEnd - overlapStart + 1;
    const completed = overlapEnd === juz.endGlobalAyah;
    juzFractionTotal += ayahsRead / juz.ayahCount;
    if (completed) completedJuzNumbers.push(juz.number);
    perJuz.push({
      juzNumber: juz.number,
      ayahsRead,
      juzTotalAyahs: juz.ayahCount,
      completed,
    });
  }

  return { juzFractionTotal, completedJuzNumbers, perJuz };
}

/**
 * Derives complete student daily target progress strictly from verified RecitationRecord[].
 * Shares the exact same deduplication, exclusion, ordering, and sequential cursor rules
 * as `sequentialKhatmEngine.ts` so there is only ONE source of truth.
 */
export function computeStudentDailyTargetSummary(
  studentId: string,
  allRecords: RecitationRecord[],
  options: DailyTargetCalculationOptions = {},
): StudentDailyTargetSummary {
  const dailyTarget = normalizeTarget(options.dailyTarget);
  const timeZone = options.timeZone ?? DEFAULT_TIME_ZONE;
  const todayDate = options.todayIso ?? getTodayDateInTimeZone(timeZone);
  const deriveFromTs = options.deriveDateFromTimestamp ?? false;
  const juzRanges = getJuzRanges(options.engine);

  // Deduplicate by record ID and keep only non-excluded valid ranges
  const byId = new Map<string, RecitationRecord>();
  for (const r of allRecords) {
    if (r.studentId !== studentId) continue;
    if (byId.has(r.id)) continue;
    if (r.flag === 'excluded') continue;
    if (r.startPosition < 1 || r.endPosition > TOTAL_AYAHS || r.startPosition > r.endPosition) {
      continue;
    }
    byId.set(r.id, r);
  }

  const eligible = Array.from(byId.values()).sort(compareDeterministically);

  interface Bucket {
    rawJuzRead: number;
    completedJuzList: CompletedJuzEntry[];
    totalAyahsRecited: number;
    firstPosition: ReadingPositionRef | null;
    lastPosition: ReadingPositionRef | null;
    submissionTimestamps: string[];
    recordIds: string[];
  }

  const buckets = new Map<string, Bucket>();
  let nextExpectedPosition = 1;
  let khatmNumber = 1;

  for (const rec of eligible) {
    // Strictly follow sequential Khatm cursor so skipped/duplicate ranges never inflate Juz totals
    if (rec.startPosition !== nextExpectedPosition) {
      continue;
    }

    const readingDate = resolveRecordDate(rec, timeZone, deriveFromTs);
    const bucket = buckets.get(readingDate) ?? {
      rawJuzRead: 0,
      completedJuzList: [],
      totalAyahsRecited: 0,
      firstPosition: null,
      lastPosition: null,
      submissionTimestamps: [],
      recordIds: [],
    };

    const breakdown = calculateRangeJuzBreakdown(rec.startPosition, rec.endPosition, options.engine);
    const span = rec.endPosition - rec.startPosition + 1;

    bucket.rawJuzRead += breakdown.juzFractionTotal;
    for (const jn of breakdown.completedJuzNumbers) {
      bucket.completedJuzList.push({ khatmNumber, juzNumber: jn });
    }
    bucket.totalAyahsRecited += span;
    bucket.submissionTimestamps.push(rec.createdAt);
    bucket.recordIds.push(rec.id);

    const startRef: ReadingPositionRef = {
      globalAyah: rec.startPosition,
      surah: rec.startSurah,
      ayah: rec.startAyah,
      page: rec.startPage,
      juz: rec.startJuz,
      khatmNumber,
    };
    const endRef: ReadingPositionRef = {
      globalAyah: rec.endPosition,
      surah: rec.endSurah,
      ayah: rec.endAyah,
      page: rec.endPage,
      juz: rec.endJuz,
      khatmNumber,
    };

    if (!bucket.firstPosition) {
      bucket.firstPosition = startRef;
    }
    bucket.lastPosition = endRef;
    buckets.set(readingDate, bucket);

    if (rec.endPosition === TOTAL_AYAHS) {
      khatmNumber += 1;
      nextExpectedPosition = 1;
    } else {
      nextExpectedPosition = rec.endPosition + 1;
    }
  }

  const history: DailyReadingProgress[] = Array.from(buckets.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, b]) =>
      finalizeDailyBucket(
        studentId,
        date,
        dailyTarget,
        b.rawJuzRead,
        b.completedJuzList,
        b.totalAyahsRecited,
        b.firstPosition,
        b.lastPosition,
        b.submissionTimestamps,
        b.recordIds,
      ),
    );

  const today =
    history.find((h) => h.date === todayDate) ?? makeEmptyDaily(studentId, todayDate, dailyTarget);

  // Derive active Khatm Juz completion strictly from sequential cursor
  const seq = computeStudentSequentialProgress(studentId, allRecords, options.engine);
  const completedAyahsInCurrentKhatm = seq.currentKhatmAyahsCompleted;
  let currentKhatmCompletedJuzs = 0;
  let currentKhatmPartialJuz: PartialJuzDetail | null = null;

  for (const juz of juzRanges) {
    if (completedAyahsInCurrentKhatm >= juz.endGlobalAyah) {
      currentKhatmCompletedJuzs += 1;
    } else if (completedAyahsInCurrentKhatm >= juz.startGlobalAyah) {
      const done = completedAyahsInCurrentKhatm - juz.startGlobalAyah + 1;
      currentKhatmPartialJuz = {
        juzNumber: juz.number,
        ayahsCompleted: done,
        totalAyahs: juz.ayahCount,
        percentage: Number(((done / juz.ayahCount) * 100).toFixed(1)),
      };
      break;
    } else {
      break;
    }
  }

  const totalJuzCompleted = seq.completedKhatms * TOTAL_JUZS + currentKhatmCompletedJuzs;
  const achievedDates = new Set(
    history
      .filter((h) => h.status === 'target_achieved' || h.status === 'target_exceeded')
      .map((h) => h.date),
  );
  const daysWithReading = history.length;
  const daysTargetAchieved = achievedDates.size;
  const targetStreakDays = computeTargetStreak(achievedDates, todayDate);
  const campaignAchievementPercent =
    daysWithReading > 0 ? Number(((daysTargetAchieved / daysWithReading) * 100).toFixed(1)) : 0;
  const averageDailyAchievementPercent =
    daysWithReading > 0
      ? Number(
          (
            history.reduce((sum, h) => sum + Math.min(100, h.achievementPercent), 0) /
            daysWithReading
          ).toFixed(1),
        )
      : 0;

  return {
    studentId,
    todayDate,
    timeZone,
    dailyTarget,
    daysPerKhatm: Math.ceil(TOTAL_JUZS / dailyTarget),
    today,
    history,
    completedKhatms: seq.completedKhatms,
    currentKhatmNumber: seq.currentKhatmNumber,
    currentKhatmCompletedJuzs,
    currentKhatmPartialJuz,
    totalJuzCompleted,
    daysWithReading,
    daysTargetAchieved,
    targetStreakDays,
    campaignAchievementPercent,
    averageDailyAchievementPercent,
  };
}

/**
 * Computes institutional Daily Campaign Performance summary for Administrators.
 * Strictly derived from student accounts and RecitationRecord[].
 */
export function computeAdminDailyCampaignSummary(
  students: Array<{ id: string; fullName: string; username: string; groupName?: string }>,
  allRecords: RecitationRecord[],
  options: DailyTargetCalculationOptions & { targetDate?: string } = {},
): AdminDailyCampaignSummary {
  const dailyTarget = normalizeTarget(options.dailyTarget);
  const timeZone = options.timeZone ?? DEFAULT_TIME_ZONE;
  const date = options.targetDate ?? options.todayIso ?? getTodayDateInTimeZone(timeZone);

  const studentRows: AdminDailyStudentRow[] = [];
  const groupMap = new Map<string, AdminDailyGroupRow>();

  let studentsAchievedTarget = 0;
  let studentsExceededTarget = 0;
  let studentsBelowTarget = 0;
  let studentsNotStarted = 0;
  let totalJuzCompletedToday = 0;
  let totalJuzReadRaw = 0;
  let totalAyahsToday = 0;

  for (const stu of students) {
    const summary = computeStudentDailyTargetSummary(stu.id, allRecords, {
      ...options,
      dailyTarget,
      timeZone,
      todayIso: date,
    });
    const daily = summary.today;
    const groupName = stu.groupName?.trim() || 'Unassigned';

    studentRows.push({
      studentId: stu.id,
      studentName: stu.fullName,
      username: stu.username,
      groupName,
      daily,
      completedKhatms: summary.completedKhatms,
      totalJuzCompleted: summary.totalJuzCompleted,
      targetStreakDays: summary.targetStreakDays,
    });

    const grp = groupMap.get(groupName) ?? {
      groupName,
      studentCount: 0,
      achievedCount: 0,
      exceededCount: 0,
      belowTargetCount: 0,
      notStartedCount: 0,
      totalJuzCompleted: 0,
      totalJuzRead: 0,
      totalAyahs: 0,
      achievementPercent: 0,
    };

    grp.studentCount += 1;
    grp.totalJuzCompleted += daily.completedJuzs;
    grp.totalJuzRead += daily.juzReadToday;
    grp.totalAyahs += daily.totalAyahsRecited;

    totalJuzCompletedToday += daily.completedJuzs;
    totalJuzReadRaw += daily.juzReadToday;
    totalAyahsToday += daily.totalAyahsRecited;

    if (daily.status === 'target_exceeded') {
      studentsAchievedTarget += 1;
      studentsExceededTarget += 1;
      grp.achievedCount += 1;
      grp.exceededCount += 1;
    } else if (daily.status === 'target_achieved') {
      studentsAchievedTarget += 1;
      grp.achievedCount += 1;
    } else if (daily.status === 'in_progress') {
      studentsBelowTarget += 1;
      grp.belowTargetCount += 1;
    } else {
      studentsNotStarted += 1;
      grp.notStartedCount += 1;
    }

    groupMap.set(groupName, grp);
  }

  studentRows.sort((a, b) => {
    if (b.daily.juzReadToday !== a.daily.juzReadToday) {
      return b.daily.juzReadToday - a.daily.juzReadToday;
    }
    return b.daily.totalAyahsRecited - a.daily.totalAyahsRecited;
  });

  const groupRows = Array.from(groupMap.values())
    .map((g) => ({
      ...g,
      totalJuzRead: Math.round(g.totalJuzRead * 100) / 100,
      achievementPercent:
        g.studentCount > 0 ? Number(((g.achievedCount / g.studentCount) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => {
      const numA = /^class\s+(\d+)$/i.exec(a.groupName.trim());
      const numB = /^class\s+(\d+)$/i.exec(b.groupName.trim());
      if (numA && numB) return Number(numA[1]) - Number(numB[1]);
      if (numA) return -1;
      if (numB) return 1;
      return b.totalJuzRead - a.totalJuzRead || a.groupName.localeCompare(b.groupName, undefined, { numeric: true });
    });

  const totalEnrolledStudents = students.length;
  const overallAchievementPercent =
    totalEnrolledStudents > 0
      ? Number(((studentsAchievedTarget / totalEnrolledStudents) * 100).toFixed(1))
      : 0;

  return {
    date,
    timeZone,
    dailyTarget,
    daysPerKhatm: Math.ceil(TOTAL_JUZS / dailyTarget),
    totalEnrolledStudents,
    studentsAchievedTarget,
    studentsExceededTarget,
    studentsBelowTarget,
    studentsNotStarted,
    totalJuzCompletedToday,
    totalJuzReadToday: Math.round(totalJuzReadRaw * 100) / 100,
    totalAyahsToday,
    overallAchievementPercent,
    studentRows,
    groupRows,
  };
}

function getIsoWeekKey(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400_000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getMonthKeyAndLabel(isoDate: string): { key: string; label: string } {
  const [y, m] = isoDate.split('-').map(Number);
  const key = `${y}-${String(m || 1).padStart(2, '0')}`;
  const dt = new Date(Date.UTC(y, (m || 1) - 1, 1));
  const label = dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return { key, label };
}

/**
 * Builds daily, weekly, or monthly campaign performance rows for reporting and exports.
 */
export function buildCampaignPeriodReport(
  students: Array<{ id: string }>,
  allRecords: RecitationRecord[],
  granularity: 'daily' | 'weekly' | 'monthly',
  options: DailyTargetCalculationOptions = {},
): CampaignPeriodRow[] {
  const buckets = new Map<string, CampaignPeriodRow>();

  for (const stu of students) {
    const summary = computeStudentDailyTargetSummary(stu.id, allRecords, options);
    for (const day of summary.history) {
      let key = day.date;
      let label = day.date;
      if (granularity === 'weekly') {
        key = getIsoWeekKey(day.date);
        label = key.replace('-', ' · ');
      } else if (granularity === 'monthly') {
        const m = getMonthKeyAndLabel(day.date);
        key = m.key;
        label = m.label;
      }

      const row = buckets.get(key) ?? {
        periodKey: key,
        periodLabel: label,
        activeStudentDays: 0,
        targetAchievedDays: 0,
        totalJuzCompleted: 0,
        totalJuzRead: 0,
        totalAyahs: 0,
        achievementPercent: 0,
      };
      row.activeStudentDays += 1;
      if (day.status === 'target_achieved' || day.status === 'target_exceeded') {
        row.targetAchievedDays += 1;
      }
      row.totalJuzCompleted += day.completedJuzs;
      row.totalJuzRead += day.juzReadToday;
      row.totalAyahs += day.totalAyahsRecited;
      buckets.set(key, row);
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.periodKey.localeCompare(a.periodKey))
    .map((r) => ({
      ...r,
      totalJuzRead: Math.round(r.totalJuzRead * 100) / 100,
      achievementPercent:
        r.activeStudentDays > 0
          ? Number(((r.targetAchievedDays / r.activeStudentDays) * 100).toFixed(1))
          : 0,
    }));
}
