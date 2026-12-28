import type { UserAccount } from './user';

export type Permission =
  | 'admin:access'
  | 'super_admin:access'
  | 'students:manage'
  | 'admins:manage'
  | 'records:verify'
  | 'competition:manage'
  | 'leaderboard:view'
  | 'reports:view'
  | 'system:config'
  | 'recitation:log';

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_INACTIVE'
  | 'ACCOUNT_SUSPENDED'
  | 'SESSION_EXPIRED'
  | 'VALIDATION_ERROR';

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthSession {
  user: UserAccount;
  token: string;
  issuedAt: string;
  expiresAt: string;
  provider: 'mock' | 'supabase';
}

export interface AuthResult {
  success: boolean;
  session?: AuthSession;
  error?: string;
  errorCode?: AuthErrorCode;
}

/**
 * Contract for future Supabase username-to-auth-identity resolution.
 * In production, a secure server-side RPC / Edge Function resolves a student username
 * to its backing Supabase Auth email/UUID without exposing raw emails publicly.
 */
export interface AuthIdentityMapping {
  username: string;
  authUserId: string;
  providerEmail: string;
}
