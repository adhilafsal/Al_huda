import type { UserRole } from '../../../types';

export type PrizeType =
  | 'cash'
  | 'trophy'
  | 'certificate'
  | 'gift'
  | 'special_recognition'
  | 'custom';

export type WinnerCategory =
  | 'overall_champion'
  | 'second_position'
  | 'third_position'
  | 'highest_khatm'
  | 'ranking_prize'
  | 'special_recognition';

export type TieBreakPolicy =
  | 'khatm_then_partial_shared'
  | 'khatm_then_partial_admin_review'
  | 'khatm_only_shared';

export interface PrizeTier {
  id: string;
  competitionId: string;
  name: string;
  position: number;
  winnerCategory: WinnerCategory;
  description: string;
  prizeType: PrizeType;
  /** Optional administrator-defined value text (never hardcoded monetary amounts). */
  prizeValue?: string;
  eligibilityRequirements: string;
  /** Special recognition awards never alter the official competition ranking. */
  isSpecialRecognition: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePrizeInput {
  competitionId: string;
  name: string;
  position: number;
  winnerCategory: WinnerCategory;
  description: string;
  prizeType: PrizeType;
  prizeValue?: string;
  eligibilityRequirements?: string;
  isSpecialRecognition?: boolean;
  isActive?: boolean;
}

export interface UpdatePrizeInput extends Partial<Omit<CreatePrizeInput, 'competitionId'>> {}

export interface CompetitionRulesConfig {
  competitionId: string;
  tieBreakPolicy: TieBreakPolicy;
  prizeEligibilityRule: string;
  requireMinCompletedKhatmsForPrize?: number;
  finalizationConditions: string;
  allowSpecialRecognition: boolean;
  rulesNotes?: string;
  updatedAt: string;
}

export interface TieResolutionRecord {
  tieKey: string;
  competitionId: string;
  orderedStudentIds: string[];
  useSharedPosition: boolean;
  note: string;
  resolvedByActorId: string;
  resolvedByActorName: string;
  resolvedAt: string;
}

export interface TieGroup {
  tieKey: string;
  sharedRank: number;
  completedKhatms: number;
  partialAyahs: number;
  studentIds: string[];
  studentNames: string[];
  isResolved: boolean;
  useSharedPosition: boolean;
  resolutionOrder?: string[];
  resolutionNote?: string;
}

export interface AssignedPrizeSummary {
  id: string;
  name: string;
  prizeType: PrizeType;
  prizeValue?: string;
  winnerCategory: WinnerCategory;
}

export interface CalculatedWinnerRow {
  displayRank: number;
  isTied: boolean;
  tieKey?: string;
  studentId: string;
  studentName: string;
  username: string;
  groupName: string;
  completedKhatms: number;
  partialAyahs: number;
  partialPercent: number;
  eligibleForPrize: boolean;
  ineligibilityReason?: string;
  assignedPrize?: AssignedPrizeSummary;
}

export interface SpecialRecognitionAssignment {
  prizeId: string;
  prizeName: string;
  studentId: string;
  studentName: string;
  note?: string;
}

export interface FinalizedCompetitionResults {
  competitionId: string;
  competitionName: string;
  tieBreakPolicy: TieBreakPolicy;
  finalizedAt: string;
  finalizedByActorId: string;
  finalizedByActorName: string;
  publishedInAdmin: boolean;
  correctionCount: number;
  lastCorrectionNote?: string;
  lastCorrectedAt?: string;
  participantCount: number;
  totalCompletedKhatms: number;
  unresolvedTiesCount: number;
  winners: CalculatedWinnerRow[];
  specialRecognitionAwards: SpecialRecognitionAssignment[];
}

export type PrizeAndRulesAuditAction =
  | 'prize_created'
  | 'prize_updated'
  | 'prize_deleted'
  | 'prize_reordered'
  | 'prize_toggled'
  | 'prize_reassigned'
  | 'rules_updated'
  | 'tie_resolved'
  | 'results_finalized'
  | 'results_corrected';

export interface PrizeAndRulesAuditLog {
  id: string;
  competitionId: string;
  action: PrizeAndRulesAuditAction;
  targetName: string;
  previousValues?: string;
  newValues?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export const PRIZE_TYPE_LABELS: Record<PrizeType, string> = {
  cash: 'Cash Prize',
  trophy: 'Trophy',
  certificate: 'Certificate',
  gift: 'Gift',
  special_recognition: 'Special Recognition',
  custom: 'Custom Prize',
};

export const WINNER_CATEGORY_LABELS: Record<WinnerCategory, string> = {
  overall_champion: 'Overall Champion',
  second_position: 'Second Position',
  third_position: 'Third Position',
  highest_khatm: 'Highest Khatm Achievement',
  ranking_prize: 'Additional Ranking Prize',
  special_recognition: 'Special Recognition',
};

export const TIE_BREAK_POLICY_LABELS: Record<TieBreakPolicy, string> = {
  khatm_then_partial_shared: 'Completed Khatms → Partial Progress → Shared Position',
  khatm_then_partial_admin_review:
    'Completed Khatms → Partial Progress → Admin-Reviewed Tie Resolution',
  khatm_only_shared: 'Completed Khatms Only → Shared Position',
};

export const TIE_BREAK_POLICY_DESCRIPTIONS: Record<TieBreakPolicy, string> = {
  khatm_then_partial_shared:
    'Primary rank by completed sequential Khatms; secondary rank by partial current Khatm progress. Students with identical results always share the same rank.',
  khatm_then_partial_admin_review:
    'Primary rank by completed sequential Khatms; secondary rank by partial current Khatm progress. Remaining ties are flagged for explicit administrator review before finalization.',
  khatm_only_shared:
    'Ranks strictly by completed sequential Khatms. Students with equal completed Khatms share the same position; partial progress is shown as information only.',
};

export const UNIQUE_POSITION_CATEGORIES: readonly WinnerCategory[] = [
  'overall_champion',
  'second_position',
  'third_position',
  'highest_khatm',
];
