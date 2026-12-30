import { useEffect, useMemo, useState } from 'react';
import { useRecitation } from '../../../context/RecitationContext';
import { services } from '../../../services';
import { useQuranMetadata } from '../../quran';
import { progressService } from '../services';
import type { AdminProgressSummary } from '../types/progress';

export function useAdminProgress(options?: {
  dateFrom?: string;
  dateTo?: string;
}): AdminProgressSummary {
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();
  const [registeredStudents, setRegisteredStudents] = useState<
    Array<{ id: string; fullName: string; username: string; groupName: string }>
  >([]);

  useEffect(() => {
    void services.accounts.listAccounts({ role: 'student' }).then((accounts) => {
      setRegisteredStudents(
        accounts.map((a) => ({
          id: a.id,
          fullName: a.fullName,
          username: a.username,
          groupName: a.groupName || 'Unassigned',
        })),
      );
    });
  }, []);

  return useMemo(
    () =>
      progressService.getAdminProgressSummary(records, registeredStudents, {
        dateFrom: options?.dateFrom,
        dateTo: options?.dateTo,
        engine: engine ?? undefined,
      }),
    [records, registeredStudents, engine, options?.dateFrom, options?.dateTo],
  );
}
