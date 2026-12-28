import { readStorage, writeStorage } from '../../../services/storage';
import {
  loadDevAccountRecords,
  saveDevAccountRecords,
} from '../../../services/mock/accountService';
import type { AccountActorContext, AccountAuditAction, AccountAuditLog } from '../../../types';
import type { CreateGroupInput, StudentGroup, UpdateGroupInput } from '../types/group';

const GROUPS_KEY = 'student_groups_v1';
const ACCOUNT_AUDIT_KEY = 'dev_account_audit_logs';

export const INITIAL_STUDENT_GROUPS: StudentGroup[] = [
  {
    id: 'grp-youth',
    name: 'Al-Huda Youth Circle',
    description: 'Primary Ramadan Quran recitation circle for youth students.',
    status: 'active',
    createdAt: '2026-02-10T08:00:00Z',
    updatedAt: '2026-02-10T08:00:00Z',
  },
  {
    id: 'grp-evening',
    name: 'Evening Circle',
    description: 'After-Maghrib reading and revision group.',
    status: 'active',
    createdAt: '2026-02-12T08:00:00Z',
    updatedAt: '2026-02-12T08:00:00Z',
  },
  {
    id: 'grp-fajr',
    name: 'Fajr Study Group',
    description: 'Early-morning sequential Khatm cohort.',
    status: 'active',
    createdAt: '2026-02-14T08:00:00Z',
    updatedAt: '2026-02-14T08:00:00Z',
  },
];

function loadGroups(): StudentGroup[] {
  const saved = readStorage<StudentGroup[] | null>(GROUPS_KEY, null);
  return saved ? saved.map((g) => ({ ...g })) : INITIAL_STUDENT_GROUPS.map((g) => ({ ...g }));
}

function saveGroups(groups: StudentGroup[]): void {
  writeStorage(GROUPS_KEY, groups);
}

function assertAdminActor(actor: AccountActorContext): void {
  if (actor.actorRole !== 'admin' && actor.actorRole !== 'super_admin') {
    throw new Error('Unauthorized: Only administrators may manage student groups.');
  }
}

function appendAudit(entry: Omit<AccountAuditLog, 'id' | 'timestamp'>): void {
  const logs = readStorage<AccountAuditLog[]>(ACCOUNT_AUDIT_KEY, []);
  const next: AccountAuditLog = {
    ...entry,
    id: `AAUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: new Date().toISOString(),
  };
  writeStorage(ACCOUNT_AUDIT_KEY, [next, ...logs]);
}

/**
 * Local replaceable Student Group Management service.
 * Enforces single group per student and never modifies recitation records or Khatms.
 */
export const groupService = {
  async listGroups(): Promise<StudentGroup[]> {
    return loadGroups().sort((a, b) => a.name.localeCompare(b.name));
  },

  async getGroupById(id: string): Promise<StudentGroup | null> {
    return loadGroups().find((g) => g.id === id) ?? null;
  },

  async createGroup(input: CreateGroupInput, actor: AccountActorContext): Promise<StudentGroup> {
    assertAdminActor(actor);

    const name = input.name.trim();
    if (!name) throw new Error('Group name is required.');

    const groups = loadGroups();
    if (groups.some((g) => g.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`A group named "${name}" already exists.`);
    }

    const now = new Date().toISOString();
    const created: StudentGroup = {
      id: `grp-${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`,
      name,
      description: input.description?.trim() ?? '',
      status: input.status ?? 'active',
      createdAt: now,
      updatedAt: now,
    };

    saveGroups([...groups, created]);

    appendAudit({
      accountId: created.id,
      username: created.name,
      action: 'group_created',
      newSummary: `Group "${created.name}" (${created.status})`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: created.description || 'Group created by administrator.',
    });

    return created;
  },

  async updateGroup(
    id: string,
    input: UpdateGroupInput,
    actor: AccountActorContext,
  ): Promise<StudentGroup> {
    assertAdminActor(actor);

    const groups = loadGroups();
    const idx = groups.findIndex((g) => g.id === id);
    if (idx === -1) throw new Error(`Group not found: ${id}`);

    const existing = groups[idx];
    const name = input.name.trim();
    if (!name) throw new Error('Group name is required.');

    if (groups.some((g) => g.id !== id && g.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`A group named "${name}" already exists.`);
    }

    const updated: StudentGroup = {
      ...existing,
      name,
      description: input.description !== undefined ? input.description.trim() : existing.description,
      status: input.status ?? existing.status,
      updatedAt: new Date().toISOString(),
    };

    groups[idx] = updated;
    saveGroups(groups);

    // If renamed, keep all assigned students linked without creating duplicates or orphans
    if (existing.name !== updated.name) {
      const accounts = loadDevAccountRecords();
      const synced = accounts.map((acc) =>
        acc.role === 'student' && acc.groupName === existing.name
          ? { ...acc, groupName: updated.name }
          : acc,
      );
      saveDevAccountRecords(synced);
    }

    appendAudit({
      accountId: updated.id,
      username: updated.name,
      action: 'group_updated',
      previousSummary: `"${existing.name}" (${existing.status})`,
      newSummary: `"${updated.name}" (${updated.status})`,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      reason: input.reason?.trim() || 'Group details updated.',
    });

    return updated;
  },

  /**
   * Assigns, transfers, or removes (empty `targetGroupName`) one or more students.
   * Enforces a single canonical group per student and never alters Quran progress.
   */
  async assignStudentsToGroup(
    studentIds: string[],
    targetGroupName: string,
    actor: AccountActorContext,
    reason?: string,
  ): Promise<number> {
    assertAdminActor(actor);

    const uniqueIds = Array.from(new Set(studentIds));
    if (uniqueIds.length === 0) return 0;

    const normalizedTarget = targetGroupName.trim();
    if (normalizedTarget) {
      const groups = loadGroups();
      if (!groups.some((g) => g.name.toLowerCase() === normalizedTarget.toLowerCase())) {
        throw new Error(`Target group "${normalizedTarget}" does not exist.`);
      }
    }

    const accounts = loadDevAccountRecords();
    let changedCount = 0;

    for (let i = 0; i < accounts.length; i += 1) {
      const acc = accounts[i];
      if (acc.role !== 'student') continue;
      if (!uniqueIds.includes(acc.id)) continue;

      const prevGroup = acc.groupName || '';
      if (prevGroup === normalizedTarget) continue;

      accounts[i] = { ...acc, groupName: normalizedTarget };
      changedCount += 1;

      let action: AccountAuditAction = 'group_assigned';
      if (!normalizedTarget) action = 'group_removed';
      else if (prevGroup) action = 'group_transferred';

      appendAudit({
        accountId: acc.id,
        username: acc.username,
        action,
        previousSummary: prevGroup ? `Group: ${prevGroup}` : 'Unassigned',
        newSummary: normalizedTarget ? `Group: ${normalizedTarget}` : 'Unassigned',
        actorId: actor.actorId,
        actorName: actor.actorName,
        actorRole: actor.actorRole,
        reason:
          reason?.trim() ||
          (action === 'group_removed'
            ? 'Removed from group.'
            : action === 'group_transferred'
              ? `Transferred from ${prevGroup} to ${normalizedTarget}.`
              : `Assigned to ${normalizedTarget}.`),
      });
    }

    if (changedCount > 0) {
      saveDevAccountRecords(accounts);
    }

    return changedCount;
  },
};
