import type {
  AccountActorContext,
  AccountAuditLog,
  AccountStatus,
  AuthIdentityMapping,
  AuthResult,
  AuthSession,
  Bookmark,
  Competition,
  CreateAdminInput,
  CreateBookmarkInput,
  CreateRecitationLogInput,
  CreateStudentInput,
  DailyProgressPoint,
  DashboardStats,
  LeaderboardEntry,
  LoginCredentials,
  ReadingPosition,
  RecitationLog,
  StudentProfile,
  SurahProgress,
  UpdateAdminInput,
  UpdateStudentInput,
  UserAccount,
  UserRole,
} from '../types';

/**
 * Service contracts designed for seamless future migration to Supabase.
 * Pages and components depend exclusively on these interfaces.
 */
export interface IAuthService {
  login(credentials: LoginCredentials): Promise<AuthResult>;
  logout(): Promise<void>;
  restoreSession(): Promise<{ session: AuthSession | null; expired: boolean }>;
  /**
   * Future Supabase hook: resolves a human-facing username to its backing
   * Supabase Auth identity via a secure server-side RPC / Edge Function.
   */
  resolveAuthIdentity(username: string): Promise<AuthIdentityMapping | null>;
}

export interface IAccountService {
  listAccounts(filter?: { role?: UserRole; status?: AccountStatus }): Promise<UserAccount[]>;
  getAccountById(id: string): Promise<UserAccount | null>;
  getAccountByUsername(username: string): Promise<UserAccount | null>;
  setAccountStatus(id: string, status: AccountStatus): Promise<UserAccount>;
  suspendAccount(id: string): Promise<UserAccount>;
  reactivateAccount(id: string): Promise<UserAccount>;
  deactivateAccount(id: string): Promise<UserAccount>;
  recordLastLogin(id: string, timestamp?: string): Promise<UserAccount>;
  createStudent(input: CreateStudentInput, actor: AccountActorContext): Promise<UserAccount>;
  updateStudent(
    id: string,
    input: UpdateStudentInput,
    actor: AccountActorContext,
  ): Promise<UserAccount>;
  changeAccountStatus(
    id: string,
    status: AccountStatus,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<UserAccount>;
  resetStudentPassword(
    id: string,
    newPassword: string,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<void>;
  recordBulkImportAudit(
    summary: string,
    actor: AccountActorContext,
    fileName: string,
  ): Promise<void>;
  listAccountAuditLogs(accountId?: string): Promise<AccountAuditLog[]>;
  // Phase 6.7 — Super Admin ONLY operations
  createAdminAccount(input: CreateAdminInput, actor: AccountActorContext): Promise<UserAccount>;
  updateAdminAccount(
    id: string,
    input: UpdateAdminInput,
    actor: AccountActorContext,
  ): Promise<UserAccount>;
  changeAdminAccountStatus(
    id: string,
    status: AccountStatus,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<UserAccount>;
  resetAdminPassword(
    id: string,
    newPassword: string,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<void>;
}

export interface IProfileService {
  getCurrentProfile(): Promise<StudentProfile>;
  updateDailyGoal(dailyGoalAyahs: number): Promise<StudentProfile>;
  updateProfileSettings(input: { fullName?: string; groupName?: string; dailyGoalAyahs?: number }): Promise<StudentProfile>;
}

export interface IRecitationService {
  getLogs(): Promise<RecitationLog[]>;
  addLog(input: CreateRecitationLogInput): Promise<RecitationLog>;
  deleteLog(id: string): Promise<void>;
  getReadingPosition(): Promise<ReadingPosition>;
  updateReadingPosition(surahNumber: number, ayahNumber: number): Promise<ReadingPosition>;
  getSurahProgressList(): Promise<SurahProgress[]>;
  getDashboardStats(bookmarksCount: number, dailyGoalAyahs: number, streakDays: number): Promise<DashboardStats>;
  getDailyAnalytics(): Promise<DailyProgressPoint[]>;
}

export interface IBookmarkService {
  getBookmarks(): Promise<Bookmark[]>;
  addBookmark(input: CreateBookmarkInput): Promise<Bookmark>;
  removeBookmark(id: string): Promise<void>;
}

export interface ICompetitionService {
  getActiveCompetition(): Promise<Competition>;
  getLeaderboard(currentUserAyahs: number, currentUserCompleted: number): Promise<LeaderboardEntry[]>;
}
