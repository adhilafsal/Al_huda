import {
  ArrowRightLeft,
  Award,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FolderPlus,
  Layers,
  Search,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { PageHeader } from '../../../components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  ProgressBar,
  Select,
  StatCard,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useRecitation } from '../../../context/RecitationContext';
import { services } from '../../../services';
import type { AccountActorContext, UserAccount } from '../../../types';
import {
  buildDailyCampaignExportData,
  downloadExportReport,
  downloadSeparateClassPdfs,
} from '../../competition/utils/reportExportUtils';
import { useAdminDailyCampaign } from '../../progress/hooks/useDailyTarget';
import { getTodayDateInTimeZone } from '../../progress/utils/dailyTargetEngine';
import { useQuranMetadata } from '../../quran';
import { AccountStatusBadge } from '../../students/components';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import { groupService } from '../services/groupService';
import type { GroupStatistics, GroupStatus, StudentGroup } from '../types/group';
import { computeGroupDashboardSummary } from '../utils/groupStats';

export function AdminGroupsPage() {
  const { user } = useAuth();
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();

  const settings = getSystemSettingsSync();
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [students, setStudents] = useState<UserAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dailyReportDate, setDailyReportDate] = useState(() =>
    getTodayDateInTimeZone(settings.institution.timeZone),
  );
  const [isDownloadingAllPdfs, setIsDownloadingAllPdfs] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create / Edit Group modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupStatus, setGroupStatus] = useState<GroupStatus>('active');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Group detail view
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [assignStudentIds, setAssignStudentIds] = useState<Set<string>>(new Set());
  const [confirmAction, setConfirmAction] = useState<{
    label: string;
    description: string;
    run: () => Promise<void>;
  } | null>(null);

  const actor = useMemo<AccountActorContext | null>(
    () =>
      user ? { actorId: user.id, actorName: user.fullName, actorRole: user.role } : null,
    [user],
  );

  const loadAll = useCallback(async () => {
    const [nextGroups, nextStudents] = await Promise.all([
      groupService.listGroups(),
      services.accounts.listAccounts({ role: 'student' }),
    ]);
    setGroups(nextGroups);
    setStudents(nextStudents);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const summary = useMemo(
    () => computeGroupDashboardSummary(groups, students, records, engine ?? undefined),
    [groups, students, records, engine],
  );

  const dailySummary = useAdminDailyCampaign(students, dailyReportDate);

  const handleDownloadAllDailyPdfs = async () => {
    if (filteredStats.length === 0 || isDownloadingAllPdfs) return;
    setIsDownloadingAllPdfs(true);
    try {
      const payloads = filteredStats.map((stat) =>
        buildDailyCampaignExportData(dailySummary, stat.group.name),
      );
      const count = await downloadSeparateClassPdfs(payloads, (done, total) => {
        setFeedback(`Downloading daily performance PDF ${done} of ${total}…`);
      });
      showToast(`Downloaded ${count} separate daily performance PDF${count === 1 ? '' : 's'}.`);
    } finally {
      setIsDownloadingAllPdfs(false);
    }
  };

  // Rank active classes by completed Khatms DESC, avg partial % DESC, combined ayahs DESC
  const rankedClasses = useMemo(() => {
    return [...summary.groupStats]
      .filter((s) => s.group.status === 'active')
      .sort((a, b) => {
        if (b.totalCompletedKhatms !== a.totalCompletedKhatms) {
          return b.totalCompletedKhatms - a.totalCompletedKhatms;
        }
        if (b.averagePartialPercent !== a.averagePartialPercent) {
          return b.averagePartialPercent - a.averagePartialPercent;
        }
        return b.combinedPartialAyahs - a.combinedPartialAyahs;
      });
  }, [summary.groupStats]);

  const topPerformingClass = useMemo(() => {
    const first = rankedClasses[0];
    if (!first) return null;
    if (
      first.totalCompletedKhatms === 0 &&
      first.averagePartialPercent === 0 &&
      first.combinedPartialAyahs === 0
    ) {
      return null;
    }
    return first;
  }, [rankedClasses]);

  const classRankMap = useMemo(() => {
    const map = new Map<string, number>();
    rankedClasses.forEach((stat, idx) => {
      if (
        stat.totalCompletedKhatms > 0 ||
        stat.averagePartialPercent > 0 ||
        stat.combinedPartialAyahs > 0
      ) {
        map.set(stat.group.id, idx + 1);
      }
    });
    return map;
  }, [rankedClasses]);

  const filteredStats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.groupStats.filter((item) => {
      if (statusFilter !== 'all' && item.group.status !== statusFilter) return false;
      if (q) {
        const hit =
          item.group.name.toLowerCase().includes(q) ||
          item.group.description.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [summary.groupStats, search, statusFilter]);

  const selectedDetail = useMemo<GroupStatistics | null>(
    () => summary.groupStats.find((s) => s.group.id === selectedGroupId) ?? null,
    [summary.groupStats, selectedGroupId],
  );

  const openCreateModal = () => {
    setEditingGroup(null);
    setGroupName('');
    setGroupDesc('');
    setGroupStatus('active');
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (group: StudentGroup) => {
    setEditingGroup(group);
    setGroupName(group.name);
    setGroupDesc(group.description);
    setGroupStatus(group.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!actor) return;
    setFormError('');
    setSaving(true);
    try {
      if (editingGroup) {
        await groupService.updateGroup(
          editingGroup.id,
          { name: groupName, description: groupDesc, status: groupStatus },
          actor,
        );
        showToast(`Updated class "${groupName.trim()}".`);
      } else {
        await groupService.createGroup(
          { name: groupName, description: groupDesc, status: groupStatus },
          actor,
        );
        showToast(`Created class "${groupName.trim()}".`);
      }
      setFormOpen(false);
      await loadAll();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to save class.');
    } finally {
      setSaving(false);
    }
  };

  const eligibleToAdd = useMemo(() => {
    if (!selectedDetail) return [];
    const currentName = selectedDetail.group.name.toLowerCase();
    return students.filter((s) => s.groupName.trim().toLowerCase() !== currentName);
  }, [students, selectedDetail]);

  const otherGroups = useMemo(() => {
    if (!selectedDetail) return [];
    return groups.filter((g) => g.id !== selectedDetail.group.id && g.status === 'active');
  }, [groups, selectedDetail]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classes"
        subtitle="Darul Hasanath · Manage Classes 1–10, assign students, and track top performing classes"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={isDownloadingAllPdfs}
              disabled={filteredStats.length === 0}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() => void handleDownloadAllDailyPdfs()}
            >
              Daily PDFs ({filteredStats.length})
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<FolderPlus className="w-3.5 h-3.5" />}
              onClick={openCreateModal}
            >
              Create Class
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[12px] bg-primary-soft border border-[#c6ded3] px-4 py-2.5 text-xs font-medium text-primary"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* High Performing Class Spotlight Banner */}
      {topPerformingClass && (
        <div className="rounded-[22px] bg-primary text-white p-5 sm:p-6 primary-shadow relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/[0.06]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/3 -bottom-16 w-40 h-40 rounded-full bg-gold/[0.14]"
          />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-12 h-12 rounded-[14px] bg-gold text-[#0b2f24] flex items-center justify-center shrink-0 shadow-md">
                <Trophy className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[#f3dfb0]">
                  <span>#1 Highest Performing Class</span>
                </div>
                <h2 className="text-2xl font-bold tracking-[-0.02em] mt-1 truncate">
                  {topPerformingClass.group.name}
                </h2>
                <p className="text-xs text-white/80 mt-0.5 tabular-nums">
                  {topPerformingClass.totalCompletedKhatms} completed Khatm
                  {topPerformingClass.totalCompletedKhatms === 1 ? '' : 's'} ·{' '}
                  {topPerformingClass.averagePartialPercent}% avg progress ·{' '}
                  {topPerformingClass.combinedPartialAyahs.toLocaleString()} current ayahs ·{' '}
                  {topPerformingClass.studentCount} students
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {rankedClasses.slice(1, 3).map((runner, idx) =>
                classRankMap.has(runner.group.id) ? (
                  <div
                    key={runner.group.id}
                    className="rounded-[12px] bg-white/10 border border-white/15 px-3 py-2 text-xs tabular-nums"
                  >
                    <div className="text-[10px] font-semibold text-[#f3dfb0]">#{idx + 2}</div>
                    <div className="font-bold text-white">{runner.group.name}</div>
                    <div className="text-[10.5px] text-white/75">
                      {runner.totalCompletedKhatms} Khatm · {runner.averagePartialPercent}%
                    </div>
                  </div>
                ) : null,
              )}
              <Button
                variant="gold"
                size="sm"
                leftIcon={<Eye className="w-3.5 h-3.5" />}
                onClick={() => {
                  setSelectedGroupId(topPerformingClass.group.id);
                  setAssignStudentIds(new Set());
                }}
              >
                View Class
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Overview KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          featured
          label="Total Classes"
          value={summary.totalGroups}
          tone="sage"
          progress={summary.totalGroups ? Math.round((summary.activeGroups / summary.totalGroups) * 100) : 0}
          icon={<Layers className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Active Classes"
          value={summary.activeGroups}
          tone="emerald"
          icon={<CheckCircle2 className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Total Students"
          value={summary.totalStudents}
          tone="blue"
          icon={<Users className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Unassigned"
          value={summary.unassignedStudentsCount}
          tone="amber"
          icon={<UserMinus className="w-4.5 h-4.5" />}
        />
      </section>

      {/* Search & Filter */}
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <Input
              label="Search Classes"
              placeholder="Search class name or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
          <div className="sm:col-span-3">
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Classes' },
                { value: 'active', label: 'Active' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>
          <div className="sm:col-span-4">
            <Input
              label="Daily PDF Date"
              type="date"
              value={dailyReportDate}
              onChange={(e) => setDailyReportDate(e.target.value)}
            />
          </div>
        </div>
      </Card>

      {/* Class Cards Grid */}
      {isLoading ? (
        <Card padding="lg" className="text-center text-sm text-ink-muted py-12">
          Loading classes…
        </Card>
      ) : filteredStats.length === 0 ? (
        <EmptyState
          icon={<Layers className="w-5 h-5" />}
          title="No matching classes"
          description="Create a new class or clear your filters."
          action={
            <Button size="sm" onClick={openCreateModal}>
              Create Class
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStats.map((stat) => {
            const rank = classRankMap.get(stat.group.id);
            const isTopClass = rank === 1;
            return (
              <Card
                key={stat.group.id}
                padding="lg"
                variant={isTopClass ? 'tinted' : 'default'}
                className={[
                  'flex flex-col justify-between gap-4',
                  isTopClass ? 'border-t-2 border-t-gold' : '',
                ].join(' ')}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-[15px] font-bold text-ink truncate">
                          {stat.group.name}
                        </h3>
                        {rank === 1 && (
                          <Badge variant="gold">
                            #1 Top Class
                          </Badge>
                        )}
                        {rank === 2 && <Badge variant="sage">#2</Badge>}
                        {rank === 3 && <Badge variant="neutral">#3</Badge>}
                      </div>
                      <p className="text-xs text-ink-muted line-clamp-2 mt-0.5">
                        {stat.group.description || 'No description provided.'}
                      </p>
                    </div>
                    <Badge variant={stat.group.status === 'active' ? 'emerald' : 'neutral'}>
                      {stat.group.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70 text-center">
                    <div>
                      <div className="text-base font-bold text-ink tabular-nums">
                        {stat.studentCount}
                      </div>
                      <div className="text-[10.5px] text-ink-muted">Students</div>
                    </div>
                    <div>
                      <div className="text-base font-bold text-primary tabular-nums">
                        {stat.activeStudentCount}
                      </div>
                      <div className="text-[10.5px] text-ink-muted">Active</div>
                    </div>
                    <div>
                      <div className="text-base font-bold text-ink tabular-nums">
                        {stat.totalCompletedKhatms}
                      </div>
                      <div className="text-[10.5px] text-ink-muted">Khatms</div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                      <span>Avg partial progress</span>
                      <span className="font-semibold text-ink-secondary">
                        {stat.averagePartialPercent}%
                      </span>
                    </div>
                    <ProgressBar value={stat.averagePartialPercent} tone="sage" size="xs" />
                    <div className="text-[10.5px] text-ink-muted tabular-nums">
                      {stat.combinedPartialAyahs.toLocaleString()} combined partial ayahs
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                  <Button
                    size="sm"
                    variant="primary"
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setSelectedGroupId(stat.group.id);
                      setAssignStudentIds(new Set());
                    }}
                  >
                    View Details
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={() =>
                      downloadExportReport(
                        buildDailyCampaignExportData(dailySummary, stat.group.name),
                        'pdf',
                      )
                    }
                    aria-label={`Download ${stat.group.name} Daily Performance PDF`}
                  >
                    Daily PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                    onClick={() => openEditModal(stat.group)}
                  >
                    Edit
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Unassigned Students Notice */}
      {summary.unassignedStudents.length > 0 && (
        <Card variant="tinted" padding="lg" className="space-y-3">
          <CardHeader className="mb-0">
            <div>
              <CardTitle>Students Without a Class ({summary.unassignedStudents.length})</CardTitle>
              <CardDescription>
                Open any class detail view above to assign these students.
              </CardDescription>
            </div>
          </CardHeader>
          <div className="flex flex-wrap gap-2">
            {summary.unassignedStudents.map(({ student }) => (
              <Badge key={student.id} variant="amber">
                {student.fullName} (@{student.username})
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {/* Create / Edit Class Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingGroup ? 'Edit class' : 'Create class'}
        >
          <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-md overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  {editingGroup ? 'Edit Class' : 'Create Class'}
                </h2>
                <p className="text-xs text-ink-muted">
                  Darul Hasanath · Renaming automatically updates assigned students.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveGroup(e)} className="px-6 py-5 space-y-4">
              <Input
                label="Class Name"
                placeholder="e.g., Class 11"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
              />
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-secondary">Description</label>
                <textarea
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Optional description of schedule or focus…"
                  rows={2}
                  className="w-full rounded-[10px] border border-border-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary"
                />
              </div>
              <Select
                label="Status"
                value={groupStatus}
                onChange={(e) => setGroupStatus(e.target.value as GroupStatus)}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'archived', label: 'Archived' },
                ]}
              />

              {formError && <p className="text-xs text-accent-danger font-medium">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" variant="primary" isLoading={saving}>
                  {editingGroup ? 'Save Changes' : 'Create Class'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Group Detail Modal */}
      {selectedDetail && actor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedDetail.group.name} details`}
        >
          <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-ink">{selectedDetail.group.name}</h2>
                  <Badge variant={selectedDetail.group.status === 'active' ? 'emerald' : 'neutral'}>
                    {selectedDetail.group.status}
                  </Badge>
                </div>
                <p className="text-xs text-ink-muted mt-0.5">
                  {selectedDetail.group.description || 'Darul Hasanath class'} ·{' '}
                  {selectedDetail.studentCount} students · {selectedDetail.totalCompletedKhatms}{' '}
                  completed Khatms
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGroupId(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Group Stats Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card variant="inset" padding="sm" className="text-center">
                  <div className="text-lg font-bold text-ink tabular-nums">
                    {selectedDetail.studentCount}
                  </div>
                  <div className="text-[11px] text-ink-muted">Members</div>
                </Card>
                <Card variant="inset" padding="sm" className="text-center">
                  <div className="text-lg font-bold text-primary tabular-nums">
                    {selectedDetail.activeStudentCount}
                  </div>
                  <div className="text-[11px] text-ink-muted">Active</div>
                </Card>
                <Card variant="tinted" padding="sm" className="text-center">
                  <div className="text-lg font-bold text-primary tabular-nums flex items-center justify-center gap-1">
                    <Award className="w-4 h-4" />
                    {selectedDetail.totalCompletedKhatms}
                  </div>
                  <div className="text-[11px] text-ink-secondary">Completed Khatms</div>
                </Card>
                <Card variant="inset" padding="sm" className="text-center">
                  <div className="text-lg font-bold text-ink tabular-nums">
                    {selectedDetail.averagePartialPercent}%
                  </div>
                  <div className="text-[11px] text-ink-muted">Avg Partial</div>
                </Card>
              </div>

              {/* Members Table */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold text-ink uppercase tracking-wide">
                  Class Members ({selectedDetail.members.length})
                </h3>
                {selectedDetail.members.length === 0 ? (
                  <p className="text-xs text-ink-muted bg-surface-inset rounded-[12px] p-6 text-center">
                    No students assigned to this class yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-border rounded-[12px]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-surface-inset border-b border-border text-ink-muted font-semibold">
                          <th className="py-2.5 px-3">Student</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Khatms</th>
                          <th className="py-2.5 px-3">Partial Progress</th>
                          <th className="py-2.5 px-3 text-right">Manage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {selectedDetail.members.map(({ student, progress }) => (
                          <tr key={student.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-ink">{student.fullName}</div>
                              <div className="text-[10.5px] text-ink-muted">
                                @{student.username} · {student.studentId ?? '—'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <AccountStatusBadge status={student.status} />
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-primary tabular-nums">
                              {progress.completedKhatms}
                            </td>
                            <td className="py-2.5 px-3 w-36">
                              <div className="flex items-center gap-2">
                                <ProgressBar value={progress.currentKhatmPercentage} tone="sage" size="xs" />
                                <span className="tabular-nums text-[11px] font-medium">
                                  {progress.currentKhatmPercentage}%
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {otherGroups.length > 0 && (
                                  <select
                                    defaultValue=""
                                    aria-label={`Transfer ${student.fullName}`}
                                    onChange={(e) => {
                                      const dest = e.target.value;
                                      e.target.value = '';
                                      if (!dest) return;
                                      setConfirmAction({
                                        label: `Transfer ${student.fullName}`,
                                        description: `Move ${student.fullName} from "${selectedDetail.group.name}" to "${dest}"? Progress and completed Khatms stay intact.`,
                                        run: async () => {
                                          await groupService.assignStudentsToGroup(
                                            [student.id],
                                            dest,
                                            actor,
                                          );
                                          await loadAll();
                                          showToast(`Transferred ${student.fullName} to ${dest}.`);
                                        },
                                      });
                                    }}
                                    className="h-7 rounded-[7px] border border-border-strong bg-surface px-1.5 text-[10.5px]"
                                  >
                                    <option value="">Move to…</option>
                                    {otherGroups.map((og) => (
                                      <option key={og.id} value={og.name}>
                                        {og.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Remove ${student.fullName} from class`}
                                  onClick={() =>
                                    setConfirmAction({
                                      label: `Remove ${student.fullName}`,
                                      description: `Remove ${student.fullName} from "${selectedDetail.group.name}"? Their account and Quran progress will remain completely untouched.`,
                                      run: async () => {
                                        await groupService.assignStudentsToGroup(
                                          [student.id],
                                          '',
                                          actor,
                                        );
                                        await loadAll();
                                        showToast(`Removed ${student.fullName} from class.`);
                                      },
                                    })
                                  }
                                >
                                  <UserMinus className="w-3.5 h-3.5 text-accent-danger" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Assign Additional Students */}
              {eligibleToAdd.length > 0 && (
                <div className="rounded-[14px] bg-surface-inset border border-border p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-ink">
                      <UserPlus className="w-4 h-4 text-primary" />
                      <span>Assign / Transfer Students into {selectedDetail.group.name}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={assignStudentIds.size === 0}
                      leftIcon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                      onClick={() => {
                        const ids = Array.from(assignStudentIds);
                        setConfirmAction({
                          label: `Assign ${ids.length} student(s)`,
                          description: `Move ${ids.length} selected student(s) into "${selectedDetail.group.name}"? Existing recitation records and Khatms are preserved.`,
                          run: async () => {
                            await groupService.assignStudentsToGroup(
                              ids,
                              selectedDetail.group.name,
                              actor,
                            );
                            setAssignStudentIds(new Set());
                            await loadAll();
                            showToast(`Assigned ${ids.length} student(s) to ${selectedDetail.group.name}.`);
                          },
                        });
                      }}
                    >
                      Assign Selected ({assignStudentIds.size})
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {eligibleToAdd.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2.5 rounded-[9px] bg-surface border border-border px-3 py-2 text-xs cursor-pointer hover:border-primary/40"
                      >
                        <input
                          type="checkbox"
                          checked={assignStudentIds.has(s.id)}
                          onChange={() =>
                            setAssignStudentIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(s.id)) next.delete(s.id);
                              else next.add(s.id);
                              return next;
                            })
                          }
                          className="accent-primary w-3.5 h-3.5"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-ink truncate">{s.fullName}</div>
                          <div className="text-[10.5px] text-ink-muted truncate">
                            @{s.username} · {s.groupName || 'Unassigned'}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-border rounded-[18px] card-shadow w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">{confirmAction.label}</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">{confirmAction.description}</p>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setConfirmAction(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const task = confirmAction.run;
                  setConfirmAction(null);
                  void task();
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
