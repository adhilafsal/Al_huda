import { useMemo } from 'react';
import { useRecitation } from '../../../context/RecitationContext';
import { useQuranMetadata } from '../../quran';
import { progressService } from '../services';
import type { StudentProgressSnapshot } from '../types/progress';

export function useStudentProgress(
  studentId: string,
  options?: { dateFrom?: string; dateTo?: string },
): StudentProgressSnapshot {
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();

  return useMemo(
    () =>
      progressService.getStudentProgress(studentId, records, {
        dateFrom: options?.dateFrom,
        dateTo: options?.dateTo,
        engine: engine ?? undefined,
      }),
    [studentId, records, engine, options?.dateFrom, options?.dateTo],
  );
}
