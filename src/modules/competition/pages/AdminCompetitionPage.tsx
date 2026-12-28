import {
  Archive,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  History,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Target,
  Trophy,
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
  type BadgeVariant,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useRecitation } from '../../../context/RecitationContext';
import { services } from '../../../services';
import type { UserAccount } from '../../../types';
import { groupService, type StudentGroup } from '../../groups';
import { useQuranMetadata } from '../../quran';
import { LeaderboardPanel } from '../components/LeaderboardPanel';
import { PrizeManagementPanel } from '../components/PrizeManagementPanel';
import { ReportsExportPanel } from '../components/ReportsExportPanel';
import { RulesManagementPanel } from '../components/RulesManagementPanel';
import { WinnerFinalizationPanel } from '../components/WinnerFinalizationPanel';
import { competitionManagementService } from '../services/competitionManagementService';
import { prizeAndRulesService } from '../services/prizeAndRulesService';
import {
  COMPETITION_STATUS_LABELS,
  VALID_STATUS_TRANSITIONS,
  type CompetitionActor,
  type CompetitionAuditLog,
  type CompetitionConfig,
  type CompetitionLifecycleStatus,
  type ParticipationMode,
} from '../types/competition';
import type {
  CompetitionRulesConfig,
  FinalizedCompetitionResults,
  PrizeAndRulesAuditLog,
  PrizeTier,
  TieResolutionRecord,
} from '../types/prize';
import { computeCompetitionMetrics } from '../utils/competitionMetrics';

const LIFECYCLE_ORDER: CompetitionLifecycleStatus[] = [
  'draft',
  'scheduled',
  'active',
  'paused',
  'completed',
  'archived',
];

const STATUS_BADGE_VARIANT: Record<CompetitionLifecycleStatus, BadgeVariant> = {
  draft: 'neutral',
  scheduled: 'blue',
  active: 'emerald',
  paused: 'amber',
  completed: 'sage',
  archived: 'neutral',
};

const TRANSITION_LABELS: Record<CompetitionLifecycleStatus, string> = {
  draft: 'Move to Draft',
  scheduled: 'Schedule',
  active: 'Activate',
  paused: 'Pause',
  completed: 'Complete',
  archived: 'Archive',
};

const PARTICIPATION_LABELS: Record<ParticipationMode, string> = {
  all_active: 'All Active Students',
  selected_groups: 'Selected Groups',
  selected_students: 'Selected Students',
};

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST, UTC+5:30)' },
  { value: 'Asia/Riyadh', label: 'Asia/Riyadh (AST, UTC+3:00)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST, UTC+4:00)' },
  { value: 'UTC', label: 'UTC (UTC+0:00)' },
];

export function AdminCompetitionPage() {
  const { user } = useAuth();
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();

  const [competitions, setCompetitions] = useState<CompetitionConfig[]>([]);
  const [auditLogs, setAuditLogs] = useState<CompetitionAuditLog[]>([]);
  const [students, setStudents] = useState<UserAccount[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<
    'competitions' | 'leaderboard' | 'prizes' | 'rules' | 'winners' | 'reports'
  >('competitions');
  const [managedCompId, setManagedCompId] = useState<string>('');
  const [prizes, setPrizes] = useState<PrizeTier[]>([]);
  const [rulesConfig, setRulesConfig] = useState<CompetitionRulesConfig | null>(null);
  const [tieResolutions, setTieResolutions] = useState<TieResolutionRecord[]>([]);
  const [finalizedResults, setFinalizedResults] = useState<FinalizedCompetitionResults | null>(
    null,
  );
  const [prizeAuditLogs, setPrizeAuditLogs] = useState<PrizeAndRulesAuditLog[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CompetitionConfig | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [timeZone, setTimeZone] = useState('Asia/Kolkata');
  const [initialStatus, setInitialStatus] = useState<'draft' | 'scheduled'>('draft');
  const [participationMode, setParticipationMode] = useState<ParticipationMode>('all_active');
  const [selectedGroupNames, setSelectedGroupNames] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [individualKhatmTarget, setIndividualKhatmTarget] = useState('1');
  const [groupKhatmTarget, setGroupKhatmTarget] = useState('');
  const [participationTargetPercent, setParticipationTargetPercent] = useState('');
  const [rules, setRules] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Detail Modal
  const [detailId, setDetailId] = useState<string | null>(null);

  // Status Transition Confirmation Modal
  const [pendingTransition, setPendingTransition] = useState<{
    competition: CompetitionConfig;
    targetStatus: CompetitionLifecycleStatus;
  } | null>(null);
  const [transitionReason, setTransitionReason] = useState('');
  const [transitionError, setTransitionError] = useState('');
  const [transitioning, setTransitioning] = useState(false);

  const actor = useMemo<CompetitionActor | null>(
    () => (user ? { actorId: user.id, actorName: user.fullName, actorRole: user.role } : null),
    [user],
  );

  const loadAll = useCallback(async () => {
    const [nextComps, nextLogs, nextStudents, nextGroups] = await Promise.all([
      competitionManagementService.listCompetitions(),
      competitionManagementService.listAuditLogs(),
      services.accounts.listAccounts({ role: 'student' }),
      groupService.listGroups(),
    ]);
    setCompetitions(nextComps);
    setAuditLogs(nextLogs);
    setStudents(nextStudents);
    setGroups(nextGroups);

    const targetId =
      managedCompId && nextComps.some((c) => c.id === managedCompId)
        ? managedCompId
        : (nextComps.find((c) => c.status === 'active') ?? nextComps[0])?.id ?? '';
    if (targetId && targetId !== managedCompId) {
      setManagedCompId(targetId);
    }

    if (targetId) {
      const [nextPrizes, nextRules, nextTies, nextFinal, nextPrizeLogs] = await Promise.all([
        prizeAndRulesService.listPrizes(targetId),
        prizeAndRulesService.getRulesConfig(targetId),
        prizeAndRulesService.listTieResolutions(targetId),
        prizeAndRulesService.getFinalizedResults(targetId),
        prizeAndRulesService.listAuditLogs(targetId),
      ]);
      setPrizes(nextPrizes);
      setRulesConfig(nextRules);
      setTieResolutions(nextTies);
      setFinalizedResults(nextFinal);
      setPrizeAuditLogs(nextPrizeLogs);
    }

    setIsLoading(false);
  }, [managedCompId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const managedCompetition = useMemo(
    () =>
      competitions.find((c) => c.id === managedCompId) ??
      competitions.find((c) => c.status === 'active') ??
      competitions[0] ??
      null,
    [competitions, managedCompId],
  );

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const metricsByCompId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeCompetitionMetrics>>();
    for (const c of competitions) {
      map.set(c.id, computeCompetitionMetrics(c, students, records, engine ?? undefined));
    }
    return map;
  }, [competitions, students, records, engine]);

  const activeCompetition = useMemo(
    () => competitions.find((c) => c.status === 'active') ?? competitions[0] ?? null,
    [competitions],
  );

  const headlineMetrics = useMemo(() => {
    if (!activeCompetition) {
      return { participantCount: 0, totalCompletedKhatms: 0, averagePartialPercent: 0 };
    }
    if (
      (activeCompetition.status === 'completed' || activeCompetition.status === 'archived') &&
      activeCompetition.finalResultsSnapshot
    ) {
      return {
        participantCount: activeCompetition.finalResultsSnapshot.participantCount,
        totalCompletedKhatms: activeCompetition.finalResultsSnapshot.totalCompletedKhatms,
        averagePartialPercent: activeCompetition.finalResultsSnapshot.averagePartialPercent,
      };
    }
    const computed = metricsByCompId.get(activeCompetition.id);
    return (
      computed ?? { participantCount: 0, totalCompletedKhatms: 0, averagePartialPercent: 0 }
    );
  }, [activeCompetition, metricsByCompId]);

  const counts = useMemo(
    () => ({
      total: competitions.length,
      active: competitions.filter((c) => c.status === 'active').length,
      scheduled: competitions.filter((c) => c.status === 'scheduled').length,
      completed: competitions.filter(
        (c) => c.status === 'completed' || c.status === 'archived',
      ).length,
    }),
    [competitions],
  );

  const filteredCompetitions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return competitions.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (q) {
        const hit =
          c.name.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          String(c.year).includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [competitions, search, statusFilter]);

  const detailCompetition = useMemo(
    () => competitions.find((c) => c.id === detailId) ?? null,
    [competitions, detailId],
  );

  const detailAuditLogs = useMemo(
    () => (detailId ? auditLogs.filter((l) => l.competitionId === detailId) : []),
    [auditLogs, detailId],
  );

  const detailMetrics = useMemo(
    () => (detailId ? metricsByCompId.get(detailId) ?? null : null),
    [metricsByCompId, detailId],
  );

  const openCreateModal = () => {
    const currentYear = new Date().getFullYear();
    setEditing(null);
    setName('');
    setDescription('');
    setYear(String(currentYear));
    setStartDate(`${currentYear}-03-01`);
    setEndDate(`${currentYear}-03-30`);
    setTimeZone('Asia/Kolkata');
    setInitialStatus('draft');
    setParticipationMode('all_active');
    setSelectedGroupNames([]);
    setSelectedStudentIds([]);
    setIndividualKhatmTarget('1');
    setGroupKhatmTarget('');
    setParticipationTargetPercent('');
    setRules(
      'Follow canonical Quran order (Surah 1:1 → Surah 114:6). Only completed sequential Khatms count toward primary ranking. Partial progress is secondary.',
    );
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (comp: CompetitionConfig) => {
    setEditing(comp);
    setName(comp.name);
    setDescription(comp.description);
    setYear(String(comp.year));
    setStartDate(comp.startDate);
    setEndDate(comp.endDate);
    setTimeZone(comp.timeZone);
    setInitialStatus(comp.status === 'scheduled' ? 'scheduled' : 'draft');
    setParticipationMode(comp.participationMode);
    setSelectedGroupNames([...comp.selectedGroupNames]);
    setSelectedStudentIds([...comp.selectedStudentIds]);
    setIndividualKhatmTarget(String(comp.individualKhatmTarget));
    setGroupKhatmTarget(comp.groupKhatmTarget !== undefined ? String(comp.groupKhatmTarget) : '');
    setParticipationTargetPercent(
      comp.participationTargetPercent !== undefined
        ? String(comp.participationTargetPercent)
        : '',
    );
    setRules(comp.rules);
    setFormError('');
    setFormOpen(true);
  };

  const toggleGroupSelection = (groupName: string) => {
    setSelectedGroupNames((prev) =>
      prev.includes(groupName) ? prev.filter((g) => g !== groupName) : [...prev, groupName],
    );
  };

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    );
  };

  const handleSaveCompetition = async (e: FormEvent) => {
    e.preventDefault();
    if (!actor) return;
    setFormError('');

    const parsedYear = Number(year);
    const parsedTarget = Number(individualKhatmTarget);
    const parsedGroupTarget = groupKhatmTarget.trim() ? Number(groupKhatmTarget) : undefined;
    const parsedParticipationTarget = participationTargetPercent.trim()
      ? Number(participationTargetPercent)
      : undefined;

    if (!name.trim()) {
      setFormError('Competition name is required.');
      return;
    }
    if (!startDate || !endDate) {
      setFormError('Start date and end date are required.');
      return;
    }
    if (endDate < startDate) {
      setFormError('End date must be on or after the start date.');
      return;
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 2020 || parsedYear > 2100) {
      setFormError('Please enter a valid competition year.');
      return;
    }
    if (!Number.isInteger(parsedTarget) || parsedTarget < 1) {
      setFormError('Individual Khatm target must be a whole number of at least 1.');
      return;
    }
    if (
      parsedGroupTarget !== undefined &&
      (!Number.isInteger(parsedGroupTarget) || parsedGroupTarget < 1)
    ) {
      setFormError('Group Khatm target must be a whole number of at least 1.');
      return;
    }
    if (
      parsedParticipationTarget !== undefined &&
      (Number.isNaN(parsedParticipationTarget) ||
        parsedParticipationTarget < 1 ||
        parsedParticipationTarget > 100)
    ) {
      setFormError('Participation target must be between 1 and 100%.');
      return;
    }
    if (participationMode === 'selected_groups' && selectedGroupNames.length === 0) {
      setFormError('Select at least one student group for Selected Groups mode.');
      return;
    }
    if (participationMode === 'selected_students' && selectedStudentIds.length === 0) {
      setFormError('Select at least one student for Selected Students mode.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        year: parsedYear,
        startDate,
        endDate,
        timeZone,
        participationMode,
        selectedGroupNames: participationMode === 'selected_groups' ? selectedGroupNames : [],
        selectedStudentIds: participationMode === 'selected_students' ? selectedStudentIds : [],
        individualKhatmTarget: parsedTarget,
        groupKhatmTarget: parsedGroupTarget,
        participationTargetPercent: parsedParticipationTarget,
        rules: rules.trim(),
      };

      if (editing) {
        await competitionManagementService.updateCompetition(editing.id, payload, actor);
        showNotice('success', `Updated "${payload.name}".`);
      } else {
        await competitionManagementService.createCompetition(
          { ...payload, status: initialStatus },
          actor,
        );
        showNotice('success', `Created "${payload.name}".`);
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save competition.');
    } finally {
      setSaving(false);
    }
  };

  const openTransitionConfirm = (
    comp: CompetitionConfig,
    targetStatus: CompetitionLifecycleStatus,
  ) => {
    setPendingTransition({ competition: comp, targetStatus });
    setTransitionReason('');
    setTransitionError('');
  };

  const handleConfirmTransition = async () => {
    if (!pendingTransition || !actor) return;
    setTransitioning(true);
    setTransitionError('');
    try {
      await competitionManagementService.transitionStatus(
        pendingTransition.competition.id,
        pendingTransition.targetStatus,
        actor,
        {
          reason: transitionReason.trim() || undefined,
          allStudents: students,
          allRecords: records,
        },
      );
      showNotice(
        'success',
        `"${pendingTransition.competition.name}" moved to ${COMPETITION_STATUS_LABELS[pendingTransition.targetStatus]}.`,
      );
      setPendingTransition(null);
      await loadAll();
    } catch (err) {
      setTransitionError(err instanceof Error ? err.message : 'Failed to transition status.');
    } finally {
      setTransitioning(false);
    }
  };

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competition Management"
        subtitle="Darul Hasanath · Institution-managed sequential Quran Khatm competition · Rankings remain private to administrators"
        actions={
          <Button variant="primary" onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
            Create Competition
          </Button>
        }
      />

      {feedback && (
        <div
          role="status"
          className={[
            'flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-sm font-medium',
            feedback.type === 'success'
              ? 'border-[#f0cec0] bg-primary-soft text-primary'
              : 'border-[#ecc9c5] bg-accent-danger-soft text-accent-danger',
          ].join(' ')}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Privacy & Institutional Banner */}
      <Card padding="sm" className="bg-surface-tinted border-[#f2dcd3]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
            <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
            <span>
              <strong className="text-ink font-semibold">Darul Hasanath Private Module:</strong>{' '}
              Primary ranking uses completed sequential Quran Khatms (6,236 ayahs, Surah 1:1 →
              114:6). Partial progress is secondary only and never counts as an additional Khatm.
            </span>
          </div>
          <Badge variant="emerald">Admin Only</Badge>
        </div>
      </Card>

      {/* Section Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-[14px] bg-surface p-1 border border-border card-shadow">
          {(
            [
              { id: 'competitions', label: 'Competitions' },
              { id: 'leaderboard', label: 'Leaderboard' },
              { id: 'prizes', label: 'Prizes & Preview' },
              { id: 'rules', label: 'Rules & Summary' },
              { id: 'winners', label: 'Winners & Finalization' },
              { id: 'reports', label: 'Reports & Exports' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={[
                'px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                activeTab === tab.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface-inset',
              ].join(' ')}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab !== 'competitions' && competitions.length > 0 && (
          <div className="w-full sm:w-80">
            <Select
              aria-label="Select competition"
              value={managedCompetition?.id ?? ''}
              onChange={(e) => setManagedCompId(e.target.value)}
              options={competitions.map((c) => ({
                value: c.id,
                label: `${c.name} (${COMPETITION_STATUS_LABELS[c.status]})`,
              }))}
            />
          </div>
        )}
      </div>

      {activeTab === 'leaderboard' && managedCompetition && rulesConfig && (
        <LeaderboardPanel
          competition={managedCompetition}
          rules={rulesConfig}
          prizes={prizes}
          tieResolutions={tieResolutions}
          finalizedResults={finalizedResults}
          allStudents={students}
          allRecords={records}
          engine={engine}
        />
      )}

      {activeTab === 'reports' && managedCompetition && rulesConfig && (
        <ReportsExportPanel
          competition={managedCompetition}
          allCompetitions={competitions}
          rules={rulesConfig}
          prizes={prizes}
          tieResolutions={tieResolutions}
          finalizedResults={finalizedResults}
          allStudents={students}
          allRecords={records}
          engine={engine}
        />
      )}

      {activeTab === 'prizes' && managedCompetition && actor && (
        <PrizeManagementPanel
          competition={managedCompetition}
          allCompetitions={competitions}
          prizes={prizes}
          isFinalized={Boolean(finalizedResults)}
          actor={actor}
          onChanged={async (msg) => {
            showNotice('success', msg);
            await loadAll();
          }}
          onError={(msg) => showNotice('error', msg)}
        />
      )}

      {activeTab === 'rules' && managedCompetition && rulesConfig && actor && (
        <RulesManagementPanel
          competition={managedCompetition}
          rules={rulesConfig}
          prizes={prizes}
          actor={actor}
          onSaved={async (msg) => {
            showNotice('success', msg);
            await loadAll();
          }}
          onError={(msg) => showNotice('error', msg)}
        />
      )}

      {activeTab === 'winners' && managedCompetition && rulesConfig && actor && (
        <WinnerFinalizationPanel
          competition={managedCompetition}
          rules={rulesConfig}
          prizes={prizes}
          tieResolutions={tieResolutions}
          finalizedResults={finalizedResults}
          auditLogs={prizeAuditLogs}
          allStudents={students}
          allRecords={records}
          engine={engine}
          actor={actor}
          onChanged={async (msg) => {
            showNotice('success', msg);
            await loadAll();
          }}
          onError={(msg) => showNotice('error', msg)}
        />
      )}

      {activeTab === 'competitions' && (
        <>
      {/* Lifecycle KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Competitions"
          value={counts.total}
          icon={<Trophy className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Active"
          value={counts.active}
          icon={<PlayCircle className="h-4 w-4" />}
          tone="sage"
        />
        <StatCard
          label="Scheduled"
          value={counts.scheduled}
          icon={<Calendar className="h-4 w-4" />}
          tone="blue"
        />
        <StatCard
          label="Completed / Archived"
          value={counts.completed}
          icon={<Archive className="h-4 w-4" />}
          tone="violet"
        />
      </div>

      {/* Headline Performance KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Participating Students"
          value={headlineMetrics.participantCount}
          subtitle={activeCompetition ? activeCompetition.name : 'No competition selected'}
          icon={<Users className="h-4 w-4" />}
          tone="blue"
        />
        <StatCard
          label="Total Completed Khatms"
          value={headlineMetrics.totalCompletedKhatms}
          subtitle="Sequential 1:1 → 114:6 cycles"
          icon={<Award className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Overall Partial Progress"
          value={`${headlineMetrics.averagePartialPercent}%`}
          subtitle="Secondary average current cycle"
          icon={<Target className="h-4 w-4" />}
          tone="amber"
          featured
          progress={headlineMetrics.averagePartialPercent}
        />
      </div>

      {/* Filter Toolbar */}
      <Card padding="sm">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search competitions by name, description, or year..."
              className="w-full h-10 rounded-[10px] border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/12"
            />
          </div>
          <div className="w-full sm:w-52">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                ...LIFECYCLE_ORDER.map((st) => ({
                  value: st,
                  label: COMPETITION_STATUS_LABELS[st],
                })),
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Competition List */}
      {isLoading ? (
        <Card>
          <p className="text-sm text-ink-muted py-6 text-center">Loading competitions...</p>
        </Card>
      ) : filteredCompetitions.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Trophy className="h-6 w-6" />}
            title="No competitions found"
            description="Adjust your search or status filter, or create a new Darul Hasanath competition."
            action={
              <Button variant="primary" onClick={openCreateModal}>
                Create Competition
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredCompetitions.map((comp) => {
            const isLocked = comp.status === 'completed' || comp.status === 'archived';
            const computed = metricsByCompId.get(comp.id);
            const displayParticipants =
              isLocked && comp.finalResultsSnapshot
                ? comp.finalResultsSnapshot.participantCount
                : (computed?.participantCount ?? 0);
            const displayKhatms =
              isLocked && comp.finalResultsSnapshot
                ? comp.finalResultsSnapshot.totalCompletedKhatms
                : (computed?.totalCompletedKhatms ?? 0);
            const displayPartial =
              isLocked && comp.finalResultsSnapshot
                ? comp.finalResultsSnapshot.averagePartialPercent
                : (computed?.averagePartialPercent ?? 0);
            const allowedTransitions = VALID_STATUS_TRANSITIONS[comp.status];

            return (
              <Card key={comp.id} className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold tracking-[-0.015em] text-ink">
                        {comp.name}
                      </h2>
                      <Badge variant={STATUS_BADGE_VARIANT[comp.status]}>
                        {COMPETITION_STATUS_LABELS[comp.status]}
                      </Badge>
                      <Badge variant="neutral">{comp.year}</Badge>
                      {isLocked && (
                        <Badge variant="neutral">
                          <Lock className="h-3 w-3" /> Read-Only History
                        </Badge>
                      )}
                    </div>
                    {comp.description && (
                      <p className="text-sm text-ink-secondary max-w-3xl">{comp.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {comp.startDate} → {comp.endDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {comp.timeZone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {PARTICIPATION_LABELS[comp.participationMode]}
                        {comp.participationMode === 'selected_groups' &&
                          ` (${comp.selectedGroupNames.length})`}
                        {comp.participationMode === 'selected_students' &&
                          ` (${comp.selectedStudentIds.length})`}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Target className="h-3.5 w-3.5" />
                        Target: {comp.individualKhatmTarget} Khatm(s)/student
                        {comp.groupKhatmTarget ? ` · Group: ${comp.groupKhatmTarget}` : ''}
                      </span>
                    </div>
                  </div>

                  {/* Quick Summary Pills */}
                  <div className="grid grid-cols-3 gap-2.5 shrink-0">
                    <div className="rounded-[12px] bg-surface-inset px-3.5 py-2.5 text-center border border-border">
                      <div className="text-lg font-bold text-ink tabular-nums">
                        {displayParticipants}
                      </div>
                      <div className="text-[11px] font-medium text-ink-muted">Participants</div>
                    </div>
                    <div className="rounded-[12px] bg-primary-soft px-3.5 py-2.5 text-center border border-[#f0cec0]">
                      <div className="text-lg font-bold text-primary tabular-nums">
                        {displayKhatms}
                      </div>
                      <div className="text-[11px] font-medium text-primary/80">Khatms</div>
                    </div>
                    <div className="rounded-[12px] bg-surface-inset px-3.5 py-2.5 text-center border border-border">
                      <div className="text-lg font-bold text-ink tabular-nums">
                        {displayPartial}%
                      </div>
                      <div className="text-[11px] font-medium text-ink-muted">Avg Partial</div>
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setDetailId(comp.id)}
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                      View Details
                    </Button>
                    {!isLocked && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(comp)}
                        leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                      >
                        Edit
                      </Button>
                    )}
                  </div>

                  {allowedTransitions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {allowedTransitions.map((nextStatus) => {
                        const icon =
                          nextStatus === 'active' ? (
                            <PlayCircle className="h-3.5 w-3.5" />
                          ) : nextStatus === 'paused' ? (
                            <PauseCircle className="h-3.5 w-3.5" />
                          ) : nextStatus === 'completed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : nextStatus === 'archived' ? (
                            <Archive className="h-3.5 w-3.5" />
                          ) : undefined;
                        return (
                          <Button
                            key={nextStatus}
                            variant={nextStatus === 'active' ? 'primary' : 'secondary'}
                            size="sm"
                            leftIcon={icon}
                            onClick={() => openTransitionConfirm(comp, nextStatus)}
                          >
                            {TRANSITION_LABELS[nextStatus]}
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Create / Edit Competition Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="comp-form-title"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="comp-form-title" className="text-lg font-bold text-ink">
                  {editing ? 'Edit Competition' : 'Create Darul Hasanath Competition'}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Configure dates, participation eligibility, and Khatm targets. Primary rankings
                  always use sequential completed Khatms.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-[8px] text-ink-muted hover:text-ink hover:bg-surface-inset"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-[10px] border border-[#ecc9c5] bg-accent-danger-soft px-3.5 py-2.5 text-xs font-medium text-accent-danger">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveCompetition} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <Input
                    label="Competition Name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ramadan Khatam Challenge 2027"
                  />
                </div>
                <Input
                  label="Year"
                  type="number"
                  required
                  min={2020}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-ink-secondary">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Institutional overview of this competition..."
                  className="w-full rounded-[10px] border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/12"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Start Date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                <Input
                  label="End Date"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
                <Select
                  label="Time Zone"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  options={TIMEZONE_OPTIONS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Participation Eligibility"
                  value={participationMode}
                  onChange={(e) => setParticipationMode(e.target.value as ParticipationMode)}
                  options={[
                    { value: 'all_active', label: 'All Active Students' },
                    { value: 'selected_groups', label: 'Selected Student Groups' },
                    { value: 'selected_students', label: 'Selected Individual Students' },
                  ]}
                />
                {!editing && (
                  <Select
                    label="Initial Status"
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value as 'draft' | 'scheduled')}
                    options={[
                      { value: 'draft', label: 'Draft' },
                      { value: 'scheduled', label: 'Scheduled' },
                    ]}
                  />
                )}
              </div>

              {participationMode === 'selected_groups' && (
                <div className="rounded-[12px] border border-border bg-surface-inset p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-ink">Select Eligible Groups</div>
                  {groups.length === 0 ? (
                    <p className="text-xs text-ink-muted">No student groups available.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                      {groups.map((g) => (
                        <label
                          key={g.id}
                          className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedGroupNames.includes(g.name)}
                            onChange={() => toggleGroupSelection(g.name)}
                            className="rounded border-border-strong accent-primary"
                          />
                          <span>{g.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {participationMode === 'selected_students' && (
                <div className="rounded-[12px] border border-border bg-surface-inset p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-ink">
                    Select Eligible Active Students
                  </div>
                  {activeStudents.length === 0 ? (
                    <p className="text-xs text-ink-muted">No active students available.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                      {activeStudents.map((s) => (
                        <label
                          key={s.id}
                          className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(s.id)}
                            onChange={() => toggleStudentSelection(s.id)}
                            className="rounded border-border-strong accent-primary"
                          />
                          <span>
                            {s.fullName}{' '}
                            <span className="text-ink-muted">(@{s.username})</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Individual Khatm Target"
                  type="number"
                  required
                  min={1}
                  value={individualKhatmTarget}
                  onChange={(e) => setIndividualKhatmTarget(e.target.value)}
                />
                <Input
                  label="Group Khatm Target (optional)"
                  type="number"
                  min={1}
                  value={groupKhatmTarget}
                  onChange={(e) => setGroupKhatmTarget(e.target.value)}
                  placeholder="Optional"
                />
                <Input
                  label="Participation Target % (optional)"
                  type="number"
                  min={1}
                  max={100}
                  value={participationTargetPercent}
                  onChange={(e) => setParticipationTargetPercent(e.target.value)}
                  placeholder="e.g., 90"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-ink-secondary">Competition Rules</label>
                <textarea
                  rows={3}
                  value={rules}
                  onChange={(e) => setRules(e.target.value)}
                  className="w-full rounded-[10px] border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/12"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
                <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Competition'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      {detailCompetition && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="comp-detail-title"
        >
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Darul Hasanath
                  </span>
                  <Badge variant={STATUS_BADGE_VARIANT[detailCompetition.status]}>
                    {COMPETITION_STATUS_LABELS[detailCompetition.status]}
                  </Badge>
                  {detailCompetition.finalResultsSnapshot && (
                    <Badge variant="neutral">
                      <Lock className="h-3 w-3" /> Final Snapshot Preserved
                    </Badge>
                  )}
                </div>
                <h2 id="comp-detail-title" className="text-xl font-bold text-ink">
                  {detailCompetition.name}
                </h2>
                <p className="text-xs text-ink-muted">
                  {detailCompetition.startDate} → {detailCompetition.endDate} ·{' '}
                  {detailCompetition.timeZone} ·{' '}
                  {PARTICIPATION_LABELS[detailCompetition.participationMode]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailId(null)}
                className="p-1.5 rounded-[8px] text-ink-muted hover:text-ink hover:bg-surface-inset"
                aria-label="Close detail view"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Lifecycle Timeline */}
            <div className="rounded-[14px] border border-border bg-surface-inset p-4">
              <div className="text-xs font-semibold text-ink-secondary mb-3">
                Competition Lifecycle
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {LIFECYCLE_ORDER.map((step, i) => {
                  const isCurrent = detailCompetition.status === step;
                  return (
                    <div key={step} className="flex items-center gap-2">
                      <span
                        className={[
                          'px-3 py-1 rounded-full text-xs font-semibold border',
                          isCurrent
                            ? 'bg-primary text-white border-primary'
                            : 'bg-surface text-ink-muted border-border',
                        ].join(' ')}
                      >
                        {COMPETITION_STATUS_LABELS[step]}
                      </span>
                      {i < LIFECYCLE_ORDER.length - 1 && (
                        <span className="text-ink-muted text-xs">→</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Info & Rules */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card padding="sm" className="bg-surface">
                <CardHeader className="mb-2">
                  <CardTitle className="text-sm">Overview & Targets</CardTitle>
                </CardHeader>
                <p className="text-xs text-ink-secondary leading-relaxed mb-3">
                  {detailCompetition.description || 'No description provided.'}
                </p>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Individual Target</span>
                    <span className="font-semibold text-ink">
                      {detailCompetition.individualKhatmTarget} completed Khatm(s)
                    </span>
                  </div>
                  {detailCompetition.groupKhatmTarget !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Group Target</span>
                      <span className="font-semibold text-ink">
                        {detailCompetition.groupKhatmTarget} completed Khatm(s)
                      </span>
                    </div>
                  )}
                  {detailCompetition.participationTargetPercent !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Participation Target</span>
                      <span className="font-semibold text-ink">
                        {detailCompetition.participationTargetPercent}%
                      </span>
                    </div>
                  )}
                </div>
              </Card>

              <Card padding="sm" className="bg-surface">
                <CardHeader className="mb-2">
                  <CardTitle className="text-sm">Official Rules</CardTitle>
                </CardHeader>
                <p className="text-xs text-ink-secondary leading-relaxed whitespace-pre-line">
                  {detailCompetition.rules}
                </p>
              </Card>
            </div>

            {/* Target Progress Summary */}
            {detailMetrics && !detailCompetition.finalResultsSnapshot && (
              <Card padding="sm" className="bg-surface-tinted border-[#f2dcd3]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-ink">
                    Individual Target Achievement ({detailMetrics.studentsMeetingTarget} /{' '}
                    {detailMetrics.participantCount} students met{' '}
                    {detailCompetition.individualKhatmTarget} Khatm target)
                  </span>
                  <span className="text-xs font-bold text-primary tabular-nums">
                    {detailMetrics.participantCount > 0
                      ? Math.round(
                          (detailMetrics.studentsMeetingTarget / detailMetrics.participantCount) *
                            100,
                        )
                      : 0}
                    %
                  </span>
                </div>
                <ProgressBar
                  value={detailMetrics.studentsMeetingTarget}
                  max={Math.max(1, detailMetrics.participantCount)}
                  tone="emerald"
                  size="sm"
                />
              </Card>
            )}

            {/* Private Admin Leaderboard */}
            <Card padding="sm">
              <CardHeader>
                <div>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-primary" />
                    Private Administrator Leaderboard
                  </CardTitle>
                  <CardDescription>
                    Ranked strictly by completed sequential Khatms (DESC), then partial current
                    Khatm progress (secondary). Never visible to students.
                  </CardDescription>
                </div>
                <Badge variant="emerald">Private</Badge>
              </CardHeader>

              {detailCompetition.finalResultsSnapshot ? (
                <div className="space-y-3">
                  <div className="rounded-[10px] bg-surface-inset border border-border px-3.5 py-2.5 text-xs text-ink-secondary">
                    Snapshot captured on{' '}
                    <strong>
                      {new Date(detailCompetition.finalResultsSnapshot.completedAt).toLocaleString()}
                    </strong>
                    : {detailCompetition.finalResultsSnapshot.participantCount} participants ·{' '}
                    {detailCompetition.finalResultsSnapshot.totalCompletedKhatms} total completed
                    Khatms · {detailCompetition.finalResultsSnapshot.averagePartialPercent}% avg
                    partial progress.
                  </div>
                  {detailCompetition.finalResultsSnapshot.topRankings.length === 0 ? (
                    <p className="text-xs text-ink-muted py-2">
                      Historical aggregate snapshot preserved without individual row breakdown.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border text-ink-muted">
                          <tr>
                            <th className="py-2 pr-3 font-semibold">Rank</th>
                            <th className="py-2 pr-3 font-semibold">Student</th>
                            <th className="py-2 pr-3 font-semibold text-right">Completed Khatms</th>
                            <th className="py-2 font-semibold text-right">
                              Partial Progress (Secondary)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {detailCompetition.finalResultsSnapshot.topRankings.map((row) => (
                            <tr key={row.studentId}>
                              <td className="py-2.5 pr-3 font-bold tabular-nums">#{row.rank}</td>
                              <td className="py-2.5 pr-3">
                                <div className="font-semibold text-ink">{row.studentName}</div>
                                <div className="text-ink-muted">@{row.username}</div>
                              </td>
                              <td className="py-2.5 pr-3 text-right font-bold text-primary tabular-nums">
                                {row.completedKhatms}
                              </td>
                              <td className="py-2.5 text-right text-ink-secondary tabular-nums">
                                {row.partialPercent}% ({row.partialAyahs} ayahs)
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : !detailMetrics || detailMetrics.leaderboard.length === 0 ? (
                <p className="text-xs text-ink-muted py-4 text-center">
                  No eligible active students match this competition&apos;s participation criteria.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border text-ink-muted">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">Rank</th>
                        <th className="py-2 pr-3 font-semibold">Student</th>
                        <th className="py-2 pr-3 font-semibold">Group</th>
                        <th className="py-2 pr-3 font-semibold text-right">Completed Khatms</th>
                        <th className="py-2 pr-3 font-semibold text-right">
                          Partial Progress (Secondary)
                        </th>
                        <th className="py-2 font-semibold text-right">Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detailMetrics.leaderboard.map((row) => (
                        <tr key={row.student.id}>
                          <td className="py-2.5 pr-3 font-bold tabular-nums">#{row.rank}</td>
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold text-ink">{row.student.fullName}</div>
                            <div className="text-ink-muted">@{row.student.username}</div>
                          </td>
                          <td className="py-2.5 pr-3 text-ink-secondary">
                            {row.student.groupName || 'Unassigned'}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-bold text-primary tabular-nums">
                            {row.completedKhatms}
                          </td>
                          <td className="py-2.5 pr-3 text-right text-ink-secondary tabular-nums">
                            {row.partialPercent}% ({row.partialAyahs} ayahs)
                          </td>
                          <td className="py-2.5 text-right">
                            <Badge variant={row.meetsIndividualTarget ? 'emerald' : 'neutral'}>
                              {row.meetsIndividualTarget ? 'Met' : 'In Progress'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Group Performance */}
            {detailMetrics &&
              !detailCompetition.finalResultsSnapshot &&
              detailMetrics.groupPerformance.length > 0 && (
                <Card padding="sm">
                  <CardHeader>
                    <CardTitle className="text-sm">Group Performance</CardTitle>
                  </CardHeader>
                  <div className="space-y-3">
                    {detailMetrics.groupPerformance.map((gp) => (
                      <div
                        key={gp.groupName}
                        className="rounded-[12px] border border-border bg-surface-inset p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-semibold text-ink">{gp.groupName}</span>
                            <span className="text-ink-muted ml-2">
                              {gp.memberCount} student(s)
                            </span>
                          </div>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="font-bold text-primary">
                              {gp.totalCompletedKhatms} Khatms
                            </span>
                            <span className="text-ink-muted">
                              Avg partial: {gp.averagePartialPercent}%
                            </span>
                          </div>
                        </div>
                        {gp.groupTarget !== undefined && (
                          <ProgressBar
                            value={gp.totalCompletedKhatms}
                            max={gp.groupTarget}
                            label={`Group target: ${gp.totalCompletedKhatms} / ${gp.groupTarget} Khatms`}
                            showLabel
                            size="xs"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}

            {/* Immutable Audit History */}
            <Card padding="sm">
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <History className="h-4 w-4 text-ink-muted" />
                  Immutable Audit History
                </CardTitle>
              </CardHeader>
              {detailAuditLogs.length === 0 ? (
                <p className="text-xs text-ink-muted py-2">
                  No configuration changes logged in this session yet.
                </p>
              ) : (
                <ul className="divide-y divide-border text-xs">
                  {detailAuditLogs.map((log) => (
                    <li key={log.id} className="py-2.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="sage">{log.action.replace('_', ' ')}</Badge>
                          <span className="font-semibold text-ink">{log.actorName}</span>
                          <span className="text-ink-muted">({log.actorRole})</span>
                        </div>
                        <span className="text-ink-muted tabular-nums">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      {log.reason && <p className="text-ink-secondary">{log.reason}</p>}
                      {log.newSummary && (
                        <p className="text-[11px] text-ink-muted">{log.newSummary}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div className="flex justify-end pt-2 border-t border-border">
              <Button variant="secondary" onClick={() => setDetailId(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Status Transition Confirmation Modal */}
      {pendingTransition && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transition-confirm-title"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 id="transition-confirm-title" className="text-base font-bold text-ink">
              {TRANSITION_LABELS[pendingTransition.targetStatus]} Competition?
            </h3>
            <p className="text-sm text-ink-secondary">
              Move <strong>{pendingTransition.competition.name}</strong> from{' '}
              <Badge variant={STATUS_BADGE_VARIANT[pendingTransition.competition.status]}>
                {COMPETITION_STATUS_LABELS[pendingTransition.competition.status]}
              </Badge>{' '}
              to{' '}
              <Badge variant={STATUS_BADGE_VARIANT[pendingTransition.targetStatus]}>
                {COMPETITION_STATUS_LABELS[pendingTransition.targetStatus]}
              </Badge>
              .
              {pendingTransition.targetStatus === 'completed' && (
                <span className="block mt-2 text-xs text-ink-muted">
                  Completing this competition freezes a read-only final results snapshot for
                  historical preservation.
                </span>
              )}
              {pendingTransition.targetStatus === 'archived' && (
                <span className="block mt-2 text-xs text-ink-muted">
                  Archived competitions are permanently preserved as read-only historical records.
                </span>
              )}
            </p>

            {transitionError && (
              <div className="rounded-[10px] border border-[#ecc9c5] bg-accent-danger-soft px-3 py-2 text-xs font-medium text-accent-danger">
                {transitionError}
              </div>
            )}

            <Input
              label="Reason / Audit Note (optional)"
              value={transitionReason}
              onChange={(e) => setTransitionReason(e.target.value)}
              placeholder="e.g., Official start of Ramadan competition"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="secondary"
                onClick={() => setPendingTransition(null)}
                disabled={transitioning}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleConfirmTransition()}
                disabled={transitioning}
              >
                {transitioning ? 'Updating...' : 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
