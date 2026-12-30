import { getSurahByNumber } from '../../../data/surahs';
import { TOTAL_AYAHS } from '../../quran/constants';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type {
  AdminProgressSummary,
  AdminStudentProgressRow,
  CompletionCycle,
  DailySeriesPoint,
  PeriodSeriesPoint,
  StudentProgressSnapshot,
  SurahFrequencyPoint,
} from '../types/progress';
import { computeStudentSequentialProgress } from './sequentialKhatmEngine';

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function getIsoWeekKey(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400_000 + 1) / 7);
  return `${dt.getUTCFullYear()} · W${weekNo}`;
}

function getMonthKey(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, 1));
  return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function computeStreakDays(sortedUniqueDates: string[], todayIso: string): number {
  if (sortedUniqueDates.length === 0) return 0;
  const dateSet = new Set(sortedUniqueDates);

  let cursor = new Date(`${todayIso}T00:00:00Z`);
  if (!dateSet.has(todayIso)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!dateSet.has(cursor.toISOString().slice(0, 10))) {
      return 0;
    }
  }

  let streak = 0;
  while (dateSet.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

function mapKhatmToDisplayCycle(cycle: ReturnType<typeof computeStudentSequentialProgress>['allCycles'][number]): CompletionCycle {
  return {
    completionNumber: cycle.khatmNumber,
    studentId: cycle.studentId,
    status: cycle.status,
    startedDate: cycle.startDate,
    completedAt: cycle.completionDate,
    lastContributingRecordId: cycle.recitationRecordIds[cycle.recitationRecordIds.length - 1] ?? null,
    lastActivityDate: cycle.startDate,
    totalAyahsCovered: cycle.ayahsCompleted,
    remainingAyahs: cycle.ayahsRemaining,
    percentage: cycle.percentage,
    sourceRecordIds: cycle.recitationRecordIds,
  };
}

/**
 * Computes a complete deterministic sequential Khatm progress snapshot for ONE student.
 */
export function calculateStudentProgress(
  studentId: string,
  allRecords: RecitationRecord[],
  options?: { todayIso?: string; dateFrom?: string; dateTo?: string; engine?: QuranMetadataEngine },
): StudentProgressSnapshot {
  const todayIso = options?.todayIso ?? new Date().toISOString().slice(0, 10);
  const sequential = computeStudentSequentialProgress(studentId, allRecords, options?.engine);

  const eligible = allRecords
    .filter((r) => r.studentId === studentId && r.flag !== 'excluded')
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id));

  const analyticsRecords = eligible.filter((r) => {
    if (options?.dateFrom && r.date < options.dateFrom) return false;
    if (options?.dateTo && r.date > options.dateTo) return false;
    return true;
  });

  let todaySessions = 0;
  let todayAyahs = 0;
  for (const r of eligible) {
    if (r.date === todayIso) {
      todaySessions += 1;
      todayAyahs += r.totalAyahs;
    }
  }

  const dailyBucket = new Map<string, { ayahs: number; sessions: number }>();
  for (const r of analyticsRecords) {
    const existing = dailyBucket.get(r.date) ?? { ayahs: 0, sessions: 0 };
    existing.ayahs += r.totalAyahs;
    existing.sessions += 1;
    dailyBucket.set(r.date, existing);
  }

  const sortedDates = Array.from(dailyBucket.keys()).sort();
  let runningTotal = 0;
  const dailySeries: DailySeriesPoint[] = sortedDates.map((date) => {
    const b = dailyBucket.get(date)!;
    runningTotal += b.ayahs;
    return {
      date,
      label: formatShortDate(date),
      ayahs: b.ayahs,
      sessions: b.sessions,
      cumulativeUniqueAyahs: runningTotal,
      completionPercent: Number(((Math.min(TOTAL_AYAHS, runningTotal % TOTAL_AYAHS) / TOTAL_AYAHS) * 100).toFixed(1)),
    };
  });

  const weeklyMap = new Map<string, PeriodSeriesPoint>();
  for (const r of analyticsRecords) {
    const key = getIsoWeekKey(r.date);
    const pt = weeklyMap.get(key) ?? { label: key, ayahs: 0, sessions: 0 };
    pt.ayahs += r.totalAyahs;
    pt.sessions += 1;
    weeklyMap.set(key, pt);
  }

  const monthlyMap = new Map<string, PeriodSeriesPoint>();
  for (const r of analyticsRecords) {
    const key = getMonthKey(r.date);
    const pt = monthlyMap.get(key) ?? { label: key, ayahs: 0, sessions: 0 };
    pt.ayahs += r.totalAyahs;
    pt.sessions += 1;
    monthlyMap.set(key, pt);
  }

  const surahFreqMap = new Map<number, SurahFrequencyPoint>();
  for (const r of analyticsRecords) {
    const seen = new Set<number>();
    for (let s = r.startSurah; s <= r.endSurah; s += 1) {
      const meta = getSurahByNumber(s);
      if (!meta) continue;
      const startAyah = s === r.startSurah ? r.startAyah : 1;
      const endAyah = s === r.endSurah ? r.endAyah : meta.ayahCount;
      const count = Math.max(0, endAyah - startAyah + 1);
      const entry = surahFreqMap.get(s) ?? {
        surahNumber: s,
        surahName: meta.name,
        ayahsRecited: 0,
        sessions: 0,
      };
      entry.ayahsRecited += count;
      if (!seen.has(s)) {
        entry.sessions += 1;
        seen.add(s);
      }
      surahFreqMap.set(s, entry);
    }
  }

  const topSurahs = Array.from(surahFreqMap.values())
    .sort((a, b) => b.ayahsRecited - a.ayahsRecited)
    .slice(0, 6);

  const allDates = Array.from(new Set(eligible.map((r) => r.date))).sort();
  const displayCompleted = sequential.completedCycles.map(mapKhatmToDisplayCycle);
  const displayActive = mapKhatmToDisplayCycle(sequential.activeCycle);

  return {
    studentId,
    calculatedAt: new Date().toISOString(),
    totalSessions: sequential.totalSessions,
    excludedSessions: sequential.excludedSessions,
    flaggedSessions: sequential.flaggedSessions,
    totalAyahsRecited: sequential.totalAyahsRecited,
    repeatedAyahsInActiveCycle: 0,
    completedCyclesCount: sequential.completedKhatms,
    currentCycleNumber: sequential.currentKhatmNumber,
    activeCycleUniqueAyahs: sequential.currentKhatmAyahsCompleted,
    activeCyclePercent: sequential.currentKhatmPercentage,
    remainingAyahs: sequential.currentKhatmAyahsRemaining,
    todaySessions,
    todayAyahs,
    consistencyStreakDays: computeStreakDays(allDates, todayIso),
    lastActivityDate: sequential.lastRecordedDate,
    completedCycles: displayCompleted,
    activeCycle: displayActive,
    allCycles: [...displayCompleted, displayActive],
    dailySeries,
    weeklySeries: Array.from(weeklyMap.values()),
    monthlySeries: Array.from(monthlyMap.values()),
    topSurahs,
    sequential,
  };
}

/**
 * Aggregates private Admin cohort stats, ranking primarily by `completedKhatms`
 * (with partial current Khatm progress strictly as secondary tie-breaker).
 */
export function calculateAdminProgressSummary(
  allRecords: RecitationRecord[],
  registeredStudents: Array<{ id: string; fullName: string; username: string; groupName?: string }>,
  options?: { dateFrom?: string; dateTo?: string; engine?: QuranMetadataEngine },
): AdminProgressSummary {
  const studentMap = new Map<string, { fullName: string; username: string; groupName: string }>();
  for (const stu of registeredStudents) {
    studentMap.set(stu.id, {
      fullName: stu.fullName,
      username: stu.username,
      groupName: stu.groupName?.trim() || 'Unassigned',
    });
  }
  for (const rec of allRecords) {
    if (!studentMap.has(rec.studentId)) {
      studentMap.set(rec.studentId, {
        fullName: rec.studentName ?? rec.studentId,
        username: rec.username ?? 'user',
        groupName: 'Unassigned',
      });
    }
  }

  let activeReadingStudents = 0;
  let totalRecordedSessions = 0;
  let totalReportedAyahs = 0;
  let totalQuranCompletions = 0;
  let studentsWithCompletion = 0;

  const rows: AdminStudentProgressRow[] = [];

  for (const [studentId, info] of studentMap.entries()) {
    const snapshot = calculateStudentProgress(studentId, allRecords, options);

    if (snapshot.totalSessions > 0) activeReadingStudents += 1;
    totalRecordedSessions += snapshot.totalSessions;
    totalReportedAyahs += snapshot.totalAyahsRecited;
    totalQuranCompletions += snapshot.completedCyclesCount;
    if (snapshot.completedCyclesCount >= 1) studentsWithCompletion += 1;

    rows.push({
      studentId,
      studentName: info.fullName,
      username: info.username,
      groupName: info.groupName,
      totalSessions: snapshot.totalSessions,
      totalAyahsRecited: snapshot.totalAyahsRecited,
      completedCyclesCount: snapshot.completedCyclesCount,
      currentCycleNumber: snapshot.currentCycleNumber,
      activeCycleUniqueAyahs: snapshot.activeCycleUniqueAyahs,
      activeCyclePercent: snapshot.activeCyclePercent,
      remainingAyahs: snapshot.remainingAyahs,
      lastActivityDate: snapshot.lastActivityDate,
      nextExpectedSurah: snapshot.sequential.nextExpectedSurah,
      nextExpectedAyah: snapshot.sequential.nextExpectedAyah,
      nextExpectedPage: snapshot.sequential.nextExpectedPage,
      nextExpectedJuz: snapshot.sequential.nextExpectedJuz,
      snapshot,
    });
  }

  // Primary competition ranking: completed Khatms first, partial progress secondary
  rows.sort((a, b) => {
    if (b.completedCyclesCount !== a.completedCyclesCount) {
      return b.completedCyclesCount - a.completedCyclesCount;
    }
    return b.activeCycleUniqueAyahs - a.activeCycleUniqueAyahs;
  });

  return {
    totalRegisteredStudents: studentMap.size,
    activeReadingStudents,
    totalRecordedSessions,
    totalReportedAyahs,
    totalQuranCompletions,
    studentsWithCompletion,
    rows,
  };
}
