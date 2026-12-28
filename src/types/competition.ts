export type CompetitionStatus = 'upcoming' | 'active' | 'completed';

export interface Competition {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  targetAyahs: number;
  targetKhatams: number;
  participantCount: number;
  status: CompetitionStatus;
}

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  fullName: string;
  avatarInitials: string;
  groupName: string;
  ayahsRead: number;
  surahsCompleted: number;
  percentComplete: number;
  streakDays: number;
  isCurrentUser?: boolean;
}
