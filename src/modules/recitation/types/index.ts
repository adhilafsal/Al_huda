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

export interface RecitationRecord {
  id: string;
  studentId: string;
  studentName?: string;
  username?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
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
