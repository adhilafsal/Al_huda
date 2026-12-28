import type { UserAccount } from '../../../types';
import { computeStudentSequentialProgress } from '../../progress/utils';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type {
  CompetitionComputedMetrics,
  CompetitionConfig,
  CompetitionFinalSnapshot,
  CompetitionGroupPerformanceRow,
  CompetitionLeaderboardRow,
} from '../types/competition';

export function getEligibleStudents(
  competition: CompetitionConfig,
  allStudents: UserAccount[],
): UserAccount[] {
  const activeStudents = allStudents.filter((s) => s.role === 'student' && s.status === 'active');

  if (competition.participationMode === 'selected_groups') {
    const allowedGroups = new Set(
      competition.selectedGroupNames.map((g) => g.trim().toLowerCase()),
    );
    return activeStudents.filter((s) => allowedGroups.has(s.groupName.trim().toLowerCase()));
  }

  if (competition.participationMode === 'selected_students') {
    const allowedIds = new Set(competition.selectedStudentIds);
    return activeStudents.filter((s) => allowedIds.has(s.id));
  }

  return activeStudents;
}

/**
 * Computes private administrator competition metrics using Phase 5's
 * strict sequential Khatm engine.
 *
 * Official ranking order:
 *   1. Completed sequential Khatms — DESC
 *   2. Partial current Khatm ayahs — DESC (secondary tie-breaker only)
 */
export function computeCompetitionMetrics(
  competition: CompetitionConfig,
  allStudents: UserAccount[],
  allRecords: RecitationRecord[],
  engine?: QuranMetadataEngine,
): CompetitionComputedMetrics {
  const eligible = getEligibleStudents(competition, allStudents);

  const rawRows = eligible.map((student) => {
    const progress = computeStudentSequentialProgress(student.id, allRecords, engine);
    return {
      student,
      progress,
      completedKhatms: progress.completedKhatms,
      partialAyahs: progress.currentKhatmAyahsCompleted,
      partialPercent: progress.currentKhatmPercentage,
      meetsIndividualTarget: progress.completedKhatms >= competition.individualKhatmTarget,
    };
  });

  rawRows.sort((a, b) => {
    if (b.completedKhatms !== a.completedKhatms) {
      return b.completedKhatms - a.completedKhatms;
    }
    return b.partialAyahs - a.partialAyahs;
  });

  const leaderboard: CompetitionLeaderboardRow[] = rawRows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));

  const totalCompletedKhatms = leaderboard.reduce((sum, r) => sum + r.completedKhatms, 0);
  const studentsMeetingTarget = leaderboard.filter((r) => r.meetsIndividualTarget).length;
  const averagePartialPercent =
    leaderboard.length > 0
      ? Number(
          (
            leaderboard.reduce((sum, r) => sum + r.partialPercent, 0) / leaderboard.length
          ).toFixed(1),
        )
      : 0;

  // Group performance aggregation
  const groupBuckets = new Map<string, CompetitionLeaderboardRow[]>();
  for (const row of leaderboard) {
    const gName = row.student.groupName.trim() || 'Unassigned';
    const list = groupBuckets.get(gName) ?? [];
    list.push(row);
    groupBuckets.set(gName, list);
  }

  const groupPerformance: CompetitionGroupPerformanceRow[] = Array.from(groupBuckets.entries())
    .map(([groupName, rows]) => {
      const gKhatms = rows.reduce((s, r) => s + r.completedKhatms, 0);
      const gPartialAyahs = rows.reduce((s, r) => s + r.partialAyahs, 0);
      const gAvgPct = Number(
        (rows.reduce((s, r) => s + r.partialPercent, 0) / rows.length).toFixed(1),
      );
      const target = competition.groupKhatmTarget;
      return {
        groupName,
        memberCount: rows.length,
        totalCompletedKhatms: gKhatms,
        combinedPartialAyahs: gPartialAyahs,
        averagePartialPercent: gAvgPct,
        groupTarget: target,
        targetProgressPercent:
          target && target > 0 ? Math.min(100, Math.round((gKhatms / target) * 100)) : undefined,
      };
    })
    .sort((a, b) => {
      if (b.totalCompletedKhatms !== a.totalCompletedKhatms) {
        return b.totalCompletedKhatms - a.totalCompletedKhatms;
      }
      return b.combinedPartialAyahs - a.combinedPartialAyahs;
    });

  return {
    participantCount: leaderboard.length,
    totalCompletedKhatms,
    averagePartialPercent,
    studentsMeetingTarget,
    leaderboard,
    groupPerformance,
  };
}

export function buildFinalSnapshot(
  metrics: CompetitionComputedMetrics,
): CompetitionFinalSnapshot {
  return {
    completedAt: new Date().toISOString(),
    participantCount: metrics.participantCount,
    totalCompletedKhatms: metrics.totalCompletedKhatms,
    averagePartialPercent: metrics.averagePartialPercent,
    topRankings: metrics.leaderboard.map((row) => ({
      rank: row.rank,
      studentId: row.student.id,
      studentName: row.student.fullName,
      username: row.student.username,
      completedKhatms: row.completedKhatms,
      partialAyahs: row.partialAyahs,
      partialPercent: row.partialPercent,
    })),
  };
}
