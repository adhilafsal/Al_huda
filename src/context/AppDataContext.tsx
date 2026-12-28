import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { services } from '../services';
import type {
  Bookmark,
  Competition,
  CreateBookmarkInput,
  CreateRecitationLogInput,
  DailyProgressPoint,
  DashboardStats,
  LeaderboardEntry,
  ReadingPosition,
  RecitationLog,
  StudentProfile,
  SurahProgress,
} from '../types';

interface AppDataContextValue {
  isLoading: boolean;
  profile: StudentProfile | null;
  logs: RecitationLog[];
  surahProgress: SurahProgress[];
  bookmarks: Bookmark[];
  readingPosition: ReadingPosition | null;
  stats: DashboardStats | null;
  competition: Competition | null;
  leaderboard: LeaderboardEntry[];
  dailyAnalytics: DailyProgressPoint[];
  refresh: () => Promise<void>;
  addRecitationLog: (input: CreateRecitationLogInput) => Promise<void>;
  deleteRecitationLog: (id: string) => Promise<void>;
  addBookmark: (input: CreateBookmarkInput) => Promise<void>;
  removeBookmark: (id: string) => Promise<void>;
  updateDailyGoal: (goal: number) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [logs, setLogs] = useState<RecitationLog[]>([]);
  const [surahProgress, setSurahProgress] = useState<SurahProgress[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [readingPosition, setReadingPosition] = useState<ReadingPosition | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [competition, setCompetition] = useState<Competition | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [dailyAnalytics, setDailyAnalytics] = useState<DailyProgressPoint[]>([]);

  const loadAll = useCallback(async () => {
    const [nextProfile, nextLogs, nextProgress, nextBookmarks, nextPos, nextComp, nextAnalytics] =
      await Promise.all([
        services.profile.getCurrentProfile(),
        services.recitation.getLogs(),
        services.recitation.getSurahProgressList(),
        services.bookmarks.getBookmarks(),
        services.recitation.getReadingPosition(),
        services.competition.getActiveCompetition(),
        services.recitation.getDailyAnalytics(),
      ]);

    const nextStats = await services.recitation.getDashboardStats(
      nextBookmarks.length,
      nextProfile.dailyGoalAyahs,
      nextProfile.streakDays,
    );

    const nextLeaderboard = await services.competition.getLeaderboard(
      nextStats.ayahsRead,
      nextStats.surahsCompleted,
    );

    setProfile(nextProfile);
    setLogs(nextLogs);
    setSurahProgress(nextProgress);
    setBookmarks(nextBookmarks);
    setReadingPosition(nextPos);
    setStats(nextStats);
    setCompetition(nextComp);
    setLeaderboard(nextLeaderboard);
    setDailyAnalytics(nextAnalytics);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const addRecitationLog = useCallback(
    async (input: CreateRecitationLogInput) => {
      await services.recitation.addLog(input);
      await loadAll();
    },
    [loadAll],
  );

  const deleteRecitationLog = useCallback(
    async (id: string) => {
      await services.recitation.deleteLog(id);
      await loadAll();
    },
    [loadAll],
  );

  const addBookmark = useCallback(
    async (input: CreateBookmarkInput) => {
      await services.bookmarks.addBookmark(input);
      await loadAll();
    },
    [loadAll],
  );

  const removeBookmark = useCallback(
    async (id: string) => {
      await services.bookmarks.removeBookmark(id);
      await loadAll();
    },
    [loadAll],
  );

  const updateDailyGoal = useCallback(
    async (goal: number) => {
      await services.profile.updateDailyGoal(goal);
      await loadAll();
    },
    [loadAll],
  );

  return (
    <AppDataContext.Provider
      value={{
        isLoading,
        profile,
        logs,
        surahProgress,
        bookmarks,
        readingPosition,
        stats,
        competition,
        leaderboard,
        dailyAnalytics,
        refresh: loadAll,
        addRecitationLog,
        deleteRecitationLog,
        addBookmark,
        removeBookmark,
        updateDailyGoal,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
