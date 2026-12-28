export interface DashboardStats {
  totalAyahsInQuran: number;
  ayahsRead: number;
  overallPercent: number;
  sequentialPercent: number;
  surahsCompleted: number;
  totalSurahs: number;
  surahsInProgress: number;
  bookmarksCount: number;
  streakDays: number;
  todayAyahsRead: number;
  dailyGoalAyahs: number;
}

export interface DailyProgressPoint {
  day: string;
  ramadanDay: number;
  ayahs: number;
  goal: number;
}

export interface JuzProgressPoint {
  juz: string;
  completedPercent: number;
}
