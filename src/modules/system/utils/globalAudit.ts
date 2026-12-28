import type { AccountAuditLog, UserAccount, UserRole } from '../../../types';
import type { CompetitionAuditLog, PrizeAndRulesAuditLog } from '../../competition';
import type { ExportTablePayload } from '../../competition/utils/reportExportUtils';
import type { RecitationAuditLog } from '../../recitation/types';
import type { SystemSettingsAuditLog } from '../types/settings';

export type GlobalAuditSource =
  | 'account'
  | 'recitation'
  | 'competition'
  | 'prize_rules'
  | 'system_settings';

export interface GlobalAuditEntry {
  id: string;
  source: GlobalAuditSource;
  action: string;
  target: string;
  actorName: string;
  actorRole: UserRole;
  details: string;
  timestamp: string;
  affectedStudent?: string;
  competitionId?: string;
  groupName?: string;
}

export interface GlobalAuditFilter {
  actor?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  affectedStudent?: string;
  competitionId?: string;
  groupName?: string;
  source?: GlobalAuditSource | 'all';
}

export function aggregateGlobalAuditLogs(params: {
  accountLogs: AccountAuditLog[];
  recitationLogs: RecitationAuditLog[];
  competitionLogs: CompetitionAuditLog[];
  prizeLogs: PrizeAndRulesAuditLog[];
  settingsLogs?: SystemSettingsAuditLog[];
  accountsById?: Map<string, UserAccount>;
  recitationStudentByRecordId?: Map<string, { studentName: string; groupName?: string }>;
}): GlobalAuditEntry[] {
  const entries: GlobalAuditEntry[] = [];

  for (const l of params.accountLogs) {
    const account = params.accountsById?.get(l.accountId);
    entries.push({
      id: l.id,
      source: 'account',
      action: l.action,
      target: l.username,
      actorName: l.actorName,
      actorRole: l.actorRole,
      details: [l.reason, l.previousSummary ? `From: ${l.previousSummary}` : '', l.newSummary ? `To: ${l.newSummary}` : '']
        .filter(Boolean)
        .join(' · '),
      timestamp: l.timestamp,
      affectedStudent: account?.role === 'student' ? `${account.fullName} (@${account.username})` : l.username,
      groupName: account?.groupName || (l.action.startsWith('group_') ? l.newSummary : undefined),
    });
  }

  for (const l of params.recitationLogs) {
    const meta = params.recitationStudentByRecordId?.get(l.recordId);
    entries.push({
      id: l.id,
      source: 'recitation',
      action: l.action,
      target: l.recordId,
      actorName: l.actorName ?? l.actorId,
      actorRole: l.actorRole,
      details: [l.reason, l.previousSummary ? `From: ${l.previousSummary}` : '', l.newSummary ? `To: ${l.newSummary}` : '']
        .filter(Boolean)
        .join(' · '),
      timestamp: l.timestamp,
      affectedStudent: meta?.studentName,
      groupName: meta?.groupName,
    });
  }

  for (const l of params.competitionLogs) {
    entries.push({
      id: l.id,
      source: 'competition',
      action: l.action,
      target: l.competitionName,
      actorName: l.actorName,
      actorRole: l.actorRole,
      details: [l.reason, l.newSummary].filter(Boolean).join(' · '),
      timestamp: l.timestamp,
      competitionId: l.competitionId,
    });
  }

  for (const l of params.prizeLogs) {
    entries.push({
      id: l.id,
      source: 'prize_rules',
      action: l.action,
      target: l.targetName,
      actorName: l.actorName,
      actorRole: l.actorRole,
      details: [l.previousValues ? `From: ${l.previousValues}` : '', l.newValues ? `To: ${l.newValues}` : '']
        .filter(Boolean)
        .join(' · '),
      timestamp: l.timestamp,
      competitionId: l.competitionId,
    });
  }

  for (const l of params.settingsLogs ?? []) {
    entries.push({
      id: l.id,
      source: 'system_settings',
      action: l.action,
      target: l.section,
      actorName: l.actorName,
      actorRole: l.actorRole,
      details: [l.reason, `From: ${l.previousSummary}`, `To: ${l.newSummary}`]
        .filter(Boolean)
        .join(' · '),
      timestamp: l.timestamp,
    });
  }

  return entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function buildGlobalAuditExportPayload(entries: GlobalAuditEntry[]): ExportTablePayload {
  return {
    title: 'Global Audit Log',
    subtitle: 'Darul Hasanath · Read-only export (credentials & passwords excluded)',
    fileNameBase: 'darul-hasanath-global-audit',
    headers: [
      'Event ID',
      'Timestamp',
      'Module',
      'Action',
      'Entity / Target',
      'Actor',
      'Role',
      'Details',
    ],
    rows: entries.map((e) => [
      e.id,
      e.timestamp,
      e.source,
      e.action,
      e.target,
      e.actorName,
      e.actorRole,
      e.details,
    ]),
  };
}

export function filterGlobalAuditLogs(
  entries: GlobalAuditEntry[],
  filter: GlobalAuditFilter,
): GlobalAuditEntry[] {
  const actorQ = filter.actor?.trim().toLowerCase() ?? '';
  const actionQ = filter.action?.trim().toLowerCase() ?? '';
  const studentQ = filter.affectedStudent?.trim().toLowerCase() ?? '';
  const groupQ = filter.groupName?.trim().toLowerCase() ?? '';

  return entries.filter((e) => {
    if (filter.source && filter.source !== 'all' && e.source !== filter.source) return false;
    if (actorQ && !e.actorName.toLowerCase().includes(actorQ)) return false;
    if (actionQ && actionQ !== 'all' && e.action.toLowerCase() !== actionQ) return false;
    if (filter.competitionId && filter.competitionId !== 'all' && e.competitionId !== filter.competitionId) {
      return false;
    }
    if (studentQ) {
      const hay = `${e.affectedStudent ?? ''} ${e.target} ${e.details}`.toLowerCase();
      if (!hay.includes(studentQ)) return false;
    }
    if (groupQ) {
      const hay = `${e.groupName ?? ''} ${e.details}`.toLowerCase();
      if (!hay.includes(groupQ)) return false;
    }
    if (filter.dateFrom) {
      const day = e.timestamp.slice(0, 10);
      if (day < filter.dateFrom) return false;
    }
    if (filter.dateTo) {
      const day = e.timestamp.slice(0, 10);
      if (day > filter.dateTo) return false;
    }
    return true;
  });
}
