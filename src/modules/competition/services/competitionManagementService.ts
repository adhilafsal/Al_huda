import { readStorage, writeStorage } from '../../../services/storage';
import type { UserAccount } from '../../../types';
import type { RecitationRecord } from '../../recitation/types';
import {
  VALID_STATUS_TRANSITIONS,
  type CompetitionActor,
  type CompetitionAuditLog,
  type CompetitionConfig,
  type CompetitionLifecycleStatus,
  type CreateCompetitionInput,
  type UpdateCompetitionInput,
} from '../types/competition';
import { buildFinalSnapshot, computeCompetitionMetrics } from '../utils/competitionMetrics';

const COMPETITIONS_KEY = 'competitions_v2';
const COMPETITION_AUDIT_KEY = 'competition_audit_logs_v2';

export const INITIAL_COMPETITIONS: CompetitionConfig[] = [
  {
    id: 'comp-dh-2026',
    name: 'Darul Hasanath Ramadan Khatam Challenge 2026',
    description:
      'Institution-managed sequential Quran completion competition for Darul Hasanath students. Rankings are strictly based on completed sequential Khatms.',
    year: 2026,
    startDate: '2026-12-23',
    endDate: '2027-01-21',
    timeZone: 'Asia/Kolkata',
    status: 'active',
    participationMode: 'all_active',
    selectedGroupNames: [],
    selectedStudentIds: [],
    individualKhatmTarget: 1,
    groupKhatmTarget: 5,
    participationTargetPercent: 90,
    rules:
      'Follow canonical Quran order (Surah 1:1 → Surah 114:6). Each full Khatm counts once completed sequentially. Partial progress is tracked separately as a secondary metric.',
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-23T05:00:00Z',
  },
  {
    id: 'comp-dh-2025',
    name: 'Darul Hasanath Ramadan Khatam Challenge 2025',
    description: 'Archived historical completion record preserved for institutional reference.',
    year: 2025,
    startDate: '2025-03-01',
    endDate: '2025-03-30',
    timeZone: 'Asia/Kolkata',
    status: 'archived',
    participationMode: 'all_active',
    selectedGroupNames: [],
    selectedStudentIds: [],
    individualKhatmTarget: 1,
    groupKhatmTarget: 4,
    rules: 'Historical sequential Khatm rules.',
    finalResultsSnapshot: {
      completedAt: '2025-03-30T21:00:00Z',
      participantCount: 28,
      totalCompletedKhatms: 34,
      averagePartialPercent: 62.4,
      topRankings: [],
    },
    createdAt: '2025-02-15T08:00:00Z',
    updatedAt: '2025-04-02T10:00:00Z',
  },
];

function loadCompetitions(): CompetitionConfig[] {
  const saved = readStorage<CompetitionConfig[] | null>(COMPETITIONS_KEY, null);
  return saved ? saved.map((c) => ({ ...c })) : INITIAL_COMPETITIONS.map((c) => ({ ...c }));
}

function saveCompetitions(list: CompetitionConfig[]): void {
  writeStorage(COMPETITIONS_KEY, list);
}

function loadAuditLogs(): CompetitionAuditLog[] {
  return readStorage<CompetitionAuditLog[]>(COMPETITION_AUDIT_KEY, []);
}

function appendAudit(entry: Omit<CompetitionAuditLog, 'id' | 'timestamp'>): void {
  const logs = loadAuditLogs();
  const next: CompetitionAuditLog = {
    ...entry,
    id: `CAUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: new Date().toISOString(),
  };
  writeStorage(COMPETITION_AUDIT_KEY, [next, ...logs]);
}

function assertAdmin(actor: CompetitionActor): void {
  if (actor.actorRole !== 'admin' && actor.actorRole !== 'super_admin') {
    throw new Error('Unauthorized: Only administrators may manage competitions.');
  }
}

function summarize(c: CompetitionConfig): string {
  return `${c.name} (${c.year}) · ${c.startDate}→${c.endDate} · Status: ${c.status} · Target: ${c.individualKhatmTarget} Khatm(s) · Mode: ${c.participationMode}`;
}

export const competitionManagementService = {
  async listCompetitions(): Promise<CompetitionConfig[]> {
    return loadCompetitions().sort((a, b) => b.year - a.year || b.createdAt.localeCompare(a.createdAt));
  },

  async getCompetitionById(id: string): Promise<CompetitionConfig | null> {
    return loadCompetitions().find((c) => c.id === id) ?? null;
  },

  async listAuditLogs(competitionId?: string): Promise<CompetitionAuditLog[]> {
    const logs = loadAuditLogs();
    const filtered = competitionId ? logs.filter((l) => l.competitionId === competitionId) : logs;
    return [...filtered].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  },

  async createCompetition(
    input: CreateCompetitionInput,
    actor: CompetitionActor,
  ): Promise<CompetitionConfig> {
    assertAdmin(actor);

    const name = input.name.trim();
    if (!name) throw new Error('Competition name is required.');
    if (!input.startDate || !input.endDate) {
      throw new Error('Start date and end date are required.');
    }
    if (input.endDate < input.startDate) {
      throw new Error('End date must be on or after the start date.');
    }
    if (!Number.isInteger(input.individualKhatmTarget) || input.individualKhatmTarget < 1) {
      throw new Error('Individual Khatm target must be at least 1.');
    }
    if (input.groupKhatmTarget !== undefined && input.groupKhatmTarget < 1) {
      throw new Error('Group Khatm target must be at least 1.');
    }

    const now = new Date().toISOString();
    const created: CompetitionConfig = {
      id: `comp-${input.year}-${Date.now().toString(36)}`,
      name,
      description: input.description.trim(),
      year: input.year,
      startDate: input.startDate,
      endDate: input.endDate,
      timeZone: input.timeZone.trim() || 'Asia/Kolkata',
      status: input.status ?? 'draft',
      participationMode: input.participationMode,
      selectedGroupNames: input.selectedGroupNames ?? [],
      selectedStudentIds: input.selectedStudentIds ?? [],
      individualKhatmTarget: input.individualKhatmTarget,
      groupKhatmTarget: input.groupKhatmTarget,
      participationTargetPercent: input.participationTargetPercent,
      rules:
        input.rules?.trim() ||
        'Strict sequential Quran order (Surah 1:1 → Surah 114:6). Primary ranking by completed Khatms.',
      createdAt: now,
      updatedAt: now,
    };

    const list = loadCompetitions();
    saveCompetitions([created, ...list]);

    appendAudit({
      competitionId: created.id,
      competitionName: created.name,
      action: 'created',
      newSummary: summarize(created),
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: 'Competition created.',
    });

    return created;
  },

  async updateCompetition(
    id: string,
    input: UpdateCompetitionInput,
    actor: CompetitionActor,
  ): Promise<CompetitionConfig> {
    assertAdmin(actor);

    const list = loadCompetitions();
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Competition not found: ${id}`);

    const existing = list[idx];
    if (existing.status === 'completed' || existing.status === 'archived') {
      throw new Error(
        `Cannot modify a ${existing.status} competition. Historical records are preserved as read-only.`,
      );
    }

    const nextStart = input.startDate ?? existing.startDate;
    const nextEnd = input.endDate ?? existing.endDate;
    if (nextEnd < nextStart) {
      throw new Error('End date must be on or after the start date.');
    }

    const nextTarget = input.individualKhatmTarget ?? existing.individualKhatmTarget;
    if (!Number.isInteger(nextTarget) || nextTarget < 1) {
      throw new Error('Individual Khatm target must be at least 1.');
    }

    const updated: CompetitionConfig = {
      ...existing,
      name: input.name?.trim() || existing.name,
      description: input.description !== undefined ? input.description.trim() : existing.description,
      year: input.year ?? existing.year,
      startDate: nextStart,
      endDate: nextEnd,
      timeZone: input.timeZone?.trim() || existing.timeZone,
      participationMode: input.participationMode ?? existing.participationMode,
      selectedGroupNames: input.selectedGroupNames ?? existing.selectedGroupNames,
      selectedStudentIds: input.selectedStudentIds ?? existing.selectedStudentIds,
      individualKhatmTarget: nextTarget,
      groupKhatmTarget:
        input.groupKhatmTarget !== undefined ? input.groupKhatmTarget : existing.groupKhatmTarget,
      participationTargetPercent:
        input.participationTargetPercent !== undefined
          ? input.participationTargetPercent
          : existing.participationTargetPercent,
      rules: input.rules !== undefined ? input.rules.trim() : existing.rules,
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    saveCompetitions(list);

    appendAudit({
      competitionId: updated.id,
      competitionName: updated.name,
      action: 'updated',
      previousSummary: summarize(existing),
      newSummary: summarize(updated),
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: input.reason?.trim() || 'Competition configuration updated.',
    });

    return updated;
  },

  async transitionStatus(
    id: string,
    targetStatus: CompetitionLifecycleStatus,
    actor: CompetitionActor,
    context?: {
      reason?: string;
      allStudents?: UserAccount[];
      allRecords?: RecitationRecord[];
    },
  ): Promise<CompetitionConfig> {
    assertAdmin(actor);

    const list = loadCompetitions();
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Competition not found: ${id}`);

    const existing = list[idx];
    const allowed = VALID_STATUS_TRANSITIONS[existing.status];
    if (!allowed.includes(targetStatus)) {
      throw new Error(
        `Invalid status transition: cannot move from "${existing.status}" to "${targetStatus}".`,
      );
    }

    // Prevent conflicting active competitions
    if (targetStatus === 'active') {
      const otherActive = list.find((c) => c.id !== id && c.status === 'active');
      if (otherActive) {
        throw new Error(
          `Cannot activate while "${otherActive.name}" is already active. Pause or complete it first.`,
        );
      }
    }

    let finalResultsSnapshot = existing.finalResultsSnapshot;
    if (targetStatus === 'completed' && !finalResultsSnapshot) {
      const metrics = computeCompetitionMetrics(
        existing,
        context?.allStudents ?? [],
        context?.allRecords ?? [],
      );
      finalResultsSnapshot = buildFinalSnapshot(metrics);
    }

    const updated: CompetitionConfig = {
      ...existing,
      status: targetStatus,
      finalResultsSnapshot,
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    saveCompetitions(list);

    appendAudit({
      competitionId: updated.id,
      competitionName: updated.name,
      action: 'status_changed',
      previousSummary: summarize(existing),
      newSummary: summarize(updated),
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: context?.reason?.trim() || `Status changed from ${existing.status} to ${targetStatus}.`,
    });

    return updated;
  },
};
