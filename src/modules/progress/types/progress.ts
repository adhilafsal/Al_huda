export interface KhatmCycle {
  id: string;
  studentId: string;
  khatmNumber: number; // 1, 2, 3...
  startDate: string | null; // YYYY-MM-DD
  completionDate: string | null; // ISO timestamp when Surah 114:6 reached
  status: 'completed' | 'in_progress';
  ayahsCompleted: number; // 0..6236 in canonical sequential order
  ayahsRemaining: number; // 6236 - ayahsCompleted
  percentage: number; // 0..100 (1 decimal)
  recitationRecordIds: string[];
}

/**
 * Primary sequential Quran Khatm tracking model for a single student.
 * Competition metric: `completedKhatms` (full 6,236-ayah sequential readings).
 * Partial progress is always reported separately.
 */
export interface StudentQuranProgress {
  studentId: string;
  completedKhatms: number;
  currentKhatmNumber: number;
  nextExpectedPosition: number; // 1..6236 canonical global ayah
  nextExpectedSurah: number;
  nextExpectedAyah: number;
  nextExpectedPage: number;
  nextExpectedJuz: number;
  currentKhatmAyahsCompleted: number; // 0..6235 (resets to 0 on Khatm completion)
  currentKhatmAyahsRemaining: number; // 6236 - currentKhatmAyahsCompleted
  currentKhatmPercentage: number; // 0..99.9
  totalSessions: number;
  totalAyahsRecited: number;
  excludedSessions: number;
  flaggedSessions: number;
  lastRecordedAt: string | null;
  lastRecordedDate: string | null;
  lastRangeLabel: string | null;
  completedCycles: KhatmCycle[];
  activeCycle: KhatmCycle;
  allCycles: KhatmCycle[];
  /** Non-empty only if historical edits/deletions introduced a sequence gap. */
  sequenceWarning: string | null;
}

export interface SequentialValidationResult {
  valid: boolean;
  error?: string;
  expectedPosition: number;
  expectedSurah: number;
  expectedAyah: number;
  expectedPage: number;
  expectedJuz: number;
  completesKhatm: boolean;
  totalAyahs: number;
}

// Re-export analytics types cleanly so existing progress pages stay typed
export interface CompletionCycle {
  completionNumber: number;
  studentId: string;
  status: 'completed' | 'in_progress';
  startedDate: string | null;
  completedAt: string | null;
  lastContributingRecordId: string | null;
  lastActivityDate: string | null;
  totalAyahsCovered: number;
  remainingAyahs: number;
  percentage: number;
  sourceRecordIds: string[];
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  ayahs: number;
  sessions: number;
  cumulativeUniqueAyahs: number;
  completionPercent: number;
}

export interface PeriodSeriesPoint {
  label: string;
  ayahs: number;
  sessions: number;
}

export interface SurahFrequencyPoint {
  surahNumber: number;
  surahName: string;
  ayahsRecited: number;
  sessions: number;
}

export interface StudentProgressSnapshot {
  studentId: string;
  calculatedAt: string;
  totalSessions: number;
  excludedSessions: number;
  flaggedSessions: number;
  totalAyahsRecited: number;
  repeatedAyahsInActiveCycle: number;
  completedCyclesCount: number;
  currentCycleNumber: number;
  activeCycleUniqueAyahs: number;
  activeCyclePercent: number;
  remainingAyahs: number;
  todaySessions: number;
  todayAyahs: number;
  consistencyStreakDays: number;
  lastActivityDate: string | null;
  completedCycles: CompletionCycle[];
  activeCycle: CompletionCycle;
  allCycles: CompletionCycle[];
  dailySeries: DailySeriesPoint[];
  weeklySeries: PeriodSeriesPoint[];
  monthlySeries: PeriodSeriesPoint[];
  topSurahs: SurahFrequencyPoint[];
  sequential: StudentQuranProgress;
}

export interface AdminStudentProgressRow {
  studentId: string;
  studentName: string;
  username: string;
  groupName: string;
  totalSessions: number;
  totalAyahsRecited: number;
  completedCyclesCount: number;
  currentCycleNumber: number;
  activeCycleUniqueAyahs: number;
  activeCyclePercent: number;
  remainingAyahs: number;
  lastActivityDate: string | null;
  nextExpectedSurah: number;
  nextExpectedAyah: number;
  nextExpectedPage: number;
  nextExpectedJuz: number;
  snapshot: StudentProgressSnapshot;
}

export interface AdminProgressSummary {
  totalRegisteredStudents: number;
  activeReadingStudents: number;
  totalRecordedSessions: number;
  totalReportedAyahs: number;
  totalQuranCompletions: number;
  studentsWithCompletion: number;
  rows: AdminStudentProgressRow[];
}
