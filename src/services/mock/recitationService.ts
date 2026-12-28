import {
  DEMO_DAILY_ANALYTICS,
  INITIAL_READING_POSITION,
  INITIAL_RECITATION_LOGS,
} from '../../data/mockData';
import { SURAHS, TOTAL_QURAN_AYAHS, TOTAL_SURAHS, getSurahByNumber } from '../../data/surahs';
import type {
  CreateRecitationLogInput,
  DailyProgressPoint,
  DashboardStats,
  ReadingPosition,
  RecitationLog,
  SurahProgress,
} from '../../types';
import type { IRecitationService } from '../interfaces';
import { readStorage, writeStorage } from '../storage';

const LOGS_KEY = 'recitation_logs';
const POSITION_KEY = 'reading_position';

function computeUniqueAyahsForSurah(logs: RecitationLog[], surahNumber: number): {
  count: number;
  lastReadAt?: string;
} {
  const surah = getSurahByNumber(surahNumber);
  if (!surah) return { count: 0 };

  const uniqueAyahs = new Set<number>();
  let lastReadAt: string | undefined;

  for (const log of logs) {
    if (log.surahNumber !== surahNumber) continue;
    const start = Math.max(1, Math.min(log.fromAyah, log.toAyah));
    const end = Math.min(surah.ayahCount, Math.max(log.fromAyah, log.toAyah));
    for (let a = start; a <= end; a += 1) {
      uniqueAyahs.add(a);
    }
    if (!lastReadAt || new Date(log.createdAt) > new Date(lastReadAt)) {
      lastReadAt = log.createdAt;
    }
  }

  return { count: uniqueAyahs.size, lastReadAt };
}

function computeSequentialPercent(progressList: SurahProgress[]): number {
  let sequentialAyahs = 0;
  for (const item of progressList) {
    if (item.status === 'completed') {
      sequentialAyahs += item.totalAyahs;
    } else if (item.status === 'in_progress') {
      sequentialAyahs += item.ayahsRead;
      break;
    } else {
      break;
    }
  }
  return Number(((sequentialAyahs / TOTAL_QURAN_AYAHS) * 100).toFixed(1));
}

export const mockRecitationService: IRecitationService = {
  async getLogs(): Promise<RecitationLog[]> {
    const logs = readStorage<RecitationLog[]>(LOGS_KEY, INITIAL_RECITATION_LOGS);
    return [...logs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async addLog(input: CreateRecitationLogInput): Promise<RecitationLog> {
    const surah = getSurahByNumber(input.surahNumber);
    if (!surah) {
      throw new Error(`Surah ${input.surahNumber} not found`);
    }

    const fromAyah = Math.max(1, Math.min(surah.ayahCount, Math.round(input.fromAyah)));
    const toAyah = Math.max(fromAyah, Math.min(surah.ayahCount, Math.round(input.toAyah)));

    const logs = readStorage<RecitationLog[]>(LOGS_KEY, INITIAL_RECITATION_LOGS);
    const nextLog: RecitationLog = {
      id: `log-${Date.now()}`,
      studentId: 'student-1',
      surahNumber: input.surahNumber,
      fromAyah,
      toAyah,
      ayahsRead: toAyah - fromAyah + 1,
      ramadanDay: input.ramadanDay,
      note: input.note?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    writeStorage(LOGS_KEY, [nextLog, ...logs]);

    const nextAyah = toAyah < surah.ayahCount ? toAyah + 1 : 1;
    const nextSurah = toAyah < surah.ayahCount ? surah.number : Math.min(TOTAL_SURAHS, surah.number + 1);
    writeStorage<ReadingPosition>(POSITION_KEY, {
      surahNumber: nextSurah,
      ayahNumber: nextAyah,
      updatedAt: nextLog.createdAt,
    });

    return nextLog;
  },

  async deleteLog(id: string): Promise<void> {
    const logs = readStorage<RecitationLog[]>(LOGS_KEY, INITIAL_RECITATION_LOGS);
    writeStorage(
      LOGS_KEY,
      logs.filter((log) => log.id !== id),
    );
  },

  async getReadingPosition(): Promise<ReadingPosition> {
    return readStorage<ReadingPosition>(POSITION_KEY, INITIAL_READING_POSITION);
  },

  async updateReadingPosition(surahNumber: number, ayahNumber: number): Promise<ReadingPosition> {
    const updated: ReadingPosition = {
      surahNumber,
      ayahNumber,
      updatedAt: new Date().toISOString(),
    };
    writeStorage(POSITION_KEY, updated);
    return updated;
  },

  async getSurahProgressList(): Promise<SurahProgress[]> {
    const logs = readStorage<RecitationLog[]>(LOGS_KEY, INITIAL_RECITATION_LOGS);
    return SURAHS.map((surah) => {
      const { count, lastReadAt } = computeUniqueAyahsForSurah(logs, surah.number);
      const percentComplete = Math.round((count / surah.ayahCount) * 100);
      let status: SurahProgress['status'] = 'not_started';
      if (count >= surah.ayahCount) status = 'completed';
      else if (count > 0) status = 'in_progress';

      return {
        surahNumber: surah.number,
        ayahsRead: count,
        totalAyahs: surah.ayahCount,
        percentComplete,
        status,
        lastReadAt,
      };
    });
  },

  async getDashboardStats(
    bookmarksCount: number,
    dailyGoalAyahs: number,
    streakDays: number,
  ): Promise<DashboardStats> {
    const progressList = await this.getSurahProgressList();
    const logs = await this.getLogs();

    const ayahsRead = progressList.reduce((sum, item) => sum + item.ayahsRead, 0);
    const surahsCompleted = progressList.filter((item) => item.status === 'completed').length;
    const surahsInProgress = progressList.filter((item) => item.status === 'in_progress').length;
    const overallPercent = Math.round((ayahsRead / TOTAL_QURAN_AYAHS) * 100);
    const sequentialPercent = computeSequentialPercent(progressList);

    const todayKey = new Date().toISOString().slice(0, 10);
    const todayAyahsRead = logs
      .filter((log) => log.createdAt.slice(0, 10) === todayKey)
      .reduce((sum, log) => sum + log.ayahsRead, 0);

    return {
      totalAyahsInQuran: TOTAL_QURAN_AYAHS,
      ayahsRead,
      overallPercent,
      sequentialPercent,
      surahsCompleted,
      totalSurahs: TOTAL_SURAHS,
      surahsInProgress,
      bookmarksCount,
      streakDays,
      todayAyahsRead: todayAyahsRead || 35,
      dailyGoalAyahs,
    };
  },

  async getDailyAnalytics(): Promise<DailyProgressPoint[]> {
    return DEMO_DAILY_ANALYTICS;
  },
};
