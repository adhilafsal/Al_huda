import type { AccountStatus, UserRole } from '../../../types';
import type { ParticipationMode } from '../../competition/types/competition';

export interface InstitutionSettings {
  institutionName: string;
  applicationName: string;
  description: string;
  logoLabel: string;
  contactInfo: string;
  timeZone: string;
  academicYear: string;
}

export interface CompetitionDefaultsSettings {
  defaultDurationDays: number;
  defaultKhatmTarget: number;
  /** Official daily reading target per student in canonical Juz (default 3, range 1..30). */
  dailyJuzTarget: number;
  defaultParticipationMode: ParticipationMode;
  notifyOnKhatmCompletion: boolean;
}

export interface AccountSecuritySettings {
  /** Session lifetime in hours (1..24). Wired directly into mockAuthService. */
  sessionDurationHours: number;
  defaultAccountStatus: Extract<AccountStatus, 'active' | 'inactive'>;
  /** Minimum password length enforced for new accounts (6..32). */
  minPasswordLength: number;
  requireLetterAndNumber: boolean;
}

export interface ApplicationPreferencesSettings {
  defaultLanguage: 'en';
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MMM D, YYYY';
  timeFormat: '12h' | '24h';
  dashboardDefaultPageSize: 10 | 20 | 50;
}

export interface SystemSettings {
  institution: InstitutionSettings;
  competitionDefaults: CompetitionDefaultsSettings;
  accountSecurity: AccountSecuritySettings;
  application: ApplicationPreferencesSettings;
  updatedAt: string;
}

export type SystemSettingsSection = keyof Omit<SystemSettings, 'updatedAt'>;

export interface SystemSettingsAuditLog {
  id: string;
  section: SystemSettingsSection;
  action: 'settings_updated';
  previousSummary: string;
  newSummary: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  reason?: string;
  timestamp: string;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  institution: {
    institutionName: 'Darul Hasanath',
    applicationName: 'Tharteel — Quran Completion Campaign',
    description: 'Institution-managed Ramadan Quran recitation and sequential Khatm tracker.',
    logoLabel: 'DH',
    contactInfo: '',
    timeZone: 'Asia/Kolkata',
    academicYear: '2026',
  },
  competitionDefaults: {
    defaultDurationDays: 30,
    defaultKhatmTarget: 1,
    dailyJuzTarget: 3,
    defaultParticipationMode: 'all_active',
    notifyOnKhatmCompletion: true,
  },
  accountSecurity: {
    sessionDurationHours: 8,
    defaultAccountStatus: 'active',
    minPasswordLength: 6,
    requireLetterAndNumber: false,
  },
  application: {
    defaultLanguage: 'en',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '12h',
    dashboardDefaultPageSize: 10,
  },
  updatedAt: '2026-12-01T00:00:00Z',
};
