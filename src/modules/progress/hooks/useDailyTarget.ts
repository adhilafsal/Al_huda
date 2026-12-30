import { useMemo } from 'react';
import { useRecitation } from '../../../context/RecitationContext';
import { useQuranMetadata } from '../../quran';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import { progressService } from '../services';
import type { AdminDailyCampaignSummary, StudentDailyTargetSummary } from '../utils/dailyTargetEngine';

export function useDailyTarget(studentId: string, todayIso?: string): StudentDailyTargetSummary {
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();
  const settings = getSystemSettingsSync();

  return useMemo(
    () =>
      progressService.getStudentDailyTarget(studentId, records, {
        dailyTarget: settings.competitionDefaults.dailyJuzTarget,
        timeZone: settings.institution.timeZone,
        todayIso,
        engine: engine ?? undefined,
      }),
    [
      studentId,
      records,
      engine,
      todayIso,
      settings.competitionDefaults.dailyJuzTarget,
      settings.institution.timeZone,
    ],
  );
}

export function useAdminDailyCampaign(
  students: Array<{ id: string; fullName: string; username: string; groupName?: string }>,
  targetDate?: string,
): AdminDailyCampaignSummary {
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();
  const settings = getSystemSettingsSync();

  return useMemo(
    () =>
      progressService.getAdminDailyCampaign(students, records, {
        dailyTarget: settings.competitionDefaults.dailyJuzTarget,
        timeZone: settings.institution.timeZone,
        targetDate,
        engine: engine ?? undefined,
      }),
    [
      students,
      records,
      engine,
      targetDate,
      settings.competitionDefaults.dailyJuzTarget,
      settings.institution.timeZone,
    ],
  );
}
