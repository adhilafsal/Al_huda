import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserRole } from '../types';
import {
  recitationRecordService,
  type AdminFlagInput,
  type PrayerTime,
  type RecitationAuditLog,
  type RecitationRecord,
  type ResolvedRecitationRange,
  type SubmitRecitationInput,
} from '../modules/recitation';

interface RecitationContextValue {
  records: RecitationRecord[];
  auditLogs: RecitationAuditLog[];
  isLoading: boolean;
  refreshRecords: () => Promise<void>;
  submitRecord: (
    input: SubmitRecitationInput & { enforceSequential?: boolean },
  ) => Promise<RecitationRecord>;
  updateRecord: (params: {
    recordId: string;
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    date: string;
    prayerTime?: PrayerTime;
    startTime: string;
    endTime: string;
    range: ResolvedRecitationRange;
    referenceMethod: RecitationRecord['referenceMethod'];
    notes?: string;
    reason?: string;
  }) => Promise<RecitationRecord>;
  deleteRecord: (params: {
    recordId: string;
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    reason?: string;
  }) => Promise<void>;
  setRecordFlag: (input: AdminFlagInput) => Promise<RecitationRecord>;
  getAuditLogsForRecord: (recordId: string) => RecitationAuditLog[];
}

const RecitationContext = createContext<RecitationContextValue | null>(null);

export function RecitationProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState<RecitationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<RecitationAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAll = useCallback(async () => {
    const [nextRecords, nextLogs] = await Promise.all([
      recitationRecordService.listAllRecords(),
      recitationRecordService.getAllAuditLogs(),
    ]);
    setRecords(nextRecords);
    setAuditLogs(nextLogs);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const submitRecord = useCallback(
    async (input: SubmitRecitationInput & { enforceSequential?: boolean }) => {
      const created = await recitationRecordService.submitRecord(input);
      await loadAll();
      return created;
    },
    [loadAll],
  );

  const updateRecord = useCallback(
    async (params: Parameters<RecitationContextValue['updateRecord']>[0]) => {
      const updated = await recitationRecordService.updateRecord(params);
      await loadAll();
      return updated;
    },
    [loadAll],
  );

  const deleteRecord = useCallback(
    async (params: Parameters<RecitationContextValue['deleteRecord']>[0]) => {
      await recitationRecordService.deleteRecord(params);
      await loadAll();
    },
    [loadAll],
  );

  const setRecordFlag = useCallback(
    async (input: AdminFlagInput) => {
      const updated = await recitationRecordService.setRecordFlag(input);
      await loadAll();
      return updated;
    },
    [loadAll],
  );

  const getAuditLogsForRecord = useCallback(
    (recordId: string) => auditLogs.filter((l) => l.recordId === recordId),
    [auditLogs],
  );

  const value = useMemo<RecitationContextValue>(
    () => ({
      records,
      auditLogs,
      isLoading,
      refreshRecords: loadAll,
      submitRecord,
      updateRecord,
      deleteRecord,
      setRecordFlag,
      getAuditLogsForRecord,
    }),
    [
      records,
      auditLogs,
      isLoading,
      loadAll,
      submitRecord,
      updateRecord,
      deleteRecord,
      setRecordFlag,
      getAuditLogsForRecord,
    ],
  );

  return <RecitationContext.Provider value={value}>{children}</RecitationContext.Provider>;
}

export function useRecitation() {
  const ctx = useContext(RecitationContext);
  if (!ctx) {
    throw new Error('useRecitation must be used inside RecitationProvider');
  }
  return ctx;
}
