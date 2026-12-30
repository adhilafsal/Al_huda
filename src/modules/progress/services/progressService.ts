import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type { AdminProgressSummary, StudentProgressSnapshot } from '../types/progress';
import {
  calculateAdminProgressSummary,
  calculateStudentProgress,
  computeAdminDailyCampaignSummary,
  computeStudentDailyTargetSummary,
  type AdminDailyCampaignSummary,
  type DailyTargetCalculationOptions,
  type StudentDailyTargetSummary,
} from '../utils';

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
    registeredStudents: Array<{ id: string; fullName: string; username: string; groupName?: string }>,
    options?: { dateFrom?: string; dateTo?: string; engine?: QuranMetadataEngine },
  ): AdminProgressSummary {
    return calculateAdminProgressSummary(records, registeredStudents, options);
  },

  getStudentDailyTarget(
    studentId: string,
    records: RecitationRecord[],
    options?: DailyTargetCalculationOptions,
  ): StudentDailyTargetSummary {
    return computeStudentDailyTargetSummary(studentId, records, options);
  },

  getAdminDailyCampaign(
    students: Array<{ id: string; fullName: string; username: string; groupName?: string }>,
    records: RecitationRecord[],
    options?: DailyTargetCalculationOptions & { targetDate?: string },
  ): AdminDailyCampaignSummary {
    return computeAdminDailyCampaignSummary(students, records, options);
  },
};
