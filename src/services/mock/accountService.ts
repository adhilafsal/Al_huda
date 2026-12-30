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
  CreateAdminInput,
  CreateStudentInput,
  UpdateAdminInput,
  UpdateStudentInput,
  UserAccount,
  UserRole,
} from '../../types';
import type { IAccountService } from '../interfaces';
import { readStorage, writeStorage } from '../storage';

const ACCOUNTS_KEY = 'dev_accounts';
const ACCOUNT_AUDIT_KEY = 'dev_account_audit_logs';

const LEGACY_CLASS_MAP: Record<string, string> = {
  'Al-Huda Youth Circle': 'Class 1',
  'Evening Circle': 'Class 2',
  'Fajr Study Group': 'Class 3',
};

export function loadDevAccountRecords(): DevAccountRecord[] {
  const saved = readStorage<DevAccountRecord[] | null>(ACCOUNTS_KEY, null);
  if (!saved) {
    return INITIAL_DEV_ACCOUNTS.map((r) => ({ ...r }));
  }
  let migrated = false;
  const normalized = saved.map((r) => {
    if (r.role === 'student' && LEGACY_CLASS_MAP[r.groupName]) {
      migrated = true;
      return { ...r, groupName: LEGACY_CLASS_MAP[r.groupName] };
    }
    return { ...r };
  });
  if (migrated) {
    writeStorage(ACCOUNTS_KEY, normalized);
  }
  return normalized;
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

function assertSuperAdminActor(actor: AccountActorContext): void {
  if (actor.actorRole !== 'super_admin') {
    throw new Error('Unauthorized: Only Super Administrators may manage administrator accounts.');
  }
}

function countActiveSuperAdmins(records: DevAccountRecord[], excludingId?: string): number {
  return records.filter(
    (r) => r.role === 'super_admin' && r.status === 'active' && r.id !== excludingId,
  ).length;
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

  async createAdminAccount(
    input: CreateAdminInput,
    actor: AccountActorContext,
  ): Promise<UserAccount> {
    assertSuperAdminActor(actor);

    const fullName = input.fullName.trim();
    const username = input.username.trim().toLowerCase();
    const groupName = input.groupName?.trim() || 'Darul Hasanath Administration';
    const status: AccountStatus = input.status ?? 'active';
    const password = input.initialPassword.trim();

    if (!fullName) throw new Error('Full name is required.');
    if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
      throw new Error(
        'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.',
      );
    }
    if (password.length < 6) {
      throw new Error('Initial password must be at least 6 characters.');
    }
    if (input.role !== 'admin' && input.role !== 'super_admin') {
      throw new Error('Administrator role must be admin or super_admin.');
    }

    const records = loadDevAccountRecords();
    if (records.some((r) => r.username.toLowerCase() === username)) {
      throw new Error(`Username "@${username}" is already in use.`);
    }

    const created: DevAccountRecord = {
      id: `usr-${input.role}-${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`,
      fullName,
      username,
      devPassword: password,
      role: input.role,
      status,
      groupName,
      avatarInitials: makeInitials(fullName),
      createdAt: new Date().toISOString(),
    };

    saveDevAccountRecords([...records, created]);
    const safe = stripDevPassword(created);

    // NEVER log plaintext passwords
    appendAccountAudit({
      accountId: safe.id,
      username: safe.username,
      action: 'admin_created',
      newSummary: `${safe.fullName} (@${safe.username}) · Role: ${safe.role} · Status: ${safe.status}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: `Provisioned ${safe.role} account.`,
    });

    return safe;
  },

  async updateAdminAccount(
    id: string,
    input: UpdateAdminInput,
    actor: AccountActorContext,
  ): Promise<UserAccount> {
    assertSuperAdminActor(actor);

    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Administrator account not found: ${id}`);

    const existing = records[idx];
    if (existing.role !== 'admin' && existing.role !== 'super_admin') {
      throw new Error('Selected account is not an administrator account.');
    }

    const fullName = input.fullName.trim();
    const username = input.username.trim().toLowerCase();
    const groupName = input.groupName?.trim() || existing.groupName;

    if (!fullName) throw new Error('Full name is required.');
    if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
      throw new Error(
        'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.',
      );
    }
    if (records.some((r) => r.id !== id && r.username.toLowerCase() === username)) {
      throw new Error(`Username "@${username}" is already in use.`);
    }

    // Protect the last active Super Admin from demotion
    if (existing.role === 'super_admin' && input.role !== 'super_admin') {
      if (existing.status === 'active' && countActiveSuperAdmins(records, existing.id) === 0) {
        throw new Error('Cannot demote the last active Super Administrator.');
      }
    }

    const updated: DevAccountRecord = {
      ...existing,
      fullName,
      username,
      role: input.role,
      groupName,
      avatarInitials: makeInitials(fullName),
    };

    records[idx] = updated;
    saveDevAccountRecords(records);

    const safePrev = stripDevPassword(existing);
    const safeNext = stripDevPassword(updated);

    appendAccountAudit({
      accountId: safeNext.id,
      username: safeNext.username,
      action: 'admin_updated',
      previousSummary: `${safePrev.fullName} (@${safePrev.username}) · Role: ${safePrev.role}`,
      newSummary: `${safeNext.fullName} (@${safeNext.username}) · Role: ${safeNext.role}`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: input.reason?.trim() || 'Administrator profile updated by Super Admin.',
    });

    return safeNext;
  },

  async changeAdminAccountStatus(
    id: string,
    status: AccountStatus,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<UserAccount> {
    assertSuperAdminActor(actor);

    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Administrator account not found: ${id}`);

    const existing = records[idx];
    if (existing.role !== 'admin' && existing.role !== 'super_admin') {
      throw new Error('Selected account is not an administrator account.');
    }

    const previousStatus = existing.status;
    if (previousStatus === status) return stripDevPassword(existing);

    // Protect the last active Super Admin from deactivation or suspension
    if (existing.role === 'super_admin' && status !== 'active') {
      if (countActiveSuperAdmins(records, existing.id) === 0) {
        throw new Error('Cannot deactivate or suspend the last active Super Administrator.');
      }
    }

    const updated: DevAccountRecord = { ...existing, status };
    records[idx] = updated;
    saveDevAccountRecords(records);

    let action: AccountAuditAction = 'admin_updated';
    if (status === 'suspended') action = 'suspended';
    else if (status === 'inactive') action = 'deactivated';
    else if (status === 'active') {
      action = previousStatus === 'suspended' ? 'reactivated' : 'activated';
    }

    appendAccountAudit({
      accountId: updated.id,
      username: updated.username,
      action,
      previousSummary: `Status: ${previousStatus} (${updated.role})`,
      newSummary: `Status: ${status} (${updated.role})`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason:
        reason?.trim() ||
        `Administrator status changed from ${previousStatus} to ${status}.`,
    });

    return stripDevPassword(updated);
  },

  async resetAdminPassword(
    id: string,
    newPassword: string,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<void> {
    assertSuperAdminActor(actor);

    const trimmed = newPassword.trim();
    if (trimmed.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }

    const records = loadDevAccountRecords();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Administrator account not found: ${id}`);

    const existing = records[idx];
    if (existing.role !== 'admin' && existing.role !== 'super_admin') {
      throw new Error('Selected account is not an administrator account.');
    }

    records[idx] = { ...existing, devPassword: trimmed };
    saveDevAccountRecords(records);

    // NEVER log plaintext passwords
    appendAccountAudit({
      accountId: existing.id,
      username: existing.username,
      action: 'admin_password_reset',
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: reason?.trim() || 'Development mock administrator password reset by Super Admin.',
    });
  },
};
