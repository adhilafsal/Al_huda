import { readStorage, writeStorage } from '../../../services/storage';
import type { UserAccount } from '../../../types';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type { CompetitionActor, CompetitionConfig } from '../types/competition';
import {
  UNIQUE_POSITION_CATEGORIES,
  type CompetitionRulesConfig,
  type CreatePrizeInput,
  type FinalizedCompetitionResults,
  type PrizeAndRulesAuditLog,
  type PrizeTier,
  type SpecialRecognitionAssignment,
  type TieResolutionRecord,
  type UpdatePrizeInput,
} from '../types/prize';
import { calculateWinners } from '../utils/winnerEngine';

const PRIZES_KEY = 'competition_prizes_v1';
const RULES_KEY = 'competition_rules_v1';
const TIE_RESOLUTIONS_KEY = 'competition_tie_resolutions_v1';
const FINALIZED_RESULTS_KEY = 'competition_finalized_results_v1';
const PRIZE_AUDIT_KEY = 'competition_prize_audit_v1';

/**
 * Default seed prize structure for the active 2026 competition.
 * Intentionally omits hardcoded monetary amounts.
 */
export const INITIAL_PRIZES: PrizeTier[] = [
  {
    id: 'prize-dh-2026-1',
    competitionId: 'comp-dh-2026',
    name: 'First Prize',
    position: 1,
    winnerCategory: 'overall_champion',
    description: 'Awarded to the student completing the highest number of sequential Quran Khatms.',
    prizeType: 'trophy',
    eligibilityRequirements: 'Active Darul Hasanath student in good standing.',
    isSpecialRecognition: false,
    isActive: true,
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'prize-dh-2026-2',
    competitionId: 'comp-dh-2026',
    name: 'Second Prize',
    position: 2,
    winnerCategory: 'second_position',
    description: 'Awarded to the second-ranked sequential Khatm achiever.',
    prizeType: 'certificate',
    eligibilityRequirements: 'Active Darul Hasanath student in good standing.',
    isSpecialRecognition: false,
    isActive: true,
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'prize-dh-2026-3',
    competitionId: 'comp-dh-2026',
    name: 'Third Prize',
    position: 3,
    winnerCategory: 'third_position',
    description: 'Awarded to the third-ranked sequential Khatm achiever.',
    prizeType: 'certificate',
    eligibilityRequirements: 'Active Darul Hasanath student in good standing.',
    isSpecialRecognition: false,
    isActive: true,
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'prize-dh-2026-sr1',
    competitionId: 'comp-dh-2026',
    name: 'Consistency Recognition Award',
    position: 4,
    winnerCategory: 'special_recognition',
    description:
      'Optional special recognition for dedicated daily participation. Does not alter official ranking.',
    prizeType: 'special_recognition',
    eligibilityRequirements: 'Nominated by administrators based on verified session consistency.',
    isSpecialRecognition: true,
    isActive: true,
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  },
];

function defaultRulesFor(competitionId: string): CompetitionRulesConfig {
  return {
    competitionId,
    tieBreakPolicy: 'khatm_then_partial_shared',
    prizeEligibilityRule: 'Must be an eligible active student enrolled in Darul Hasanath.',
    requireMinCompletedKhatmsForPrize: 1,
    finalizationConditions:
      'All competition dates elapsed, flagged anomalies reviewed, and any ties handled per selected policy.',
    allowSpecialRecognition: true,
    rulesNotes:
      'Strict sequential order (Surah 1:1 → Surah 114:6) applies universally. Partial Khatms never count as completed Khatms.',
    updatedAt: '2026-12-01T08:00:00Z',
  };
}

function loadPrizes(): PrizeTier[] {
  const saved = readStorage<PrizeTier[] | null>(PRIZES_KEY, null);
  return saved ? saved.map((p) => ({ ...p })) : INITIAL_PRIZES.map((p) => ({ ...p }));
}

function savePrizes(list: PrizeTier[]): void {
  writeStorage(PRIZES_KEY, list);
}

function loadRulesMap(): Record<string, CompetitionRulesConfig> {
  return readStorage<Record<string, CompetitionRulesConfig>>(RULES_KEY, {});
}

function saveRulesMap(map: Record<string, CompetitionRulesConfig>): void {
  writeStorage(RULES_KEY, map);
}

function loadTieResolutions(): TieResolutionRecord[] {
  return readStorage<TieResolutionRecord[]>(TIE_RESOLUTIONS_KEY, []);
}

function saveTieResolutions(list: TieResolutionRecord[]): void {
  writeStorage(TIE_RESOLUTIONS_KEY, list);
}

function loadFinalizedMap(): Record<string, FinalizedCompetitionResults> {
  return readStorage<Record<string, FinalizedCompetitionResults>>(FINALIZED_RESULTS_KEY, {});
}

function saveFinalizedMap(map: Record<string, FinalizedCompetitionResults>): void {
  writeStorage(FINALIZED_RESULTS_KEY, map);
}

function loadAuditLogs(): PrizeAndRulesAuditLog[] {
  return readStorage<PrizeAndRulesAuditLog[]>(PRIZE_AUDIT_KEY, []);
}

function appendAudit(entry: Omit<PrizeAndRulesAuditLog, 'id' | 'timestamp'>): void {
  const logs = loadAuditLogs();
  const next: PrizeAndRulesAuditLog = {
    ...entry,
    id: `PAUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: new Date().toISOString(),
  };
  writeStorage(PRIZE_AUDIT_KEY, [next, ...logs]);
}

function assertAdmin(actor: CompetitionActor): void {
  if (actor.actorRole !== 'admin' && actor.actorRole !== 'super_admin') {
    throw new Error('Unauthorized: Only administrators may manage prizes, rules, and results.');
  }
}

function validateNoDuplicatePrize(
  existing: PrizeTier[],
  candidate: {
    id?: string;
    competitionId: string;
    name: string;
    position: number;
    winnerCategory: PrizeTier['winnerCategory'];
    isSpecialRecognition: boolean;
    isActive: boolean;
  },
): void {
  const siblings = existing.filter(
    (p) => p.competitionId === candidate.competitionId && p.id !== candidate.id,
  );

  if (siblings.some((p) => p.name.trim().toLowerCase() === candidate.name.trim().toLowerCase())) {
    throw new Error(`A prize named "${candidate.name.trim()}" already exists for this competition.`);
  }

  if (!candidate.isSpecialRecognition && candidate.isActive) {
    const posConflict = siblings.find(
      (p) => !p.isSpecialRecognition && p.isActive && p.position === candidate.position,
    );
    if (posConflict) {
      throw new Error(
        `Position #${candidate.position} is already assigned to "${posConflict.name}".`,
      );
    }

    if (UNIQUE_POSITION_CATEGORIES.includes(candidate.winnerCategory)) {
      const catConflict = siblings.find(
        (p) => p.isActive && p.winnerCategory === candidate.winnerCategory,
      );
      if (catConflict) {
        throw new Error(
          `Winner category "${candidate.winnerCategory}" is already assigned to "${catConflict.name}".`,
        );
      }
    }
  }
}

export const prizeAndRulesService = {
  async listPrizes(competitionId?: string): Promise<PrizeTier[]> {
    const list = loadPrizes();
    const filtered = competitionId ? list.filter((p) => p.competitionId === competitionId) : list;
    return filtered.sort((a, b) => {
      if (a.isSpecialRecognition !== b.isSpecialRecognition) {
        return a.isSpecialRecognition ? 1 : -1;
      }
      return a.position - b.position;
    });
  },

  async createPrize(input: CreatePrizeInput, actor: CompetitionActor): Promise<PrizeTier> {
    assertAdmin(actor);

    const finalized = loadFinalizedMap();
    if (finalized[input.competitionId]) {
      throw new Error(
        'Cannot add prizes after competition results are finalized. Use an authorized correction.',
      );
    }

    const name = input.name.trim();
    if (!name) throw new Error('Prize name is required.');
    if (!Number.isInteger(input.position) || input.position < 1) {
      throw new Error('Prize position must be a whole number of at least 1.');
    }

    const isSpecial =
      input.isSpecialRecognition ?? input.winnerCategory === 'special_recognition';
    const isActive = input.isActive ?? true;

    const all = loadPrizes();
    validateNoDuplicatePrize(all, {
      competitionId: input.competitionId,
      name,
      position: input.position,
      winnerCategory: input.winnerCategory,
      isSpecialRecognition: isSpecial,
      isActive,
    });

    const now = new Date().toISOString();
    const created: PrizeTier = {
      id: `prize-${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`,
      competitionId: input.competitionId,
      name,
      position: input.position,
      winnerCategory: input.winnerCategory,
      description: input.description.trim(),
      prizeType: input.prizeType,
      prizeValue: input.prizeValue?.trim() || undefined,
      eligibilityRequirements:
        input.eligibilityRequirements?.trim() || 'Active Darul Hasanath student in good standing.',
      isSpecialRecognition: isSpecial,
      isActive,
      createdAt: now,
      updatedAt: now,
    };

    savePrizes([...all, created]);
    appendAudit({
      competitionId: created.competitionId,
      action: 'prize_created',
      targetName: created.name,
      newValues: `Pos #${created.position} · ${created.prizeType} · ${created.winnerCategory}${created.prizeValue ? ` · ${created.prizeValue}` : ''}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return created;
  },

  async updatePrize(
    id: string,
    input: UpdatePrizeInput,
    actor: CompetitionActor,
  ): Promise<PrizeTier> {
    assertAdmin(actor);

    const all = loadPrizes();
    const idx = all.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Prize not found: ${id}`);

    const existing = all[idx];
    const finalized = loadFinalizedMap();
    if (finalized[existing.competitionId]) {
      throw new Error('Cannot modify prizes after competition results are finalized.');
    }

    const nextName = input.name !== undefined ? input.name.trim() : existing.name;
    if (!nextName) throw new Error('Prize name is required.');

    const nextPosition = input.position ?? existing.position;
    if (!Number.isInteger(nextPosition) || nextPosition < 1) {
      throw new Error('Prize position must be a whole number of at least 1.');
    }

    const nextCategory = input.winnerCategory ?? existing.winnerCategory;
    const nextSpecial =
      input.isSpecialRecognition !== undefined
        ? input.isSpecialRecognition
        : nextCategory === 'special_recognition'
          ? true
          : existing.isSpecialRecognition;
    const nextActive = input.isActive ?? existing.isActive;

    validateNoDuplicatePrize(all, {
      id: existing.id,
      competitionId: existing.competitionId,
      name: nextName,
      position: nextPosition,
      winnerCategory: nextCategory,
      isSpecialRecognition: nextSpecial,
      isActive: nextActive,
    });

    const updated: PrizeTier = {
      ...existing,
      name: nextName,
      position: nextPosition,
      winnerCategory: nextCategory,
      description: input.description !== undefined ? input.description.trim() : existing.description,
      prizeType: input.prizeType ?? existing.prizeType,
      prizeValue:
        input.prizeValue !== undefined ? input.prizeValue.trim() || undefined : existing.prizeValue,
      eligibilityRequirements:
        input.eligibilityRequirements !== undefined
          ? input.eligibilityRequirements.trim()
          : existing.eligibilityRequirements,
      isSpecialRecognition: nextSpecial,
      isActive: nextActive,
      updatedAt: new Date().toISOString(),
    };

    all[idx] = updated;
    savePrizes(all);
    appendAudit({
      competitionId: updated.competitionId,
      action: 'prize_updated',
      targetName: updated.name,
      previousValues: `${existing.name} · Pos #${existing.position} · ${existing.prizeType}`,
      newValues: `${updated.name} · Pos #${updated.position} · ${updated.prizeType}${updated.prizeValue ? ` · ${updated.prizeValue}` : ''}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return updated;
  },

  async deletePrize(id: string, actor: CompetitionActor): Promise<void> {
    assertAdmin(actor);

    const all = loadPrizes();
    const target = all.find((p) => p.id === id);
    if (!target) throw new Error(`Prize not found: ${id}`);

    const finalized = loadFinalizedMap();
    if (finalized[target.competitionId]) {
      throw new Error('Cannot delete prizes after competition results are finalized.');
    }

    savePrizes(all.filter((p) => p.id !== id));
    appendAudit({
      competitionId: target.competitionId,
      action: 'prize_deleted',
      targetName: target.name,
      previousValues: `Pos #${target.position} · ${target.prizeType}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });
  },

  async togglePrizeActive(
    id: string,
    isActive: boolean,
    actor: CompetitionActor,
  ): Promise<PrizeTier> {
    assertAdmin(actor);

    const all = loadPrizes();
    const idx = all.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Prize not found: ${id}`);

    const existing = all[idx];
    const finalized = loadFinalizedMap();
    if (finalized[existing.competitionId]) {
      throw new Error('Cannot toggle prizes after competition results are finalized.');
    }

    if (isActive) {
      validateNoDuplicatePrize(all, {
        id: existing.id,
        competitionId: existing.competitionId,
        name: existing.name,
        position: existing.position,
        winnerCategory: existing.winnerCategory,
        isSpecialRecognition: existing.isSpecialRecognition,
        isActive: true,
      });
    }

    const updated: PrizeTier = {
      ...existing,
      isActive,
      updatedAt: new Date().toISOString(),
    };
    all[idx] = updated;
    savePrizes(all);

    appendAudit({
      competitionId: updated.competitionId,
      action: 'prize_toggled',
      targetName: updated.name,
      previousValues: existing.isActive ? 'active' : 'inactive',
      newValues: isActive ? 'active' : 'inactive',
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return updated;
  },

  async reorderPrizes(
    competitionId: string,
    orderedPrizeIds: string[],
    actor: CompetitionActor,
  ): Promise<PrizeTier[]> {
    assertAdmin(actor);

    const finalized = loadFinalizedMap();
    if (finalized[competitionId]) {
      throw new Error('Cannot reorder prizes after competition results are finalized.');
    }

    const all = loadPrizes();
    const positionMap = new Map<string, number>();
    orderedPrizeIds.forEach((pid, index) => positionMap.set(pid, index + 1));

    const updatedAll = all.map((p) => {
      if (p.competitionId !== competitionId || !positionMap.has(p.id)) return p;
      return {
        ...p,
        position: positionMap.get(p.id)!,
        updatedAt: new Date().toISOString(),
      };
    });

    savePrizes(updatedAll);
    appendAudit({
      competitionId,
      action: 'prize_reordered',
      targetName: 'Ranking prize order',
      newValues: orderedPrizeIds.join(' → '),
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return updatedAll
      .filter((p) => p.competitionId === competitionId)
      .sort((a, b) => {
        if (a.isSpecialRecognition !== b.isSpecialRecognition) {
          return a.isSpecialRecognition ? 1 : -1;
        }
        return a.position - b.position;
      });
  },

  async assignPrizeToCompetition(
    prizeId: string,
    targetCompetitionId: string,
    actor: CompetitionActor,
  ): Promise<PrizeTier> {
    assertAdmin(actor);

    const finalized = loadFinalizedMap();
    if (finalized[targetCompetitionId]) {
      throw new Error('Cannot assign prizes to a finalized competition.');
    }

    const all = loadPrizes();
    const idx = all.findIndex((p) => p.id === prizeId);
    if (idx === -1) throw new Error(`Prize not found: ${prizeId}`);

    const existing = all[idx];
    if (finalized[existing.competitionId]) {
      throw new Error('Cannot move a prize from a finalized competition.');
    }

    validateNoDuplicatePrize(all, {
      id: existing.id,
      competitionId: targetCompetitionId,
      name: existing.name,
      position: existing.position,
      winnerCategory: existing.winnerCategory,
      isSpecialRecognition: existing.isSpecialRecognition,
      isActive: existing.isActive,
    });

    const updated: PrizeTier = {
      ...existing,
      competitionId: targetCompetitionId,
      updatedAt: new Date().toISOString(),
    };
    all[idx] = updated;
    savePrizes(all);

    appendAudit({
      competitionId: targetCompetitionId,
      action: 'prize_reassigned',
      targetName: updated.name,
      previousValues: existing.competitionId,
      newValues: targetCompetitionId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return updated;
  },

  async getRulesConfig(competitionId: string): Promise<CompetitionRulesConfig> {
    const map = loadRulesMap();
    return map[competitionId] ?? defaultRulesFor(competitionId);
  },

  async saveRulesConfig(
    competitionId: string,
    patch: Omit<CompetitionRulesConfig, 'competitionId' | 'updatedAt'>,
    actor: CompetitionActor,
  ): Promise<CompetitionRulesConfig> {
    assertAdmin(actor);

    if (
      patch.requireMinCompletedKhatmsForPrize !== undefined &&
      (!Number.isInteger(patch.requireMinCompletedKhatmsForPrize) ||
        patch.requireMinCompletedKhatmsForPrize < 0)
    ) {
      throw new Error('Minimum completed Khatms requirement must be 0 or greater.');
    }

    const map = loadRulesMap();
    const previous = map[competitionId] ?? defaultRulesFor(competitionId);
    const updated: CompetitionRulesConfig = {
      ...patch,
      competitionId,
      prizeEligibilityRule: patch.prizeEligibilityRule.trim() || previous.prizeEligibilityRule,
      finalizationConditions:
        patch.finalizationConditions.trim() || previous.finalizationConditions,
      updatedAt: new Date().toISOString(),
    };

    map[competitionId] = updated;
    saveRulesMap(map);

    appendAudit({
      competitionId,
      action: 'rules_updated',
      targetName: 'Competition Rules & Tie-Breaking Policy',
      previousValues: `Policy: ${previous.tieBreakPolicy} · MinKhatms: ${previous.requireMinCompletedKhatmsForPrize ?? 0}`,
      newValues: `Policy: ${updated.tieBreakPolicy} · MinKhatms: ${updated.requireMinCompletedKhatmsForPrize ?? 0}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return updated;
  },

  async listTieResolutions(competitionId: string): Promise<TieResolutionRecord[]> {
    return loadTieResolutions().filter((r) => r.competitionId === competitionId);
  },

  async saveTieResolution(
    input: {
      competitionId: string;
      tieKey: string;
      orderedStudentIds: string[];
      useSharedPosition: boolean;
      note: string;
    },
    actor: CompetitionActor,
  ): Promise<TieResolutionRecord> {
    assertAdmin(actor);

    const finalized = loadFinalizedMap();
    if (finalized[input.competitionId]) {
      throw new Error('Cannot alter tie resolutions after results are finalized.');
    }

    if (!input.useSharedPosition && !input.note.trim()) {
      throw new Error('A documented justification note is required for manual tie resolution.');
    }

    const all = loadTieResolutions();
    const existing = all.find(
      (r) => r.competitionId === input.competitionId && r.tieKey === input.tieKey,
    );

    const record: TieResolutionRecord = {
      competitionId: input.competitionId,
      tieKey: input.tieKey,
      orderedStudentIds: [...input.orderedStudentIds],
      useSharedPosition: input.useSharedPosition,
      note: input.note.trim() || (input.useSharedPosition ? 'Retained shared position.' : ''),
      resolvedByActorId: actor.actorId,
      resolvedByActorName: actor.actorName,
      resolvedAt: new Date().toISOString(),
    };

    const nextList = all.filter(
      (r) => !(r.competitionId === input.competitionId && r.tieKey === input.tieKey),
    );
    nextList.push(record);
    saveTieResolutions(nextList);

    appendAudit({
      competitionId: input.competitionId,
      action: 'tie_resolved',
      targetName: `Tie ${input.tieKey}`,
      previousValues: existing
        ? existing.useSharedPosition
          ? 'shared position'
          : `order: ${existing.orderedStudentIds.join(', ')}`
        : 'unresolved',
      newValues: input.useSharedPosition
        ? `shared position (${record.note})`
        : `order: ${record.orderedStudentIds.join(', ')} (${record.note})`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return record;
  },

  async getFinalizedResults(competitionId: string): Promise<FinalizedCompetitionResults | null> {
    const map = loadFinalizedMap();
    return map[competitionId] ?? null;
  },

  async finalizeResults(params: {
    competition: CompetitionConfig;
    allStudents: UserAccount[];
    allRecords: RecitationRecord[];
    specialRecognitionAwards?: SpecialRecognitionAssignment[];
    engine?: QuranMetadataEngine;
    actor: CompetitionActor;
  }): Promise<FinalizedCompetitionResults> {
    const { competition, allStudents, allRecords, specialRecognitionAwards, engine, actor } = params;
    assertAdmin(actor);

    const map = loadFinalizedMap();
    if (map[competition.id]) {
      throw new Error(
        'Results for this competition are already finalized. Use authorized correction instead.',
      );
    }

    const [rules, prizes, tieResolutions] = await Promise.all([
      this.getRulesConfig(competition.id),
      this.listPrizes(competition.id),
      this.listTieResolutions(competition.id),
    ]);

    const calc = calculateWinners({
      competition,
      rules,
      prizes,
      tieResolutions,
      allStudents,
      allRecords,
      engine,
    });

    if (rules.tieBreakPolicy === 'khatm_then_partial_admin_review' && calc.unresolvedTiesCount > 0) {
      throw new Error(
        `Cannot finalize: ${calc.unresolvedTiesCount} tie group(s) require administrator review under the configured policy.`,
      );
    }

    const finalized: FinalizedCompetitionResults = {
      competitionId: competition.id,
      competitionName: competition.name,
      tieBreakPolicy: rules.tieBreakPolicy,
      finalizedAt: new Date().toISOString(),
      finalizedByActorId: actor.actorId,
      finalizedByActorName: actor.actorName,
      publishedInAdmin: true,
      correctionCount: 0,
      participantCount: calc.participantCount,
      totalCompletedKhatms: calc.totalCompletedKhatms,
      unresolvedTiesCount: calc.unresolvedTiesCount,
      winners: calc.winners,
      specialRecognitionAwards: specialRecognitionAwards ?? [],
    };

    map[competition.id] = finalized;
    saveFinalizedMap(map);

    appendAudit({
      competitionId: competition.id,
      action: 'results_finalized',
      targetName: competition.name,
      newValues: `Finalized ${calc.winners.length} participant(s), ${calc.totalCompletedKhatms} total Khatms, policy: ${rules.tieBreakPolicy}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
    });

    return finalized;
  },

  async correctFinalizedResults(params: {
    competitionId: string;
    reason: string;
    specialRecognitionAwards?: SpecialRecognitionAssignment[];
    updatedWinners?: FinalizedCompetitionResults['winners'];
    actor: CompetitionActor;
  }): Promise<FinalizedCompetitionResults> {
    assertAdmin(params.actor);

    const reason = params.reason.trim();
    if (!reason) {
      throw new Error('A documented reason is required for any post-finalization correction.');
    }

    const map = loadFinalizedMap();
    const existing = map[params.competitionId];
    if (!existing) {
      throw new Error('Competition results have not been finalized yet.');
    }

    const corrected: FinalizedCompetitionResults = {
      ...existing,
      winners: params.updatedWinners ?? existing.winners,
      specialRecognitionAwards:
        params.specialRecognitionAwards ?? existing.specialRecognitionAwards,
      correctionCount: existing.correctionCount + 1,
      lastCorrectionNote: reason,
      lastCorrectedAt: new Date().toISOString(),
    };

    map[params.competitionId] = corrected;
    saveFinalizedMap(map);

    appendAudit({
      competitionId: params.competitionId,
      action: 'results_corrected',
      targetName: existing.competitionName,
      previousValues: `Correction #${existing.correctionCount}`,
      newValues: `Correction #${corrected.correctionCount} — Reason: ${reason}`,
      actorId: params.actor.actorId,
      actorName: params.actor.actorName,
      actorRole: params.actor.actorRole,
    });

    return corrected;
  },

  async listAuditLogs(competitionId?: string): Promise<PrizeAndRulesAuditLog[]> {
    const logs = loadAuditLogs();
    const filtered = competitionId ? logs.filter((l) => l.competitionId === competitionId) : logs;
    return [...filtered].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  },
};
