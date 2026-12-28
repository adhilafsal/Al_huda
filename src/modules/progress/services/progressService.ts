import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type { AdminProgressSummary, StudentProgressSnapshot } from '../types/progress';
import { calculateAdminProgressSummary, calculateStudentProgress } from '../utils';

export const progressService = {
  getStudentProgress(
    studentId: string,
    records: RecitationRecord[],
    options?: { todayIso?: string; dateFrom?: string; dateTo?: string; engine?: QuranMetadataEngine },
  ): StudentProgressSnapshot {
    return calculateStudentProgress(studentId, records, options);
  },

  getAdminProgressSummary(
    records: RecitationRecord[],
    registeredStudents: Array<{ id: string; fullName: string; username: string }>,
    options?: { dateFrom?: string; dateTo?: string; engine?: QuranMetadataEngine },
  ): AdminProgressSummary {
    return calculateAdminProgressSummary(records, registeredStudents, options);
  },
};
