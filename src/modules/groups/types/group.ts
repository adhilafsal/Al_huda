import type { UserAccount } from '../../../types';
import type { StudentQuranProgress } from '../../progress/types/progress';

export type GroupStatus = 'active' | 'archived';

export interface StudentGroup {
  id: string;
  name: string;
  description: string;
  status: GroupStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGroupInput {
  name: string;
  description?: string;
  status?: GroupStatus;
}

export interface UpdateGroupInput {
  name: string;
  description?: string;
  status?: GroupStatus;
  reason?: string;
}

export interface GroupMemberRow {
  student: UserAccount;
  progress: StudentQuranProgress;
}

export interface GroupStatistics {
  group: StudentGroup;
  studentCount: number;
  activeStudentCount: number;
  totalCompletedKhatms: number;
  combinedPartialAyahs: number;
  averagePartialPercent: number;
  members: GroupMemberRow[];
}

export interface GroupDashboardSummary {
  totalGroups: number;
  activeGroups: number;
  totalStudents: number;
  unassignedStudentsCount: number;
  groupStats: GroupStatistics[];
  unassignedStudents: GroupMemberRow[];
}
