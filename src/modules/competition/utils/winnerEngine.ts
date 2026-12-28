import type { UserAccount } from '../../../types';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type { CompetitionConfig } from '../types/competition';
import {
  TIE_BREAK_POLICY_LABELS,
  type CalculatedWinnerRow,
  type CompetitionRulesConfig,
  type PrizeTier,
  type TieGroup,
  type TieResolutionRecord,
} from '../types/prize';
import { computeCompetitionMetrics } from './competitionMetrics';

export interface WinnerCalculationResult {
  participantCount: number;
  totalCompletedKhatms: number;
  winners: CalculatedWinnerRow[];
  tieGroups: TieGroup[];
  unresolvedTiesCount: number;
}

/**
 * Computes official competition winners strictly from Phase 5 sequential Khatms
 * via Phase 6.4's `computeCompetitionMetrics()`.
 *
 * Guarantees:
 * - Completed sequential Khatms are always the primary ranking metric.
 * - Partial Khatm progress never counts as an additional completed Khatm.
 * - Students with identical results never silently receive different ranks.
 * - Special recognition awards never alter the official ranking.
 */
export function calculateWinners(params: {
  competition: CompetitionConfig;
  rules: CompetitionRulesConfig;
  prizes: PrizeTier[];
  tieResolutions: TieResolutionRecord[];
  allStudents: UserAccount[];
  allRecords: RecitationRecord[];
  engine?: QuranMetadataEngine;
}): WinnerCalculationResult {
  const { competition, rules, prizes, tieResolutions, allStudents, allRecords, engine } = params;

  // Reuse the single source of truth from Phase 6.4 / Phase 5
  const metrics = computeCompetitionMetrics(competition, allStudents, allRecords, engine);

  const policy = rules.tieBreakPolicy;
  const resolutionByKey = new Map(tieResolutions.map((r) => [r.tieKey, r]));

  // Active ranking prizes only — special recognition NEVER alters official ranking
  const activeRankingPrizes = prizes
    .filter((p) => p.isActive && !p.isSpecialRecognition)
    .sort((a, b) => a.position - b.position);

  const minKhatmsForPrize = rules.requireMinCompletedKhatmsForPrize ?? 0;

  // Build tie buckets preserving primary & secondary sort order
  const usePartialForRanking = policy !== 'khatm_only_shared';

  const getScoreKey = (khatms: number, partialAyahs: number) =>
    usePartialForRanking ? `k-${khatms}-p-${partialAyahs}` : `k-${khatms}`;

  interface Bucket {
    scoreKey: string;
    completedKhatms: number;
    partialAyahs: number;
    rows: typeof metrics.leaderboard;
  }

  const buckets: Bucket[] = [];
  for (const row of metrics.leaderboard) {
    const scoreKey = getScoreKey(row.completedKhatms, row.partialAyahs);
    const prev = buckets[buckets.length - 1];
    if (prev && prev.scoreKey === scoreKey) {
      prev.rows.push(row);
    } else {
      buckets.push({
        scoreKey,
        completedKhatms: row.completedKhatms,
        partialAyahs: row.partialAyahs,
        rows: [row],
      });
    }
  }

  const winners: CalculatedWinnerRow[] = [];
  const tieGroups: TieGroup[] = [];
  let cursorRank = 1;

  for (const bucket of buckets) {
    const isTied = bucket.rows.length > 1;
    const tieKey = isTied ? `rank-${cursorRank}-${bucket.scoreKey}` : undefined;
    const resolution = tieKey ? resolutionByKey.get(tieKey) : undefined;

    if (isTied && tieKey) {
      const hasValidOrder =
        resolution &&
        !resolution.useSharedPosition &&
        resolution.orderedStudentIds.length === bucket.rows.length &&
        bucket.rows.every((r) => resolution.orderedStudentIds.includes(r.student.id));

      const isResolved =
        Boolean(resolution) &&
        (Boolean(resolution?.useSharedPosition) || Boolean(hasValidOrder));

      tieGroups.push({
        tieKey,
        sharedRank: cursorRank,
        completedKhatms: bucket.completedKhatms,
        partialAyahs: bucket.partialAyahs,
        studentIds: bucket.rows.map((r) => r.student.id),
        studentNames: bucket.rows.map((r) => r.student.fullName),
        isResolved,
        useSharedPosition: resolution ? resolution.useSharedPosition : policy !== 'khatm_then_partial_admin_review',
        resolutionOrder: hasValidOrder ? resolution?.orderedStudentIds : undefined,
        resolutionNote: resolution?.note,
      });

      if (hasValidOrder && resolution) {
        // Explicit administrator-reviewed tie resolution
        const rowMap = new Map(bucket.rows.map((r) => [r.student.id, r]));
        resolution.orderedStudentIds.forEach((sid, idx) => {
          const item = rowMap.get(sid);
          if (!item) return;
          const displayRank = cursorRank + idx;
          const eligibleForPrize = item.completedKhatms >= minKhatmsForPrize;
          const matchingPrize = eligibleForPrize
            ? activeRankingPrizes.find((p) => p.position === displayRank)
            : undefined;
          winners.push({
            displayRank,
            isTied: true,
            tieKey,
            studentId: item.student.id,
            studentName: item.student.fullName,
            username: item.student.username,
            groupName: item.student.groupName || 'Unassigned',
            completedKhatms: item.completedKhatms,
            partialAyahs: item.partialAyahs,
            partialPercent: item.partialPercent,
            eligibleForPrize,
            ineligibilityReason: eligibleForPrize
              ? undefined
              : `Requires at least ${minKhatmsForPrize} completed Khatm(s)`,
            assignedPrize: matchingPrize
              ? {
                  id: matchingPrize.id,
                  name: matchingPrize.name,
                  prizeType: matchingPrize.prizeType,
                  prizeValue: matchingPrize.prizeValue,
                  winnerCategory: matchingPrize.winnerCategory,
                }
              : undefined,
          });
        });
      } else {
        // Shared position: NEVER silently assign different ranks to identical results
        const sharedPrize = activeRankingPrizes.find((p) => p.position === cursorRank);
        for (const item of bucket.rows) {
          const eligibleForPrize = item.completedKhatms >= minKhatmsForPrize;
          winners.push({
            displayRank: cursorRank,
            isTied: true,
            tieKey,
            studentId: item.student.id,
            studentName: item.student.fullName,
            username: item.student.username,
            groupName: item.student.groupName || 'Unassigned',
            completedKhatms: item.completedKhatms,
            partialAyahs: item.partialAyahs,
            partialPercent: item.partialPercent,
            eligibleForPrize,
            ineligibilityReason: eligibleForPrize
              ? undefined
              : `Requires at least ${minKhatmsForPrize} completed Khatm(s)`,
            assignedPrize:
              eligibleForPrize && sharedPrize
                ? {
                    id: sharedPrize.id,
                    name: sharedPrize.name,
                    prizeType: sharedPrize.prizeType,
                    prizeValue: sharedPrize.prizeValue,
                    winnerCategory: sharedPrize.winnerCategory,
                  }
                : undefined,
          });
        }
      }
      cursorRank += bucket.rows.length;
    } else {
      const item = bucket.rows[0];
      const eligibleForPrize = item.completedKhatms >= minKhatmsForPrize;
      const matchingPrize = eligibleForPrize
        ? activeRankingPrizes.find((p) => p.position === cursorRank)
        : undefined;
      winners.push({
        displayRank: cursorRank,
        isTied: false,
        studentId: item.student.id,
        studentName: item.student.fullName,
        username: item.student.username,
        groupName: item.student.groupName || 'Unassigned',
        completedKhatms: item.completedKhatms,
        partialAyahs: item.partialAyahs,
        partialPercent: item.partialPercent,
        eligibleForPrize,
        ineligibilityReason: eligibleForPrize
          ? undefined
          : `Requires at least ${minKhatmsForPrize} completed Khatm(s)`,
        assignedPrize: matchingPrize
          ? {
              id: matchingPrize.id,
              name: matchingPrize.name,
              prizeType: matchingPrize.prizeType,
              prizeValue: matchingPrize.prizeValue,
              winnerCategory: matchingPrize.winnerCategory,
            }
          : undefined,
      });
      cursorRank += 1;
    }
  }

  const unresolvedTiesCount =
    policy === 'khatm_then_partial_admin_review'
      ? tieGroups.filter((t) => !t.isResolved).length
      : 0;

  return {
    participantCount: metrics.participantCount,
    totalCompletedKhatms: metrics.totalCompletedKhatms,
    winners,
    tieGroups,
    unresolvedTiesCount,
  };
}

export interface RulesSummaryItem {
  label: string;
  value: string;
}

export function buildPreActivationRulesSummary(
  competition: CompetitionConfig,
  rules: CompetitionRulesConfig,
  prizes: PrizeTier[],
): RulesSummaryItem[] {
  const activeRanking = prizes.filter((p) => p.isActive && !p.isSpecialRecognition).length;
  const activeSpecial = prizes.filter((p) => p.isActive && p.isSpecialRecognition).length;

  return [
    { label: 'Institution', value: 'Darul Hasanath' },
    { label: 'Competition Dates', value: `${competition.startDate} → ${competition.endDate} (${competition.timeZone})` },
    {
      label: 'Participation Eligibility',
      value:
        competition.participationMode === 'all_active'
          ? 'All active students'
          : competition.participationMode === 'selected_groups'
            ? `Selected groups (${competition.selectedGroupNames.join(', ') || 'none'})`
            : `Selected students (${competition.selectedStudentIds.length})`,
    },
    {
      label: 'Khatm Targets',
      value: `Individual: ${competition.individualKhatmTarget} Khatm(s)${
        competition.groupKhatmTarget ? ` · Group: ${competition.groupKhatmTarget} Khatm(s)` : ''
      }`,
    },
    { label: 'Primary Metric', value: 'Completed sequential Quran Khatms (Surah 1:1 → 114:6, 6,236 ayahs)' },
    { label: 'Tie-Breaking Policy', value: TIE_BREAK_POLICY_LABELS[rules.tieBreakPolicy] },
    {
      label: 'Prize Eligibility',
      value: `${rules.prizeEligibilityRule}${
        rules.requireMinCompletedKhatmsForPrize
          ? ` (Min ${rules.requireMinCompletedKhatmsForPrize} completed Khatm(s))`
          : ''
      }`,
    },
    {
      label: 'Active Prizes Configured',
      value: `${activeRanking} ranking prize(s) · ${activeSpecial} special recognition award(s)`,
    },
    { label: 'Result Finalization Conditions', value: rules.finalizationConditions },
  ];
}
