import { DEMO_COMPETITION, DEMO_LEADERBOARD } from '../../data/mockData';
import { TOTAL_QURAN_AYAHS } from '../../data/surahs';
import type { Competition, LeaderboardEntry } from '../../types';
import type { ICompetitionService } from '../interfaces';

export const mockCompetitionService: ICompetitionService = {
  async getActiveCompetition(): Promise<Competition> {
    return DEMO_COMPETITION;
  },

  async getLeaderboard(
    currentUserAyahs: number,
    currentUserCompleted: number,
  ): Promise<LeaderboardEntry[]> {
    const merged = DEMO_LEADERBOARD.map((entry) =>
      entry.isCurrentUser
        ? {
            ...entry,
            ayahsRead: currentUserAyahs,
            surahsCompleted: currentUserCompleted,
            percentComplete: Math.min(100, Math.round((currentUserAyahs / TOTAL_QURAN_AYAHS) * 100)),
          }
        : entry,
    );

    return merged
      .sort((a, b) => b.ayahsRead - a.ayahsRead)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  },
};
