import { readStorage, writeStorage } from '../../../services/storage';
import type { AccountActorContext } from '../../../types';
import {
  DEFAULT_SYSTEM_SETTINGS,
  type SystemSettings,
  type SystemSettingsAuditLog,
  type SystemSettingsSection,
} from '../types/settings';

const SETTINGS_KEY = 'system_settings_v1';
const SETTINGS_AUDIT_KEY = 'system_settings_audit_v1';

function cloneDefaults(): SystemSettings {
  return {
    institution: { ...DEFAULT_SYSTEM_SETTINGS.institution },
    competitionDefaults: { ...DEFAULT_SYSTEM_SETTINGS.competitionDefaults },
    accountSecurity: { ...DEFAULT_SYSTEM_SETTINGS.accountSecurity },
    application: { ...DEFAULT_SYSTEM_SETTINGS.application },
    updatedAt: DEFAULT_SYSTEM_SETTINGS.updatedAt,
  };
}

function assertSuperAdmin(actor: AccountActorContext): void {
  if (actor.actorRole !== 'super_admin') {
    throw new Error('Unauthorized: Only Super Administrators may modify system settings.');
  }
}

export function getSystemSettingsSync(): SystemSettings {
  const saved = readStorage<Partial<SystemSettings> | null>(SETTINGS_KEY, null);
  if (!saved) return cloneDefaults();
  return {
    institution: { ...DEFAULT_SYSTEM_SETTINGS.institution, ...saved.institution },
    competitionDefaults: {
      ...DEFAULT_SYSTEM_SETTINGS.competitionDefaults,
      ...saved.competitionDefaults,
    },
    accountSecurity: { ...DEFAULT_SYSTEM_SETTINGS.accountSecurity, ...saved.accountSecurity },
    application: { ...DEFAULT_SYSTEM_SETTINGS.application, ...saved.application },
    updatedAt: saved.updatedAt ?? DEFAULT_SYSTEM_SETTINGS.updatedAt,
  };
}

function validateSettings(next: SystemSettings): void {
  if (!next.institution.institutionName.trim()) {
    throw new Error('Institution name is required.');
  }
  if (!next.institution.applicationName.trim()) {
    throw new Error('Application name is required.');
  }
  if (!next.institution.timeZone.trim()) {
    throw new Error('Time zone is required.');
  }
  if (
    !Number.isInteger(next.competitionDefaults.defaultDurationDays) ||
    next.competitionDefaults.defaultDurationDays < 1 ||
    next.competitionDefaults.defaultDurationDays > 365
  ) {
    throw new Error('Default competition duration must be between 1 and 365 days.');
  }
  if (
    !Number.isInteger(next.competitionDefaults.defaultKhatmTarget) ||
    next.competitionDefaults.defaultKhatmTarget < 1
  ) {
    throw new Error('Default Khatm target must be at least 1.');
  }
  if (
    !Number.isInteger(next.competitionDefaults.dailyJuzTarget) ||
    next.competitionDefaults.dailyJuzTarget < 1 ||
    next.competitionDefaults.dailyJuzTarget > 30
  ) {
    throw new Error('Daily Juz target must be a whole number between 1 and 30.');
  }
  if (
    !Number.isInteger(next.accountSecurity.sessionDurationHours) ||
    next.accountSecurity.sessionDurationHours < 1 ||
    next.accountSecurity.sessionDurationHours > 24
  ) {
    throw new Error('Session duration must be between 1 and 24 hours.');
  }
  if (
    !Number.isInteger(next.accountSecurity.minPasswordLength) ||
    next.accountSecurity.minPasswordLength < 6 ||
    next.accountSecurity.minPasswordLength > 32
  ) {
    throw new Error('Minimum password length must be between 6 and 32 characters.');
  }
}

function summarizeSection<S extends SystemSettingsSection>(
  _section: S,
  data: SystemSettings[S],
): string {
  return Object.entries(data)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(', ');
}

function loadAuditLogs(): SystemSettingsAuditLog[] {
  return readStorage<SystemSettingsAuditLog[]>(SETTINGS_AUDIT_KEY, []);
}

export const systemSettingsService = {
  async getSettings(): Promise<SystemSettings> {
    return getSystemSettingsSync();
  },

  async updateSection<S extends SystemSettingsSection>(
    section: S,
    value: SystemSettings[S],
    actor: AccountActorContext,
    reason?: string,
  ): Promise<SystemSettings> {
    assertSuperAdmin(actor);

    const current = getSystemSettingsSync();
    const updated: SystemSettings = {
      ...current,
      [section]: { ...value },
      updatedAt: new Date().toISOString(),
    };

    validateSettings(updated);
    writeStorage(SETTINGS_KEY, updated);

    const logs = loadAuditLogs();
    const entry: SystemSettingsAuditLog = {
      id: `SAUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
      section,
      action: 'settings_updated',
      previousSummary: summarizeSection(section, current[section]),
      newSummary: summarizeSection(section, updated[section]),
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: reason?.trim() || `Updated ${section} settings.`,
      timestamp: updated.updatedAt,
    };
    writeStorage(SETTINGS_AUDIT_KEY, [entry, ...logs]);

    return updated;
  },

  async listAuditLogs(): Promise<SystemSettingsAuditLog[]> {
    return [...loadAuditLogs()].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  },
};
