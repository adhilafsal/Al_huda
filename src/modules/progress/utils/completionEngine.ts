import { TOTAL_AYAHS } from '../../quran/constants';
import type { RecitationRecord } from '../../recitation/types';
import type { CompletionCycle } from '../types/progress';

export interface CycleEngineResult {
  studentId: string;
  eligibleRecords: RecitationRecord[];
  excludedSessions: number;
  flaggedSessions: number;
  totalAyahsRecited: number;
  repeatedAyahsInActiveCycle: number;
  completedCycles: CompletionCycle[];
  activeCycle: CompletionCycle;
}

function compareRecordsDeterministically(a: RecitationRecord, b: RecitationRecord): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
  if (a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
  return a.id.localeCompare(b.id);
}

function createEmptyCycleState(completionNumber: number, studentId: string) {
  return {
    completionNumber,
    studentId,
    covered: new Uint8Array(TOTAL_AYAHS), // 0 = uncovered, 1 = covered (index = globalAyah - 1)
    coveredCount: 0,
    startedDate: null as string | null,
    completedAt: null as string | null,
    lastContributingRecordId: null as string | null,
    lastActivityDate: null as string | null,
    sourceRecordIds: [] as string[],
    sourceRecordSet: new Set<string>(),
  };
}

function sealCycle(state: ReturnType<typeof createEmptyCycleState>): CompletionCycle {
  const remaining = Math.max(0, TOTAL_AYAHS - state.coveredCount);
  const percentage =
    state.coveredCount >= TOTAL_AYAHS
      ? 100
      : Number(((state.coveredCount / TOTAL_AYAHS) * 100).toFixed(1));

  return {
    completionNumber: state.completionNumber,
    studentId: state.studentId,
    status: state.coveredCount >= TOTAL_AYAHS ? 'completed' : 'in_progress',
    startedDate: state.startedDate,
    completedAt: state.completedAt,
    lastContributingRecordId: state.lastContributingRecordId,
    lastActivityDate: state.lastActivityDate,
    totalAyahsCovered: state.coveredCount,
    remainingAyahs: remaining,
    percentage,
    sourceRecordIds: [...state.sourceRecordIds],
  };
}

/**
 * Deterministic, idempotent per-student Quran Completion Cycle Engine.
 *
 * Rules:
 * 1. Isolates strictly to `studentId` (no cross-student contamination).
 * 2. Deduplicates input records by `record.id` (duplicate processing is safe).
 * 3. Includes `normal` and `flagged` records; excludes `excluded` records.
 * 4. Orders eligible records deterministically by date, startTime, createdAt, id.
 * 5. Active-Cycle-First allocation:
 *    - Each cycle covers every one of the 6,236 canonical ayahs AT MOST once.
 *    - Repeated ayahs inside an incomplete active cycle are retained in
 *      `totalAyahsRecited` without inflating cycle coverage or creating phantom cycles.
 *    - Once a cycle reaches 6,236/6,236, it is sealed and preserved in
 *      `completedCycles`, and the next cycle opens immediately.
 *    - Repeated recitations after completion contribute directly to the new cycle.
 */
export function runCompletionCycleEngine(
  studentId: string,
  allRecords: RecitationRecord[],
): CycleEngineResult {
  // Strictly isolate to studentId and deduplicate by record ID
  const uniqueById = new Map<string, RecitationRecord>();
  let excludedSessions = 0;

  for (const record of allRecords) {
    if (record.studentId !== studentId) continue;
    if (uniqueById.has(record.id)) continue;
    uniqueById.set(record.id, record);
  }

  const eligibleRecords: RecitationRecord[] = [];
  let flaggedSessions = 0;

  for (const record of uniqueById.values()) {
    if (record.flag === 'excluded') {
      excludedSessions += 1;
      continue;
    }
    if (
      record.startPosition < 1 ||
      record.endPosition > TOTAL_AYAHS ||
      record.startPosition > record.endPosition
    ) {
      continue;
    }
    if (record.flag === 'flagged') {
      flaggedSessions += 1;
    }
    eligibleRecords.push(record);
  }

  eligibleRecords.sort(compareRecordsDeterministically);

  const completedCycles: CompletionCycle[] = [];
  let current = createEmptyCycleState(1, studentId);
  let totalAyahsRecited = 0;
  let repeatedAyahsInActiveCycle = 0;

  for (const record of eligibleRecords) {
    const startIdx = record.startPosition - 1;
    const endIdx = record.endPosition - 1;
    const recordSpan = endIdx - startIdx + 1;
    totalAyahsRecited += recordSpan;

    let addedToCurrent = false;
    let unallocatedRepeated: number[] | null = null;

    for (let idx = startIdx; idx <= endIdx; idx += 1) {
      if (current.covered[idx] === 0) {
        current.covered[idx] = 1;
        current.coveredCount += 1;
        addedToCurrent = true;

        if (!current.startedDate) {
          current.startedDate = record.date;
        }
        current.lastActivityDate = record.date;
        current.lastContributingRecordId = record.id;
        if (!current.sourceRecordSet.has(record.id)) {
          current.sourceRecordSet.add(record.id);
          current.sourceRecordIds.push(record.id);
        }

        // Did this ayah finish the active Quran completion cycle?
        if (current.coveredCount === TOTAL_AYAHS) {
          current.completedAt = record.createdAt;
          completedCycles.push(sealCycle(current));
          current = createEmptyCycleState(completedCycles.length + 1, studentId);
          // Any remaining ayahs after this boundary flow cleanly into the new cycle
          // (already handled on subsequent loop iterations!).
          addedToCurrent = false;
        }
      } else {
        repeatedAyahsInActiveCycle += 1;
        if (unallocatedRepeated === null) unallocatedRepeated = [];
        unallocatedRepeated.push(idx);
      }
    }

    // Track if record touched the active cycle without adding new ayahs (no phantom cycle!)
    if (!addedToCurrent && unallocatedRepeated && unallocatedRepeated.length > 0) {
      // Explicitly keep repeated counts without starting a new cycle before current completes
      void unallocatedRepeated;
    }
  }

  return {
    studentId,
    eligibleRecords,
    excludedSessions,
    flaggedSessions,
    totalAyahsRecited,
    repeatedAyahsInActiveCycle,
    completedCycles,
    activeCycle: sealCycle(current),
  };
}
