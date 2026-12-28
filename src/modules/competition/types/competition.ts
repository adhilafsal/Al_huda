import type { AccountActorContext, UserAccount, UserRole } from '../../../types';
import type { StudentQuranProgress } from '../../progress/types/progress';

export type CompetitionLifecycleStatus =
  | 'draft'
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'completed'
  | 'archived';

export type ParticipationMode = 'all_active' | 'selected_groups' | 'selected_students';

export type CompetitionAuditAction =
  | 'created'
  | 'updated'
  | 'status_changed';

export interface CompetitionFinalSnapshot {
  completedAt: string;
  participantCount: number;
  totalCompletedKhatms: number;
  averagePartialPercent: number;
  topRankings: Array<{
    rank: number;
    studentId: string;
    studentName: string;
    username: string;
    completedKhatms: number;
    partialAyahs: number;
    partialPercent: number;
  }>;
}

export interface CompetitionConfig {
  id: string;
  name: string;
  description: string;
  year: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  timeZone: string;
  status: CompetitionLifecycleStatus;
  participationMode: ParticipationMode;
  selectedGroupNames: string[];
  selectedStudentIds: string[];
  individualKhatmTarget: number;
  groupKhatmTarget?: number;
  participationTargetPercent?: number;
  rules: string;
  finalResultsSnapshot?: CompetitionFinalSnapshot;
  createdAt: string;
  updatedAt: string;
}

export interface CompetitionAuditLog {
  id: string;
  competitionId: string;
  competitionName: string;
  action: CompetitionAuditAction;
  previousSummary?: string;
  newSummary?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  reason?: string;
  timestamp: string;
}

export interface CreateCompetitionInput {
  name: string;
  description: string;
  year: number;
  startDate: string;
  endDate: string;
  timeZone: string;
  participationMode: ParticipationMode;
  selectedGroupNames?: string[];
  selectedStudentIds?: string[];
  individualKhatmTarget: number;
  groupKhatmTarget?: number;
  participationTargetPercent?: number;
  rules?: string;
  status?: Extract<CompetitionLifecycleStatus, 'draft' | 'scheduled'>;
}

export interface UpdateCompetitionInput extends Partial<CreateCompetitionInput> {
  reason?: string;
}

export interface CompetitionLeaderboardRow {
  rank: number;
  student: UserAccount;
  progress: StudentQuranProgress;
  completedKhatms: number;
  partialAyahs: number;
  partialPercent: number;
  meetsIndividualTarget: boolean;
}

export interface CompetitionGroupPerformanceRow {
  groupName: string;
  memberCount: number;
  totalCompletedKhatms: number;
  combinedPartialAyahs: number;
  averagePartialPercent: number;
  groupTarget?: number;
  targetProgressPercent?: number;
}

export interface CompetitionComputedMetrics {
  participantCount: number;
  totalCompletedKhatms: number;
  averagePartialPercent: number;
  studentsMeetingTarget: number;
  leaderboard: CompetitionLeaderboardRow[];
  groupPerformance: CompetitionGroupPerformanceRow[];
}

export type CompetitionActor = AccountActorContext;

export const COMPETITION_STATUS_LABELS: Record<CompetitionLifecycleStatus, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  archived: 'Archived',
};

export const VALID_STATUS_TRANSITIONS: Record<
  CompetitionLifecycleStatus,
  readonly CompetitionLifecycleStatus[]
> = {
  draft: ['scheduled', 'active', 'archived'],
  scheduled: ['draft', 'active', 'paused', 'archived'],
  active: ['paused', 'completed'],
  paused: ['active', 'completed', 'archived'],
  completed: ['archived'],
  archived: [],
};
