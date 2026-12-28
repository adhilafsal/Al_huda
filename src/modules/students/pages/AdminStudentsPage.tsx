import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  History,
  KeyRound,
  PauseCircle,
  Search,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../../../components/layout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  ProgressBar,
  Select,
  StatCard,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useRecitation } from '../../../context/RecitationContext';
import { services } from '../../../services';
import type {
  AccountActorContext,
  AccountAuditLog,
  AccountStatus,
  CreateStudentInput,
  UpdateStudentInput,
  UserAccount,
} from '../../../types';
import { groupService, type StudentGroup } from '../../groups';
import { computeStudentSequentialProgress } from '../../progress/utils';
import { useQuranMetadata } from '../../quran';
import { useNavigate } from 'react-router-dom';
import {
  AccountStatusBadge,
  ConfirmStatusDialog,
  PasswordResetModal,
  StudentAuditModal,
  StudentFormModal,
} from '../components';
import {
  buildStudentsExportCsv,
  buildStudentsExportWorkbook,
  downloadWorkbook,
  triggerBlobDownload,
  type StudentExportRow,
} from '../utils';

type SortOption = 'name_asc' | 'name_desc' | 'newest' | 'khatms_desc' | 'progress_desc';

const PAGE_SIZE = 8;

export function AdminStudentsPage() {
  const { user } = useAuth();
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();
  const navigate = useNavigate();

  const [students, setStudents] = useState<UserAccount[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [auditLogs, setAuditLogs] = useState<AccountAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [bulkGroupTarget, setBulkGroupTarget] = useState('');
  const [confirmBulkGroup, setConfirmBulkGroup] = useState<string | null>(null);
  const [detailsStudent, setDetailsStudent] = useState<UserAccount | null>(null);
  const [exportScope, setExportScope] = useState<
    'all' | 'active' | 'inactive' | 'suspended' | 'selected' | 'filtered'
  >('filtered');
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'csv'>('xlsx');

  // Filters, sorting, pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('name_asc');
  const [page, setPage] = useState(1);

  // Active modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<UserAccount | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<UserAccount | null>(null);
  const [statusConfirm, setStatusConfirm] = useState<{
    student: UserAccount;
    targetStatus: AccountStatus;
  } | null>(null);
  const [auditTarget, setAuditTarget] = useState<UserAccount | 'all' | null>(null);

  const actor = useMemo<AccountActorContext | null>(
    () =>
      user
        ? {
            actorId: user.id,
            actorName: user.fullName,
            actorRole: user.role,
          }
        : null,
    [user],
  );

  const refreshStudents = useCallback(async () => {
    const [list, groupList, logs] = await Promise.all([
      services.accounts.listAccounts({ role: 'student' }),
      groupService.listGroups(),
      services.accounts.listAccountAuditLogs(),
    ]);
    setStudents(list);
    setGroups(groupList);
    setAuditLogs(logs);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void refreshStudents();
  }, [refreshStudents]);

  const showToast = (message: string) => {
    setFeedback(message);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  // Enrich each student strictly with real Phase 5 sequential Khatm progress (no invented stats)
  const enrichedStudents = useMemo(() => {
    return students.map((student) => {
      const progress = computeStudentSequentialProgress(student.id, records, engine ?? undefined);
      return { student, progress };
    });
  }, [students, records, engine]);

  const summary = useMemo(() => {
    return {
      total: students.length,
      active: students.filter((s) => s.status === 'active').length,
      inactive: students.filter((s) => s.status === 'inactive').length,
      suspended: students.filter((s) => s.status === 'suspended').length,
    };
  }, [students]);

  const existingGroups = useMemo(() => {
    return Array.from(
      new Set([
        ...groups.map((g) => g.name),
        ...students.map((s) => s.groupName).filter(Boolean),
      ]),
    ).sort();
  }, [groups, students]);

  const filteredSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedStudents.filter(({ student }) => {
      if (statusFilter !== 'all' && student.status !== statusFilter) return false;
      if (groupFilter !== 'all' && student.groupName !== groupFilter) return false;
      if (q) {
        const hit =
          student.fullName.toLowerCase().includes(q) ||
          student.username.toLowerCase().includes(q) ||
          (student.studentId ?? '').toLowerCase().includes(q) ||
          student.groupName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'name_desc':
          return b.student.fullName.localeCompare(a.student.fullName);
        case 'newest':
          return b.student.createdAt.localeCompare(a.student.createdAt);
        case 'khatms_desc':
          if (b.progress.completedKhatms !== a.progress.completedKhatms) {
            return b.progress.completedKhatms - a.progress.completedKhatms;
          }
          return b.progress.currentKhatmAyahsCompleted - a.progress.currentKhatmAyahsCompleted;
        case 'progress_desc':
          return b.progress.currentKhatmPercentage - a.progress.currentKhatmPercentage;
        case 'name_asc':
        default:
          return a.student.fullName.localeCompare(b.student.fullName);
      }
    });

    return list;
  }, [enrichedStudents, search, statusFilter, groupFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredSorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, groupFilter, sortBy]);

  const handleCreate = async (input: CreateStudentInput) => {
    if (!actor) return;
    const created = await services.accounts.createStudent(input, actor);
    await refreshStudents();
    showToast(`Created student account for ${created.fullName} (@${created.username}).`);
  };

  const handleUpdate = async (id: string, input: UpdateStudentInput) => {
    if (!actor) return;
    const updated = await services.accounts.updateStudent(id, input, actor);
    await refreshStudents();
    showToast(`Updated ${updated.fullName}. Historical Khatms and records preserved.`);
  };

  const handleStatusConfirm = async (reason?: string) => {
    if (!actor || !statusConfirm) return;
    const updated = await services.accounts.changeAccountStatus(
      statusConfirm.student.id,
      statusConfirm.targetStatus,
      actor,
      reason,
    );
    await refreshStudents();
    showToast(
      `Account @${updated.username} is now ${updated.status}. Progress history preserved.`,
    );
  };

  const handlePasswordReset = async (newPassword: string, reason?: string) => {
    if (!actor || !passwordTarget) return;
    await services.accounts.resetStudentPassword(passwordTarget.id, newPassword, actor, reason);
    await refreshStudents();
    showToast(`Password reset for @${passwordTarget.username} (mock dev auth updated).`);
  };

  const handleExport = () => {
    let sourceList = enrichedStudents;
    if (exportScope === 'active') sourceList = enrichedStudents.filter((e) => e.student.status === 'active');
    else if (exportScope === 'inactive') sourceList = enrichedStudents.filter((e) => e.student.status === 'inactive');
    else if (exportScope === 'suspended') sourceList = enrichedStudents.filter((e) => e.student.status === 'suspended');
    else if (exportScope === 'selected') sourceList = enrichedStudents.filter((e) => selectedIds.has(e.student.id));
    else if (exportScope === 'filtered') sourceList = filteredSorted;

    const rows: StudentExportRow[] = sourceList.map(({ student, progress }) => ({
      fullName: student.fullName,
      username: student.username,
      studentId: student.studentId,
      groupName: student.groupName,
      status: student.status,
      completedKhatms: progress.completedKhatms,
      currentKhatmNumber: progress.currentKhatmNumber,
      currentKhatmPercentage: progress.currentKhatmPercentage,
      createdAt: student.createdAt,
    }));

    const stamp = new Date().toISOString().slice(0, 10);
    if (exportFormat === 'xlsx') {
      downloadWorkbook(
        buildStudentsExportWorkbook(rows),
        `students-${exportScope}-${stamp}.xlsx`,
      );
    } else {
      triggerBlobDownload(
        buildStudentsExportCsv(rows),
        `students-${exportScope}-${stamp}.csv`,
        'text/csv;charset=utf-8',
      );
    }
    setShowExportPanel(false);
    showToast(`Exported ${rows.length} student(s) as ${exportFormat.toUpperCase()} (no passwords included).`);
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allPageSelected =
    paginatedRows.length > 0 && paginatedRows.every(({ student }) => selectedIds.has(student.id));

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const { student } of paginatedRows) next.delete(student.id);
      } else {
        for (const { student } of paginatedRows) next.add(student.id);
      }
      return next;
    });
  };

  const visibleAuditLogs = useMemo(() => {
    if (!auditTarget) return [];
    if (auditTarget === 'all') return auditLogs;
    return auditLogs.filter((l) => l.accountId === auditTarget.id);
  }, [auditTarget, auditLogs]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Management"
        subtitle="Darul Hasanath · Manage student accounts, study groups, access status, and password resets"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() => setShowExportPanel((prev) => !prev)}
            >
              Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => navigate('/admin/students/import')}
            >
              Bulk Import
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<History className="w-3.5 h-3.5" />}
              onClick={() => setAuditTarget('all')}
            >
              Audit Log ({auditLogs.length})
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="w-3.5 h-3.5" />}
              onClick={() => setShowCreateModal(true)}
            >
              Add Student
            </Button>
          </>
        }
      />

      {showExportPanel && (
        <Card variant="tinted" padding="md">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-md">
              <Select
                label="Export Scope"
                value={exportScope}
                onChange={(e) => setExportScope(e.target.value as typeof exportScope)}
                options={[
                  { value: 'filtered', label: `Filtered List (${filteredSorted.length})` },
                  { value: 'all', label: `All Students (${enrichedStudents.length})` },
                  { value: 'active', label: `Active (${summary.active})` },
                  { value: 'inactive', label: `Inactive (${summary.inactive})` },
                  { value: 'suspended', label: `Suspended (${summary.suspended})` },
                  {
                    value: 'selected',
                    label: `Selected (${selectedIds.size})`,
                    disabled: selectedIds.size === 0,
                  },
                ]}
              />
              <Select
                label="Format"
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'xlsx' | 'csv')}
                options={[
                  { value: 'xlsx', label: 'Excel (.xlsx)' },
                  { value: 'csv', label: 'CSV (.csv)' },
                ]}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => setShowExportPanel(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleExport}
              >
                Download File
              </Button>
            </div>
          </div>
          <p className="text-[11px] text-ink-muted mt-2">
            Exports exclude passwords and sensitive credentials. CSV cells are protected against formula injection.
          </p>
        </Card>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[12px] bg-primary-soft border border-[#cde3d4] px-4 py-2.5 text-xs font-medium text-primary"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* 4 Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          featured
          label="Total Students"
          value={summary.total}
          tone="sage"
          progress={summary.total ? Math.round((summary.active / summary.total) * 100) : 0}
          icon={<Users className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Active Students"
          value={summary.active}
          tone="emerald"
          icon={<UserCheck className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Inactive Students"
          value={summary.inactive}
          tone="blue"
          icon={<PauseCircle className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Suspended Students"
          value={summary.suspended}
          tone="amber"
          icon={<Ban className="w-4.5 h-4.5" />}
        />
      </section>

      {/* Bulk Group Assignment Bar (appears when 1+ students selected) */}
      {selectedIds.size > 0 && actor && (
        <Card variant="tinted" padding="sm" className="sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-semibold text-ink">
            {selectedIds.size} student{selectedIds.size === 1 ? '' : 's'} selected
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkGroupTarget}
              onChange={(e) => setBulkGroupTarget(e.target.value)}
              aria-label="Target group for bulk assignment"
              className="h-8 rounded-[9px] border border-border-strong bg-surface px-2.5 text-xs text-ink"
            >
              <option value="">Choose group…</option>
              {groups
                .filter((g) => g.status === 'active')
                .map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name}
                  </option>
                ))}
            </select>
            <Button
              size="sm"
              variant="primary"
              disabled={!bulkGroupTarget}
              onClick={() => setConfirmBulkGroup(bulkGroupTarget)}
            >
              Assign / Move
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirmBulkGroup('')}
            >
              Remove Group
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              Clear
            </Button>
          </div>
        </Card>
      )}

      {/* Search, Filter & Sort Controls */}
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            label="Search Students"
            placeholder="Name, username, ID, or group…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" />}
          />
          <Select
            label="Account Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'suspended', label: 'Suspended' },
            ]}
          />
          <Select
            label="Study Group"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Groups' },
              ...existingGroups.map((g) => ({ value: g, label: g })),
            ]}
          />
          <Select
            label="Sort By"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            options={[
              { value: 'name_asc', label: 'Name (A → Z)' },
              { value: 'name_desc', label: 'Name (Z → A)' },
              { value: 'newest', label: 'Newest Registered' },
              { value: 'khatms_desc', label: 'Completed Khatms' },
              { value: 'progress_desc', label: 'Current Cycle %' },
            ]}
          />
        </div>
      </Card>

      {/* Students Table */}
      {isLoading ? (
        <Card padding="lg" className="text-center text-sm text-ink-muted py-12">
          Loading student accounts…
        </Card>
      ) : paginatedRows.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No matching students"
          description="Try clearing your search or filter selections, or add a new student account."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setGroupFilter('all');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-inset border-b border-border text-ink-muted font-semibold">
                  <th className="py-3 pl-4 pr-2 w-8">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectPage}
                      aria-label="Select all students on this page"
                      className="accent-primary w-3.5 h-3.5 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Student ID & Group</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Khatms</th>
                  <th className="py-3 px-4">Partial Progress</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {paginatedRows.map(({ student, progress }) => (
                  <tr key={student.id} className="hover:bg-surface-hover/70 transition-colors">
                    <td className="py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(student.id)}
                        onChange={() => toggleSelectRow(student.id)}
                        aria-label={`Select ${student.fullName}`}
                        className="accent-primary w-3.5 h-3.5 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-full bg-primary-soft text-primary text-[11px] font-bold flex items-center justify-center shrink-0">
                          {student.avatarInitials}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-ink truncate">{student.fullName}</div>
                          <div className="text-[11px] text-ink-muted">@{student.username}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-mono font-semibold text-ink">
                        {student.studentId ?? '—'}
                      </div>
                      <div className="text-[11px] text-ink-muted">{student.groupName}</div>
                    </td>

                    <td className="py-3 px-4">
                      <AccountStatusBadge status={student.status} />
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Badge variant={progress.completedKhatms > 0 ? 'emerald' : 'neutral'}>
                        {progress.completedKhatms}
                      </Badge>
                    </td>

                    <td className="py-3 px-4 w-44">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={progress.currentKhatmPercentage} tone="emerald" size="xs" />
                        <span className="tabular-nums font-semibold text-ink-secondary w-11 text-right">
                          {progress.currentKhatmPercentage}%
                        </span>
                      </div>
                      <div className="text-[10.5px] text-ink-muted tabular-nums mt-0.5">
                        Khatm #{progress.currentKhatmNumber} · {progress.currentKhatmAyahsCompleted.toLocaleString()} ayahs
                      </div>
                    </td>

                    <td className="py-3 px-4 tabular-nums text-ink-muted whitespace-nowrap">
                      {new Date(student.createdAt).toLocaleDateString()}
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                        <button
                          type="button"
                          title="Account details"
                          aria-label={`View details for ${student.fullName}`}
                          onClick={() => setDetailsStudent(student)}
                          className="p-1.5 rounded-[8px] text-ink-secondary hover:bg-surface-hover hover:text-ink cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Edit student"
                          aria-label={`Edit ${student.fullName}`}
                          onClick={() => setEditingStudent(student)}
                          className="p-1.5 rounded-[8px] text-ink-secondary hover:bg-surface-hover hover:text-ink cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Reset password"
                          aria-label={`Reset password for ${student.fullName}`}
                          onClick={() => setPasswordTarget(student)}
                          className="p-1.5 rounded-[8px] text-ink-secondary hover:bg-surface-hover hover:text-ink cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        {student.status !== 'active' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setStatusConfirm({ student, targetStatus: 'active' })
                            }
                          >
                            {student.status === 'suspended' ? 'Reactivate' : 'Activate'}
                          </Button>
                        )}
                        {student.status === 'active' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setStatusConfirm({ student, targetStatus: 'inactive' })
                              }
                            >
                              Deactivate
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                setStatusConfirm({ student, targetStatus: 'suspended' })
                              }
                            >
                              Suspend
                            </Button>
                          </>
                        )}
                        <button
                          type="button"
                          title="View audit history"
                          aria-label={`View audit log for ${student.fullName}`}
                          onClick={() => setAuditTarget(student)}
                          className="p-1.5 rounded-[8px] text-ink-muted hover:bg-surface-hover hover:text-ink cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-border/80 bg-surface-inset/50 text-xs text-ink-muted">
            <span className="tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredSorted.length)} of {filteredSorted.length}{' '}
              students
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Prev
              </Button>
              <span className="tabular-nums font-medium text-ink">
                {safePage} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Modals */}
      {showCreateModal && (
        <StudentFormModal
          mode="create"
          existingGroups={existingGroups}
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreate}
        />
      )}

      {editingStudent && (
        <StudentFormModal
          mode="edit"
          initialStudent={editingStudent}
          existingGroups={existingGroups}
          onClose={() => setEditingStudent(null)}
          onUpdate={handleUpdate}
        />
      )}

      {passwordTarget && (
        <PasswordResetModal
          student={passwordTarget}
          onClose={() => setPasswordTarget(null)}
          onConfirm={handlePasswordReset}
        />
      )}

      {statusConfirm && (
        <ConfirmStatusDialog
          student={statusConfirm.student}
          targetStatus={statusConfirm.targetStatus}
          onClose={() => setStatusConfirm(null)}
          onConfirm={handleStatusConfirm}
        />
      )}

      {auditTarget && (
        <StudentAuditModal
          student={auditTarget === 'all' ? undefined : auditTarget}
          logs={visibleAuditLogs}
          onClose={() => setAuditTarget(null)}
        />
      )}

      {detailsStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Account details for ${detailsStudent.fullName}`}
        >
          <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-md overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
              <div>
                <h2 className="text-lg font-bold text-ink">{detailsStudent.fullName}</h2>
                <p className="text-xs text-ink-muted">Darul Hasanath · @{detailsStudent.username}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsStudent(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-2.5 text-xs">
              {[
                ['Institution', 'Darul Hasanath'],
                ['Student ID', detailsStudent.studentId ?? '—'],
                ['Group', detailsStudent.groupName || 'Unassigned'],
                ['Role', detailsStudent.role],
                ['Status', detailsStudent.status],
                ['Registered', new Date(detailsStudent.createdAt).toLocaleString()],
                [
                  'Last Login',
                  detailsStudent.lastLoginAt
                    ? new Date(detailsStudent.lastLoginAt).toLocaleString()
                    : 'Not signed in yet',
                ],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between rounded-[10px] bg-surface-inset border border-border/70 px-3 py-2"
                >
                  <span className="text-ink-muted font-medium">{k}</span>
                  <span className="font-semibold text-ink">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {confirmBulkGroup !== null && actor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-border rounded-[18px] card-shadow w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">
              {confirmBulkGroup ? `Assign to "${confirmBulkGroup}"` : 'Remove Group Assignment'}
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Apply this change to <strong>{selectedIds.size}</strong> selected student(s)? All
              recitation records and completed Khatms remain completely preserved.
            </p>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setConfirmBulkGroup(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const target = confirmBulkGroup;
                  const ids = Array.from(selectedIds);
                  setConfirmBulkGroup(null);
                  void groupService.assignStudentsToGroup(ids, target, actor).then(async (changed) => {
                    setSelectedIds(new Set());
                    setBulkGroupTarget('');
                    await refreshStudents();
                    showToast(
                      target
                        ? `Updated group to "${target}" for ${changed} student(s).`
                        : `Removed group assignment for ${changed} student(s).`,
                    );
                  });
                }}
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
