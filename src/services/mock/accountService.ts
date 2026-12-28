import {
  DEV_TEST_CREDENTIALS,
  INITIAL_DEV_ACCOUNTS,
  stripDevPassword,
  type DevAccountRecord,
} from '../../data/devAccounts';
import type {
  AccountActorContext,
  AccountAuditAction,
  AccountAuditLog,
  AccountStatus,
  CreateStudentInput,
  UpdateStudentInput,
  UserAccount,
  UserRole,
} from '../../types';
import type { IAccountService } from '../interfaces';
import { readStorage, writeStorage } from '../storage';

const ACCOUNTS_KEY = 'dev_accounts';
const ACCOUNT_AUDIT_KEY = 'dev_account_audit_logs';

export function loadDevAccountRecords(): DevAccountRecord[] {
  const saved = readStorage<DevAccountRecord[] | null>(ACCOUNTS_KEY, null);
  return saved ? saved.map((r) => ({ ...r })) : INITIAL_DEV_ACCOUNTS.map((r) => ({ ...r }));
}

export function saveDevAccountRecords(records: DevAccountRecord[]): void {
  writeStorage(ACCOUNTS_KEY, records);
}

function loadAuditLogs(): AccountAuditLog[] {
  return readStorage<AccountAuditLog[]>(ACCOUNT_AUDIT_KEY, []);
}

function saveAuditLogs(logs: AccountAuditLog[]): void {
  writeStorage(ACCOUNT_AUDIT_KEY, logs);
}

function appendAccountAudit(
  entry: Omit<AccountAuditLog, 'id' | 'timestamp'>,
): AccountAuditLog {
  const logs = loadAuditLogs();
  const next: AccountAuditLog = {
    ...entry,
    id: `AAUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: new Date().toISOString(),
  };
  saveAuditLogs([next, ...logs]);
  return next;
}

function assertAdminActor(actor: AccountActorContext): void {
  if (actor.actorRole !== 'admin' && actor.actorRole !== 'super_admin') {
    throw new Error('Unauthorized: Only administrators may manage student accounts.');
  }
}

function makeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function summarizeAccount(account: UserAccount): string {
  return `${account.fullName} (@${account.username}, ID: ${account.studentId ?? 'N/A'}, Group: ${account.groupName}, Status: ${account.status})`;
}

/**
 * Local Phase 2 & Phase 6.1 account management service.
 * Prepared for drop-in replacement by Supabase Admin API + PostgreSQL RLS.
 */
export const mockAccountService: IAccountService = {
  async listAccounts(filter?: { role?: UserRole; status?: AccountStatus }): Promise<UserAccount[]> {
    const records = loadDevAccountRecords();
    return records
      .filter((record) => {
        if (filter?.role && record.role !== filter.role) return false;
        if (filter?.status && record.status !== filter.status) return false;
        return true;
      })
      .map(stripDevPassword);
  },

  async getAccountById(id: string): Promise<UserAccount | null> {
    const found = loadDevAccountRecords().find((r) => r.id === id);
    return found ? stripDevPassword(found) : null;
  },

  async getAccountByUsername(username: string): Promise<UserAccount | null> {
    const normalized = username.trim().toLowerCase();
    const found = loadDevAccountRecords().find((r) => r.username.toLowerCase() === normalized);
    return found ? stripDevPassword(found) : null;
  },

  async setAccountStatus(id: string, status: AccountStatus): Promise<UserAccount> {
    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw new Error(`Account not found: ${id}`);
    }
    const updated: DevAccountRecord = { ...records[idx], status };
    records[idx] = updated;
    saveDevAccountRecords(records);
    return stripDevPassword(updated);
  },

  async suspendAccount(id: string): Promise<UserAccount> {
    return this.setAccountStatus(id, 'suspended');
  },

  async reactivateAccount(id: string): Promise<UserAccount> {
    return this.setAccountStatus(id, 'active');
  },

  async deactivateAccount(id: string): Promise<UserAccount> {
    return this.setAccountStatus(id, 'inactive');
  },

  async recordLastLogin(id: string, timestamp = new Date().toISOString()): Promise<UserAccount> {
    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw new Error(`Account not found: ${id}`);
    }
    const updated: DevAccountRecord = { ...records[idx], lastLoginAt: timestamp };
    records[idx] = updated;
    saveDevAccountRecords(records);
    return stripDevPassword(updated);
  },

  async createStudent(
    input: CreateStudentInput,
    actor: AccountActorContext,
  ): Promise<UserAccount> {
    assertAdminActor(actor);

    const fullName = input.fullName.trim();
    const username = input.username.trim().toLowerCase();
    const studentId = input.studentId.trim().toUpperCase();
    const groupName = input.groupName.trim();
    const status: AccountStatus = input.status ?? 'active';
    const initialPassword = input.initialPassword?.trim() || DEV_TEST_CREDENTIALS.student.password;

    if (!fullName) throw new Error('Full name is required.');
    if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
      throw new Error('Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.');
    }
    if (!studentId) throw new Error('Student ID is required.');
    if (!groupName) throw new Error('Group assignment is required.');
    if (initialPassword.length < 6) {
      throw new Error('Initial password must be at least 6 characters.');
    }

    const records = loadDevAccountRecords();
    if (records.some((r) => r.username.toLowerCase() === username)) {
      throw new Error(`Username "@${username}" is already in use.`);
    }
    if (records.some((r) => r.studentId?.toLowerCase() === studentId.toLowerCase())) {
      throw new Error(`Student ID "${studentId}" is already assigned.`);
    }

    const now = new Date().toISOString();
    const created: DevAccountRecord = {
      id: `student-${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`,
      studentId,
      fullName,
      username,
      devPassword: initialPassword,
      role: 'student',
      status,
      groupName,
      avatarInitials: makeInitials(fullName),
      createdAt: now,
    };

    saveDevAccountRecords([...records, created]);
    const safeUser = stripDevPassword(created);

    appendAccountAudit({
      accountId: safeUser.id,
      username: safeUser.username,
      action: 'created',
      newSummary: summarizeAccount(safeUser),
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: 'Student account created by administrator.',
    });

    return safeUser;
  },

  async updateStudent(
    id: string,
    input: UpdateStudentInput,
    actor: AccountActorContext,
  ): Promise<UserAccount> {
    assertAdminActor(actor);

    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Student account not found: ${id}`);

    const existing = records[idx];
    if (existing.role !== 'student') {
      throw new Error('Only student accounts can be modified from Student Management.');
    }

    const fullName = input.fullName.trim();
    const username = input.username.trim().toLowerCase();
    const studentId = input.studentId.trim().toUpperCase();
    const groupName = input.groupName.trim();

    if (!fullName) throw new Error('Full name is required.');
    if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
      throw new Error('Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.');
    }
    if (!studentId) throw new Error('Student ID is required.');
    if (!groupName) throw new Error('Group assignment is required.');

    if (records.some((r) => r.id !== id && r.username.toLowerCase() === username)) {
      throw new Error(`Username "@${username}" is already in use.`);
    }
    if (
      records.some(
        (r) => r.id !== id && r.studentId?.toLowerCase() === studentId.toLowerCase(),
      )
    ) {
      throw new Error(`Student ID "${studentId}" is already assigned.`);
    }

    const previousSummary = summarizeAccount(stripDevPassword(existing));

    // Preserve immutable identity, creation date, role, password, and status
    const updated: DevAccountRecord = {
      ...existing,
      fullName,
      username,
      studentId,
      groupName,
      avatarInitials: makeInitials(fullName),
    };

    records[idx] = updated;
    saveDevAccountRecords(records);

    const safeUpdated = stripDevPassword(updated);
    appendAccountAudit({
      accountId: safeUpdated.id,
      username: safeUpdated.username,
      action: 'updated',
      previousSummary,
      newSummary: summarizeAccount(safeUpdated),
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: input.reason?.trim() || 'Student profile details updated.',
    });

    return safeUpdated;
  },

  async changeAccountStatus(
    id: string,
    status: AccountStatus,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<UserAccount> {
    assertAdminActor(actor);

    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Account not found: ${id}`);

    const existing = records[idx];
    if (existing.role !== 'student') {
      throw new Error('Only student account statuses can be changed from Student Management.');
    }

    const previousStatus = existing.status;
    if (previousStatus === status) {
      return stripDevPassword(existing);
    }

    const updated: DevAccountRecord = { ...existing, status };
    records[idx] = updated;
    saveDevAccountRecords(records);

    let action: AccountAuditAction = 'updated';
    if (status === 'suspended') action = 'suspended';
    else if (status === 'inactive') action = 'deactivated';
    else if (status === 'active') {
      action = previousStatus === 'suspended' ? 'reactivated' : 'activated';
    }

    appendAccountAudit({
      accountId: updated.id,
      username: updated.username,
      action,
      previousSummary: `Status: ${previousStatus}`,
      newSummary: `Status: ${status}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: reason?.trim() || `Account status changed from ${previousStatus} to ${status}.`,
    });

    return stripDevPassword(updated);
  },

  async resetStudentPassword(
    id: string,
    newPassword: string,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<void> {
    assertAdminActor(actor);

    const trimmed = newPassword.trim();
    if (trimmed.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }

    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Account not found: ${id}`);

    const existing = records[idx];
    if (existing.role !== 'student') {
      throw new Error('Only student passwords can be reset from Student Management.');
    }

    records[idx] = { ...existing, devPassword: trimmed };
    saveDevAccountRecords(records);

    // NEVER log plaintext passwords in the audit trail
    appendAccountAudit({
      accountId: existing.id,
      username: existing.username,
      action: 'password_reset',
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: reason?.trim() || 'Development mock password reset by administrator.',
    });
  },

  async recordBulkImportAudit(
    summary: string,
    actor: AccountActorContext,
    fileName: string,
  ): Promise<void> {
    assertAdminActor(actor);
    appendAccountAudit({
      accountId: 'bulk-import',
      username: 'bulk-import',
      action: 'bulk_import',
      newSummary: summary,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: `Bulk student import from ${fileName}`,
    });
  },

  async listAccountAuditLogs(accountId?: string): Promise<AccountAuditLog[]> {
    const logs = loadAuditLogs();
    const filtered = accountId ? logs.filter((l) => l.accountId === accountId) : logs;
    return [...filtered].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  },
};
