import { stripDevPassword } from '../../data/devAccounts';
import { getSystemSettingsSync } from '../../modules/system/services/systemSettingsService';
import type { AuthIdentityMapping, AuthResult, AuthSession, LoginCredentials } from '../../types';
import type { IAuthService } from '../interfaces';
import { removeStorage, readStorage, writeStorage } from '../storage';
import { loadDevAccountRecords, mockAccountService } from './accountService';

/**
 * TEMPORARY DEVELOPMENT SESSION KEY.
 * NOTE: localStorage is ONLY used to simulate session persistence in Phase 2.
 * It is NOT a production security boundary and must be replaced by Supabase Auth.
 */
export const MOCK_SESSION_STORAGE_KEY = 'dev_auth_session';
export const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function createSimulatedToken(): string {
  const randomPart = Math.random().toString(36).slice(2);
  return `dev-mock-token-${Date.now().toString(36)}-${randomPart}`;
}

export interface MockAuthOptions {
  /** Artificial latency for UX testing (set to 0 in unit tests). */
  latencyMs?: number;
  /** Session lifetime in milliseconds. */
  sessionTtlMs?: number;
}

export function createMockAuthService(options: MockAuthOptions = {}): IAuthService {
  const latencyMs = options.latencyMs ?? 280;
  const fixedSessionTtlMs = options.sessionTtlMs;

  const resolveSessionTtlMs = () => {
    if (fixedSessionTtlMs !== undefined) return fixedSessionTtlMs;
    const configuredHours = getSystemSettingsSync().accountSecurity.sessionDurationHours;
    const safeHours = Math.max(1, Math.min(24, configuredHours || 8));
    return safeHours * 60 * 60 * 1000;
  };

  const delay = () =>
    latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve();

  return {
    async login(credentials: LoginCredentials): Promise<AuthResult> {
      await delay();

      const username = credentials.username.trim().toLowerCase();
      const password = credentials.password;

      if (!username || !password) {
        return {
          success: false,
          errorCode: 'VALIDATION_ERROR',
          error: 'Please enter both your username and password.',
        };
      }

      const record = loadDevAccountRecords().find((r) => r.username.toLowerCase() === username);

      if (!record || record.devPassword !== password) {
        return {
          success: false,
          errorCode: 'INVALID_CREDENTIALS',
          error: 'Invalid username or password. Please try again.',
        };
      }

      if (record.status === 'suspended') {
        return {
          success: false,
          errorCode: 'ACCOUNT_SUSPENDED',
          error: 'This account has been suspended. Please contact an administrator.',
        };
      }

      if (record.status === 'inactive') {
        return {
          success: false,
          errorCode: 'ACCOUNT_INACTIVE',
          error: 'This account is currently inactive. Please ask an administrator to activate it.',
        };
      }

      const now = new Date();
      const updatedUser = await mockAccountService.recordLastLogin(record.id, now.toISOString());

      const session: AuthSession = {
        user: updatedUser ?? stripDevPassword(record),
        token: createSimulatedToken(),
        issuedAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + resolveSessionTtlMs()).toISOString(),
        provider: 'mock',
      };

      writeStorage<AuthSession>(MOCK_SESSION_STORAGE_KEY, session);
      return { success: true, session };
    },

    async logout(): Promise<void> {
      removeStorage(MOCK_SESSION_STORAGE_KEY);
    },

    async restoreSession(): Promise<{ session: AuthSession | null; expired: boolean }> {
      const saved = readStorage<AuthSession | null>(MOCK_SESSION_STORAGE_KEY, null);
      if (!saved) {
        return { session: null, expired: false };
      }

      const expiresAtMs = new Date(saved.expiresAt).getTime();
      if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
        removeStorage(MOCK_SESSION_STORAGE_KEY);
        return { session: null, expired: true };
      }

      // Sync latest account status so suspended/inactive accounts lose access immediately
      const latestAccount = await mockAccountService.getAccountById(saved.user.id);
      if (!latestAccount || latestAccount.status !== 'active') {
        removeStorage(MOCK_SESSION_STORAGE_KEY);
        return { session: null, expired: false };
      }

      return {
        session: {
          ...saved,
          user: latestAccount,
        },
        expired: false,
      };
    },

    async resolveAuthIdentity(username: string): Promise<AuthIdentityMapping | null> {
      const normalized = username.trim().toLowerCase();
      const record = loadDevAccountRecords().find((r) => r.username.toLowerCase() === normalized);
      if (!record) return null;

      // Placeholder synthetic internal mapping for future Supabase Auth integration
      return {
        username: record.username,
        authUserId: record.id,
        providerEmail: `${record.username}@users.ramadan-tracker.local`,
      };
    },
  };
}

export const mockAuthService: IAuthService = createMockAuthService();
