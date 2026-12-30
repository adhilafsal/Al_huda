import type { UserRole } from '../../../types';
import { readStorage, removeStorage, writeStorage } from '../../../services/storage';
import {
  INITIAL_RECITATION_AUDIT_LOGS,
  INITIAL_RECITATION_RECORDS,
} from '../data/mockRecords';
import type {
  ActiveStudentMetric,
  AdminFlagInput,
  AdminRecordsSummary,
  AuditAction,
  PrayerTime,
  RecitationAuditLog,
  RecitationRecord,
  ResolvedRecitationRange,
  SubmitRecitationInput,
} from '../types';
import { TOTAL_AYAHS } from '../../quran/constants';
import {
  computeStudentSequentialProgress,
  validateSequentialSubmission,
} from '../../progress/utils/sequentialKhatmEngine';

const RECORDS_KEY = 'recitation_records_v5_seq';
const AUDIT_KEY = 'recitation_audit_logs_v5_seq';
const READER_DRAFT_KEY = 'recitation_reader_handoff_draft';

function loadRecords(): RecitationRecord[] {
  return readStorage<RecitationRecord[]>(RECORDS_KEY, INITIAL_RECITATION_RECORDS);
}

function saveRecords(records: RecitationRecord[]): void {
  writeStorage(RECORDS_KEY, records);
}

function loadAuditLogs(): RecitationAuditLog[] {
  return readStorage<RecitationAuditLog[]>(AUDIT_KEY, INITIAL_RECITATION_AUDIT_LOGS);
}

function saveAuditLogs(logs: RecitationAuditLog[]): void {
  writeStorage(AUDIT_KEY, logs);
}

function createRecordId(): string {
  return `REC-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 90 + 10)}`;
}

function createAuditId(): string {
  return `AUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;
}

function summarizeRecord(r: Pick<RecitationRecord, 'startSurah' | 'startAyah' | 'endSurah' | 'endAyah' | 'totalAyahs' | 'date'>): string {
  return `${r.date} · Surah ${r.startSurah}:${r.startAyah}–${r.endSurah}:${r.endAyah} (${r.totalAyahs} ayahs)`;
}

function appendAudit(entry: Omit<RecitationAuditLog, 'id' | 'timestamp'>): RecitationAuditLog {
  const logs = loadAuditLogs();
  const next: RecitationAuditLog = {
    ...entry,
    id: createAuditId(),
    timestamp: new Date().toISOString(),
  };
  saveAuditLogs([next, ...logs]);
  return next;
}

/**
 * Automatic recitation recording repository.
 * Every submission is saved immediately and counted toward official progress.
 * Administrators may flag or explicitly exclude erroneous records with audit history.
 */
export const recitationRecordService = {
  async listAllRecords(): Promise<RecitationRecord[]> {
    return [...loadRecords()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async listStudentRecords(studentId: string): Promise<RecitationRecord[]> {
    const all = await this.listAllRecords();
    return all.filter((r) => r.studentId === studentId);
  },

  async getRecordById(id: string): Promise<RecitationRecord | null> {
    return loadRecords().find((r) => r.id === id) ?? null;
  },

  async getAuditLogsForRecord(recordId: string): Promise<RecitationAuditLog[]> {
    return loadAuditLogs()
      .filter((log) => log.recordId === recordId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },

  async getAllAuditLogs(): Promise<RecitationAuditLog[]> {
    return [...loadAuditLogs()].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  },

  /**
   * Atomically validates strict sequential progression, saves the record,
   * and advances the student's independent Khatm cursor immediately.
   */
  async submitRecord(
    input: SubmitRecitationInput & { enforceSequential?: boolean },
  ): Promise<RecitationRecord> {
    if (!input.range.valid) {
      throw new Error(input.range.error ?? 'Invalid recitation range.');
    }

    const existingRecords = loadRecords();

    // Prevent duplicate submission (exact same range + date + startTime + studentId)
    const duplicate = existingRecords.find(
      (r) =>
        r.studentId === input.studentId &&
        r.flag !== 'excluded' &&
        r.date === input.date &&
        r.startTime === input.startTime &&
        r.startPosition === input.range.startPosition &&
        r.endPosition === input.range.endPosition,
    );
    if (duplicate) {
      throw new Error('Duplicate submission detected. This exact session was already recorded.');
    }

    const enforceSeq = input.enforceSequential ?? false;
    if (enforceSeq) {
      const currentProgress = computeStudentSequentialProgress(input.studentId, existingRecords);
      const seqCheck = validateSequentialSubmission(
        currentProgress,
        input.range.startPosition,
        input.range.endPosition,
      );
      if (!seqCheck.valid) {
        throw new Error(seqCheck.error ?? 'Out-of-order sequential submission rejected.');
      }
    }

    const now = new Date().toISOString();
    const record: RecitationRecord = {
      id: createRecordId(),
      studentId: input.studentId,
      studentName: input.studentName,
      username: input.username,
      date: input.date,
      prayerTime: input.prayerTime,
      startTime: input.startTime,
      endTime: input.endTime,
      startPosition: input.range.startPosition,
      endPosition: input.range.endPosition,
      startSurah: input.range.startSurah,
      startAyah: input.range.startAyah,
      endSurah: input.range.endSurah,
      endAyah: input.range.endAyah,
      startPage: input.range.startPage,
      endPage: input.range.endPage,
      startJuz: input.range.startJuz,
      endJuz: input.range.endJuz,
      totalAyahs: input.range.totalAyahs,
      referenceMethod: input.referenceMethod,
      source: input.source,
      notes: input.notes?.trim() || undefined,
      flag: 'normal',
      createdAt: now,
      updatedAt: now,
    };

    saveRecords([record, ...existingRecords]);

    appendAudit({
      recordId: record.id,
      action: 'recorded',
      newFlag: 'normal',
      newSummary: summarizeRecord(record),
      actorId: input.studentId,
      actorName: input.studentName,
      actorRole: 'student',
      reason:
        input.source === 'quran_reader'
          ? 'Automatically recorded from Quran Reader.'
          : 'Automatically recorded on submission.',
    });

    return record;
  },

  /**
   * Updates a recitation record and logs previous vs new values in audit history.
   * Students may only edit their own non-excluded records.
   * Admins/Super Admins may correct any erroneous record.
   */
  async updateRecord(params: {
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
  }): Promise<RecitationRecord> {
    if (!params.range.valid) {
      throw new Error(params.range.error ?? 'Invalid recitation range.');
    }

    const records = loadRecords();
    const idx = records.findIndex((r) => r.id === params.recordId);
    if (idx === -1) throw new Error('Record not found.');

    const existing = records[idx];
    const isAdmin = params.actorRole === 'admin' || params.actorRole === 'super_admin';

    if (!isAdmin && existing.studentId !== params.actorId) {
      throw new Error('You may only edit your own recitation records.');
    }
    if (!isAdmin && existing.flag === 'excluded') {
      throw new Error('Excluded records can only be modified by an administrator.');
    }

    const previousSummary = summarizeRecord(existing);
    const now = new Date().toISOString();

    const updated: RecitationRecord = {
      ...existing,
      date: params.date,
      prayerTime: params.prayerTime ?? existing.prayerTime,
      startTime: params.startTime,
      endTime: params.endTime,
      startPosition: params.range.startPosition,
      endPosition: params.range.endPosition,
      startSurah: params.range.startSurah,
      startAyah: params.range.startAyah,
      endSurah: params.range.endSurah,
      endAyah: params.range.endAyah,
      startPage: params.range.startPage,
      endPage: params.range.endPage,
      startJuz: params.range.startJuz,
      endJuz: params.range.endJuz,
      totalAyahs: params.range.totalAyahs,
      referenceMethod: params.referenceMethod,
      notes: params.notes?.trim() || undefined,
      updatedAt: now,
    };

    records[idx] = updated;
    saveRecords(records);

    appendAudit({
      recordId: updated.id,
      action: 'edited',
      previousFlag: existing.flag,
      newFlag: updated.flag,
      previousSummary,
      newSummary: summarizeRecord(updated),
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      reason: params.reason?.trim() || (isAdmin ? 'Corrected by administrator.' : 'Updated by student.'),
    });

    return updated;
  },

  /**
   * Deletes a record and logs the deletion in the immutable audit trail.
   * Students can only delete their own non-excluded records.
   */
  async deleteRecord(params: {
    recordId: string;
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    reason?: string;
  }): Promise<void> {
    const records = loadRecords();
    const existing = records.find((r) => r.id === params.recordId);
    if (!existing) return;

    const isAdmin = params.actorRole === 'admin' || params.actorRole === 'super_admin';
    if (!isAdmin && existing.studentId !== params.actorId) {
      throw new Error('You may only delete your own recitation records.');
    }
    if (!isAdmin && existing.flag === 'excluded') {
      throw new Error('Excluded records cannot be deleted by students.');
    }

    saveRecords(records.filter((r) => r.id !== params.recordId));

    appendAudit({
      recordId: existing.id,
      action: 'deleted',
      previousFlag: existing.flag,
      previousSummary: summarizeRecord(existing),
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      reason: params.reason?.trim() || (isAdmin ? 'Deleted by administrator.' : 'Deleted by student.'),
    });
  },

  /**
   * Administrative exception flag control (`normal`, `flagged`, `excluded`).
   * - `flagged` STILL counts in official progress.
   * - `excluded` is explicitly removed from official progress calculations.
   */
  async setRecordFlag(input: AdminFlagInput): Promise<RecitationRecord> {
    if (input.administratorRole !== 'admin' && input.administratorRole !== 'super_admin') {
      throw new Error('Only administrators may flag or exclude recitation records.');
    }

    if ((input.flag === 'flagged' || input.flag === 'excluded') && !input.reason?.trim()) {
      throw new Error('Please provide a reason when flagging or excluding a record.');
    }

    const records = loadRecords();
    const idx = records.findIndex((r) => r.id === input.recordId);
    if (idx === -1) throw new Error('Record not found.');

    const existing = records[idx];
    const now = new Date().toISOString();

    const updated: RecitationRecord = {
      ...existing,
      flag: input.flag,
      flagReason: input.flag === 'normal' ? undefined : input.reason?.trim(),
      flaggedBy: input.administratorName,
      flaggedAt: now,
      updatedAt: now,
    };

    records[idx] = updated;
    saveRecords(records);

    const action: AuditAction =
      input.flag === 'flagged'
        ? 'flagged'
        : input.flag === 'excluded'
          ? 'excluded'
          : 'restored';

    appendAudit({
      recordId: updated.id,
      action,
      previousFlag: existing.flag,
      newFlag: input.flag,
      previousSummary: summarizeRecord(existing),
      actorId: input.administratorId,
      actorName: input.administratorName,
      actorRole: input.administratorRole,
      reason: input.reason?.trim() || 'Restored to normal recorded state.',
    });

    return updated;
  },

  computeAdminSummary(
    records: RecitationRecord[],
    totalRegisteredStudents = 3,
  ): AdminRecordsSummary {
    const today = new Date().toISOString().slice(0, 10);
    let recordedToday = 0;
    let flaggedCount = 0;
    let excludedCount = 0;

    const cohortUniqueAyahs = new Set<number>();
    const perStudent = new Map<
      string,
      { name: string; username: string; sessions: number; unique: Set<number> }
    >();

    for (const r of records) {
      if (r.date === today && r.flag !== 'excluded') recordedToday += 1;
      if (r.flag === 'flagged') flaggedCount += 1;
      if (r.flag === 'excluded') {
        excludedCount += 1;
        continue;
      }

      if (!perStudent.has(r.studentId)) {
        perStudent.set(r.studentId, {
          name: r.studentName ?? r.studentId,
          username: r.username ?? 'user',
          sessions: 0,
          unique: new Set<number>(),
        });
      }
      const bucket = perStudent.get(r.studentId)!;
      bucket.sessions += 1;

      for (let g = r.startPosition; g <= r.endPosition; g += 1) {
        bucket.unique.add(g);
        cohortUniqueAyahs.add(g);
      }
    }

    const mostActiveStudents: ActiveStudentMetric[] = Array.from(perStudent.entries())
      .map(([studentId, data]) => ({
        studentId,
        studentName: data.name,
        username: data.username,
        sessions: data.sessions,
        uniqueAyahs: data.unique.size,
        completionPercent: Number(((data.unique.size / TOTAL_AYAHS) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.uniqueAyahs - a.uniqueAyahs)
      .slice(0, 5);

    const avgCompletion =
      mostActiveStudents.length > 0
        ? Number(
            (
              mostActiveStudents.reduce((s, item) => s + item.completionPercent, 0) /
              mostActiveStudents.length
            ).toFixed(1),
          )
        : 0;

    return {
      totalStudents: Math.max(totalRegisteredStudents, perStudent.size),
      activeStudents: perStudent.size,
      totalSessions: records.filter((r) => r.flag !== 'excluded').length,
      recordedToday,
      flaggedCount,
      excludedCount,
      totalUniqueAyahsAcrossCohort: cohortUniqueAyahs.size,
      averageCompletionPercent: avgCompletion,
      mostActiveStudents,
    };
  },

  saveReaderHandoffDraft(payload: unknown): void {
    writeStorage(READER_DRAFT_KEY, payload);
  },

  loadReaderHandoffDraft<T>(): T | null {
    return readStorage<T | null>(READER_DRAFT_KEY, null);
  },

  clearReaderHandoffDraft(): void {
    removeStorage(READER_DRAFT_KEY);
  },
};
