import { DEMO_STUDENT } from '../../data/mockData';
import type { StudentProfile } from '../../types';
import type { IProfileService } from '../interfaces';
import { readStorage, writeStorage } from '../storage';

const PROFILE_KEY = 'profile';

export const mockProfileService: IProfileService = {
  async getCurrentProfile(): Promise<StudentProfile> {
    return readStorage<StudentProfile>(PROFILE_KEY, DEMO_STUDENT);
  },

  async updateDailyGoal(dailyGoalAyahs: number): Promise<StudentProfile> {
    return this.updateProfileSettings({ dailyGoalAyahs });
  },

  async updateProfileSettings(input: {
    fullName?: string;
    groupName?: string;
    dailyGoalAyahs?: number;
  }): Promise<StudentProfile> {
    const current = readStorage<StudentProfile>(PROFILE_KEY, DEMO_STUDENT);
    const updated: StudentProfile = {
      ...current,
      fullName: input.fullName?.trim() || current.fullName,
      groupName: input.groupName?.trim() || current.groupName,
      dailyGoalAyahs:
        input.dailyGoalAyahs !== undefined
          ? Math.max(1, Math.round(input.dailyGoalAyahs))
          : current.dailyGoalAyahs,
    };
    writeStorage(PROFILE_KEY, updated);
    return updated;
  },
};
