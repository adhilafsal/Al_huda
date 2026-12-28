import type { UserAccount } from '../../../types';
import { computeStudentSequentialProgress } from '../../progress/utils';
import { TOTAL_AYAHS } from '../../quran/constants';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type {
  GroupDashboardSummary,
  GroupMemberRow,
  GroupStatistics,
  StudentGroup,
} from '../types/group';

/**
 * Computes strictly accurate group statistics using the Phase 5 sequential Khatm engine.
 * Partial Khatm progress is NEVER counted as a completed Khatm.
 */
export function computeGroupDashboardSummary(
  groups: StudentGroup[],
  students: UserAccount[],
  records: RecitationRecord[],
  engine?: QuranMetadataEngine,
): GroupDashboardSummary {
  const memberRows: GroupMemberRow[] = students.map((student) => ({
    student,
    progress: computeStudentSequentialProgress(student.id, records, engine),
  }));

  const knownGroupNames = new Set(groups.map((g) => g.name.toLowerCase()));

  const groupStats: GroupStatistics[] = groups.map((group) => {
    const members = memberRows.filter(
      (m) => m.student.groupName.trim().toLowerCase() === group.name.toLowerCase(),
    );
    const activeStudentCount = members.filter((m) => m.student.status === 'active').length;
    const totalCompletedKhatms = members.reduce(
      (sum, m) => sum + m.progress.completedKhatms,
      0,
    );
    const combinedPartialAyahs = members.reduce(
      (sum, m) => sum + m.progress.currentKhatmAyahsCompleted,
      0,
    );
    const averagePartialPercent =
      members.length > 0
        ? Number(
            (
              members.reduce((sum, m) => sum + m.progress.currentKhatmPercentage, 0) /
              members.length
            ).toFixed(1),
          )
        : 0;

    return {
      group,
      studentCount: members.length,
      activeStudentCount,
      totalCompletedKhatms,
      combinedPartialAyahs,
      averagePartialPercent: Math.min(100, averagePartialPercent),
      members: members.sort((a, b) => {
        if (b.progress.completedKhatms !== a.progress.completedKhatms) {
          return b.progress.completedKhatms - a.progress.completedKhatms;
        }
        return b.progress.currentKhatmAyahsCompleted - a.progress.currentKhatmAyahsCompleted;
      }),
    };
  });

  const unassignedStudents = memberRows.filter(
    (m) =>
      !m.student.groupName.trim() ||
      !knownGroupNames.has(m.student.groupName.trim().toLowerCase()),
  );

  // Sanity guard reference so TOTAL_AYAHS stays linked to verified Quran length
  void TOTAL_AYAHS;

  return {
    totalGroups: groups.length,
    activeGroups: groups.filter((g) => g.status === 'active').length,
    totalStudents: students.length,
    unassignedStudentsCount: unassignedStudents.length,
    groupStats,
    unassignedStudents,
  };
}
