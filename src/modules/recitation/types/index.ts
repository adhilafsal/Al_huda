import type { UserRole } from '../../../types';

/**
 * Automatic recording model:
 * Every submitted recitation is immediately recorded and counted.
 * Administrative flags exist solely for exception handling:
 * - `normal`: Recorded and counted normally.
 * - `flagged`: Marked for admin review; STILL counted in official progress.
 * - `excluded`: Explicitly excluded by an admin from official progress calculations.
 */
export type RecitationFlag = 'normal' | 'flagged' | 'excluded';

export type ReferenceMethod = 'page' | 'surah_ayah' | 'juz' | 'combined';

export type JuzPositionOption =
  | 'full'
  | 'quarter_1'
  | 'quarter_2'
  | 'quarter_3'
  | 'quarter_4'
  | 'custom_ayah';

export type AuditAction =
  | 'recorded'
  | 'edited'
  | 'deleted'
  | 'flagged'
  | 'excluded'
  | 'restored';

export type PrayerTime = 'subh' | 'zuhr' | 'asar' | 'magrib' | 'isha';

export interface PrayerTimeOption {
  value: PrayerTime;
  label: string;
  /** Canonical HH:mm sort anchor so chronological sorting stays Subh → Zuhr → Asar → Magrib → Isha. */
  sortTime: string;
}

export const PRAYER_TIMES: readonly PrayerTimeOption[] = [
  { value: 'subh', label: 'Subh', sortTime: '05:00' },
  { value: 'zuhr', label: 'Zuhr', sortTime: '12:30' },
  { value: 'asar', label: 'Asar', sortTime: '16:00' },
  { value: 'magrib', label: 'Magrib', sortTime: '18:30' },
  { value: 'isha', label: 'Isha', sortTime: '20:00' },
];

export const PRAYER_TIME_LABELS: Record<PrayerTime, string> = {
  subh: 'Subh',
  zuhr: 'Zuhr',
  asar: 'Asar',
  magrib: 'Magrib',
  isha: 'Isha',
};

export const PRAYER_TIME_SORT_MAP: Record<PrayerTime, string> = {
  subh: '05:00',
  zuhr: '12:30',
  asar: '16:00',
  magrib: '18:30',
  isha: '20:00',
};

export function inferPrayerTimeFromTime(timeStr?: string): PrayerTime {
  if (!timeStr) return 'subh';
  const normalized = timeStr.trim().toLowerCase();
  if (normalized in PRAYER_TIME_LABELS) return normalized as PrayerTime;
  const match = /^(\d{1,2}):(\d{2})/.exec(normalized);
  if (!match) return 'subh';
  const totalMinutes = Number(match[1]) * 60 + Number(match[2]);
  if (totalMinutes < 11 * 60) return 'subh';
  if (totalMinutes < 15 * 60) return 'zuhr';
  if (totalMinutes < 18 * 60) return 'asar';
  if (totalMinutes < 19 * 60 + 30) return 'magrib';
  return 'isha';
}

export function formatRecitationTime(
  record: Pick<RecitationRecord, 'prayerTime' | 'startTime' | 'endTime'>,
): string {
  if (record.prayerTime && record.prayerTime in PRAYER_TIME_LABELS) {
    return PRAYER_TIME_LABELS[record.prayerTime];
  }
  const normalized = record.startTime?.trim().toLowerCase();
  if (normalized && normalized in PRAYER_TIME_LABELS) {
    return PRAYER_TIME_LABELS[normalized as PrayerTime];
  }
  return record.startTime && record.endTime
    ? `${record.startTime}–${record.endTime}`
    : record.startTime || '—';
}

export interface RecitationRecord {
  id: string;
  studentId: string;
  studentName?: string;
  username?: string;
  date: string; // YYYY-MM-DD
  prayerTime?: PrayerTime;
  startTime: string; // HH:mm (canonical sort anchor for prayer time)
  endTime: string; // HH:mm
  startPosition: number; // Canonical inclusive global ayah (1..6236)
  endPosition: number; // Canonical inclusive global ayah (1..6236)
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  startPage: number; // 1..604 Madani Mushaf
  endPage: number; // 1..604 Madani Mushaf
  startJuz: number; // 1..30
  endJuz: number; // 1..30
  totalAyahs: number;
  referenceMethod: ReferenceMethod;
  source: 'manual' | 'quran_reader';
  notes?: string;
  flag: RecitationFlag;
  flagReason?: string;
  flaggedBy?: string;
  flaggedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecitationAuditLog {
  id: string;
  recordId: string;
  action: AuditAction;
  previousFlag?: RecitationFlag;
  newFlag?: RecitationFlag;
  previousSummary?: string;
  newSummary?: string;
  actorId: string;
  actorName?: string;
  actorRole: UserRole;
  reason?: string;
  timestamp: string;
}

export interface RecitationRangeInput {
  method: ReferenceMethod;
  startPage?: number;
  endPage?: number;
  startSurah?: number;
  startAyah?: number;
  endSurah?: number;
  endAyah?: number;
  startJuz?: number;
  endJuz?: number;
  startJuzPosition?: JuzPositionOption;
  endJuzPosition?: JuzPositionOption;
  startJuzAyahOffset?: number;
  endJuzAyahOffset?: number;
}

export interface ResolvedRecitationRange {
  valid: boolean;
  error?: string;
  fieldErrors?: string[];
  startPosition: number;
  endPosition: number;
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  startPage: number;
  endPage: number;
  startJuz: number;
  endJuz: number;
  totalAyahs: number;
  pageCount: number;
  isCrossSurah: boolean;
  isCrossJuz: boolean;
  isSingleAyah: boolean;
  derivedFields: string[];
}

export interface OverlapAnalysis {
  hasOverlap: boolean;
  isExactDuplicate: boolean;
  overlappingRecordIds: string[];
  overlappingAyahs: number;
  newUniqueAyahs: number;
}

export interface OfficialCoverageStats {
  totalSessions: number;
  countedSessions: number;
  excludedSessions: number;
  flaggedSessions: number;
  totalRecordedAyahs: number; // Sum across non-excluded sessions (includes repeats)
  uniqueAyahsCovered: number; // Distinct ayahs covered (1..6236, excludes repeats & excluded)
  repeatedAyahs: number;
  completionPercent: number;
  todaySessions: number;
  todayAyahs: number;
}

export interface ActiveStudentMetric {
  studentId: string;
  studentName: string;
  username: string;
  sessions: number;
  uniqueAyahs: number;
  completionPercent: number;
}

export interface AdminRecordsSummary {
  totalStudents: number;
  activeStudents: number;
  totalSessions: number;
  recordedToday: number;
  flaggedCount: number;
  excludedCount: number;
  totalUniqueAyahsAcrossCohort: number;
  averageCompletionPercent: number;
  mostActiveStudents: ActiveStudentMetric[];
}

export interface SubmitRecitationInput {
  studentId: string;
  studentName: string;
  username: string;
  date: string;
  prayerTime?: PrayerTime;
  startTime: string;
  endTime: string;
  range: ResolvedRecitationRange;
  referenceMethod: ReferenceMethod;
  source: 'manual' | 'quran_reader';
  notes?: string;
}

export interface AdminFlagInput {
  recordId: string;
  flag: RecitationFlag;
  administratorId: string;
  administratorName: string;
  administratorRole: UserRole;
  reason?: string;
}

export const RECITATION_FLAG_LABELS: Record<RecitationFlag, string> = {
  normal: 'Recorded',
  flagged: 'Flagged',
  excluded: 'Excluded',
};

export const REFERENCE_METHOD_LABELS: Record<ReferenceMethod, string> = {
  page: 'Page (Mushaf)',
  surah_ayah: 'Surah & Ayah',
  juz: 'Juz',
  combined: 'Combined Check',
};
