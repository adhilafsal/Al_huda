import {
  Activity,
  Download,
  Edit3,
  History,
  KeyRound,
  Lock,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
  StatCard,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRecitation } from '../context/RecitationContext';
import {
  competitionManagementService,
  downloadExportReport,
  prizeAndRulesService,
  type CompetitionConfig,
} from '../modules/competition';
import {
  aggregateGlobalAuditLogs,
  buildGlobalAuditExportPayload,
  filterGlobalAuditLogs,
  systemSettingsService,
  type GlobalAuditEntry,
  type GlobalAuditSource,
} from '../modules/system';
import { services } from '../services';
import type { AccountActorContext, AccountStatus, UserAccount, UserRole } from '../types';

export function AdminSystemPage() {
  const { user } = useAuth();
  const { records, auditLogs: recitationLogs } = useRecitation();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'overview' | 'admins' | 'audit'>('overview');
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [competitions, setCompetitions] = useState<CompetitionConfig[]>([]);
  const [globalAudit, setGlobalAudit] = useState<GlobalAuditEntry[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  // Admin management state
  const [adminSearch, setAdminSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Extract<UserRole, 'admin' | 'super_admin'>>('admin');
  const [groupName, setGroupName] = useState('Darul Hasanath Administration');
  const [initialPassword, setInitialPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Status confirmation modal
  const [statusTarget, setStatusTarget] = useState<{
    account: UserAccount;
    status: AccountStatus;
  } | null>(null);
  const [statusReason, setStatusReason] = useState('');

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Global audit filters
  const [auditSource, setAuditSource] = useState<GlobalAuditSource | 'all'>('all');
  const [auditActor, setAuditActor] = useState('');
  const [auditAction, setAuditAction] = useState('all');
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [auditStudent, setAuditStudent] = useState('');
  const [auditCompId, setAuditCompId] = useState('all');
  const [auditGroup, setAuditGroup] = useState('');

  const actor = useMemo<AccountActorContext | null>(
    () => (user ? { actorId: user.id, actorName: user.fullName, actorRole: user.role } : null),
    [user],
  );

  const loadAll = useCallback(async () => {
    const [allAccounts, allComps, accountLogs, compLogs, prizeLogs, settingsLogs] =
      await Promise.all([
        services.accounts.listAccounts(),
        competitionManagementService.listCompetitions(),
        services.accounts.listAccountAuditLogs(),
        competitionManagementService.listAuditLogs(),
        prizeAndRulesService.listAuditLogs(),
        systemSettingsService.listAuditLogs(),
      ]);
    setAccounts(allAccounts);
    setCompetitions(allComps);

    const accountsById = new Map(allAccounts.map((a) => [a.id, a]));
    const recMeta = new Map(
      records.map((r) => [
        r.id,
        {
          studentName: `${r.studentName ?? r.studentId} (@${r.username ?? r.studentId})`,
          groupName: accountsById.get(r.studentId)?.groupName,
        },
      ]),
    );

    setGlobalAudit(
      aggregateGlobalAuditLogs({
        accountLogs,
        recitationLogs,
        competitionLogs: compLogs,
        prizeLogs,
        settingsLogs,
        accountsById,
        recitationStudentByRecordId: recMeta,
      }),
    );
  }, [records, recitationLogs]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const admins = useMemo(
    () => accounts.filter((a) => a.role === 'admin' || a.role === 'super_admin'),
    [accounts],
  );
  const students = useMemo(() => accounts.filter((a) => a.role === 'student'), [accounts]);
  const activeCount = useMemo(
    () => accounts.filter((a) => a.status === 'active').length,
    [accounts],
  );
  const suspendedCount = useMemo(
    () => accounts.filter((a) => a.status === 'suspended').length,
    [accounts],
  );

  const filteredAdmins = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return admins.filter((a) => {
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q)
      );
    });
  }, [admins, adminSearch]);

  const uniqueActions = useMemo(() => {
    const set = new Set<string>();
    for (const e of globalAudit) set.add(e.action);
    return Array.from(set).sort();
  }, [globalAudit]);

  const filteredAudit = useMemo(
    () =>
      filterGlobalAuditLogs(globalAudit, {
        source: auditSource,
        actor: auditActor,
        action: auditAction,
        dateFrom: auditDateFrom,
        dateTo: auditDateTo,
        affectedStudent: auditStudent,
        competitionId: auditCompId,
        groupName: auditGroup,
      }),
    [
      globalAudit,
      auditSource,
      auditActor,
      auditAction,
      auditDateFrom,
      auditDateTo,
      auditStudent,
      auditCompId,
      auditGroup,
    ],
  );

  const openCreateAdmin = () => {
    setEditing(null);
    setFullName('');
    setUsername('');
    setRole('admin');
    setGroupName('Darul Hasanath Administration');
    setInitialPassword('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditAdmin = (acc: UserAccount) => {
    setEditing(acc);
    setFullName(acc.fullName);
    setUsername(acc.username);
    setRole(acc.role === 'super_admin' ? 'super_admin' : 'admin');
    setGroupName(acc.groupName);
    setInitialPassword('');
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!actor) return;
    setFormError('');
    setSaving(true);
    try {
      if (editing) {
        await services.accounts.updateAdminAccount(
          editing.id,
          { fullName, username, role, groupName },
          actor,
        );
        showNotice('success', `Updated administrator "${fullName}".`);
      } else {
        await services.accounts.createAdminAccount(
          { fullName, username, role, groupName, initialPassword },
          actor,
        );
        showNotice('success', `Created ${role} account "@${username.trim().toLowerCase()}".`);
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save administrator account.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusConfirm = async () => {
    if (!statusTarget || !actor) return;
    try {
      await services.accounts.changeAdminAccountStatus(
        statusTarget.account.id,
        statusTarget.status,
        actor,
        statusReason,
      );
      showNotice(
        'success',
        `Updated "${statusTarget.account.fullName}" to ${statusTarget.status}.`,
      );
      setStatusTarget(null);
      setStatusReason('');
      await loadAll();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Status update failed.');
      setStatusTarget(null);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !actor) return;
    try {
      await services.accounts.resetAdminPassword(resetTarget.id, newPassword, actor);
      showNotice('success', `Mock password reset for @${resetTarget.username}.`);
      setResetTarget(null);
      setNewPassword('');
      await loadAll();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Password reset failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Admin Management"
        subtitle="Darul Hasanath · Restricted exclusively to Super Administrators"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Settings className="h-3.5 w-3.5" />}
              onClick={() => navigate('/admin/system/settings')}
            >
              System Settings
            </Button>
            <Badge variant="violet">
              <ShieldCheck className="h-3.5 w-3.5" /> super_admin only
            </Badge>
          </div>
        }
      />

      {feedback && (
        <div
          role="status"
          className={[
            'flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-sm font-medium',
            feedback.type === 'success'
              ? 'border-[#c6ded3] bg-primary-soft text-primary'
              : 'border-[#ecc9c5] bg-accent-danger-soft text-accent-danger',
          ].join(' ')}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* System KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Administrators"
          value={admins.length}
          icon={<Shield className="h-4 w-4" />}
          tone="violet"
        />
        <StatCard
          label="Students"
          value={students.length}
          icon={<Users className="h-4 w-4" />}
          tone="blue"
        />
        <StatCard
          label="Active Accounts"
          value={activeCount}
          icon={<UserCheck className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Suspended"
          value={suspendedCount}
          icon={<UserX className="h-4 w-4" />}
          tone="amber"
        />
        <StatCard
          label="Competitions"
          value={competitions.length}
          icon={<Trophy className="h-4 w-4" />}
          tone="sage"
        />
        <StatCard
          label="Audit Entries"
          value={globalAudit.length}
          icon={<Activity className="h-4 w-4" />}
          tone="emerald"
        />
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap gap-1 rounded-[14px] bg-surface p-1 border border-border card-shadow">
        {(
          [
            { id: 'overview', label: 'System Overview' },
            { id: 'admins', label: 'Admin Accounts' },
            { id: 'audit', label: 'Global Audit Viewer' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={[
              'px-3.5 py-2 rounded-[10px] text-xs font-semibold cursor-pointer transition-colors',
              tab === t.id
                ? 'bg-primary text-white shadow-sm'
                : 'text-ink-secondary hover:text-ink hover:bg-surface-inset',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="h-4 w-4 text-primary" />
                System & Authentication Status
              </CardTitle>
            </CardHeader>
            <div className="space-y-3 text-xs text-ink-secondary leading-relaxed">
              <div className="flex justify-between py-2 border-b border-border">
                <span>Institution</span>
                <strong className="text-ink">Darul Hasanath</strong>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span>Auth Provider Mode</span>
                <Badge variant="amber">local mock (Phase 7: Supabase)</Badge>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span>Active Super Admins</span>
                <strong className="text-ink">
                  {admins.filter((a) => a.role === 'super_admin' && a.status === 'active').length}
                </strong>
              </div>
              <div className="flex justify-between py-2">
                <span>Last Super Admin Safeguard</span>
                <Badge variant="emerald">Enabled</Badge>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Role & Permission Boundaries</CardTitle>
            </CardHeader>
            <div className="space-y-3 text-xs">
              <div className="rounded-[12px] bg-accent-violet-soft/60 border border-[#dfd8ec] p-3">
                <div className="font-bold text-ink">Super Admin (super_admin)</div>
                <p className="text-ink-secondary mt-0.5">
                  Full system management, administrator account provisioning, global audit viewer,
                  competition management, and student oversight.
                </p>
              </div>
              <div className="rounded-[12px] bg-primary-soft/60 border border-[#c6ded3] p-3">
                <div className="font-bold text-ink">Admin (admin)</div>
                <p className="text-ink-secondary mt-0.5">
                  Student management, bulk import, groups, recitation records, competitions,
                  private leaderboard, and reports. Blocked from `/admin/system`.
                </p>
              </div>
              <div className="rounded-[12px] bg-surface-inset border border-border p-3">
                <div className="font-bold text-ink">Student (student)</div>
                <p className="text-ink-secondary mt-0.5">
                  Own Quran journey, Quran reader, sequential recitation logging, own records, and
                  profile. Blocked from all `/admin/*` routes and private leaderboards.
                </p>
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4 text-primary" />
                  Recent System Activity Monitor
                </CardTitle>
                <CardDescription>
                  Latest immutable events across accounts, recitations, competitions, prizes, and
                  settings.
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setTab('audit')}>
                View Full Audit Log
              </Button>
            </CardHeader>
            {globalAudit.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center">No recent system activity.</p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {globalAudit.slice(0, 6).map((entry) => (
                  <li key={entry.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral">{entry.source.replace('_', ' ')}</Badge>
                      <Badge variant="sage">{entry.action.replace(/_/g, ' ')}</Badge>
                      <span className="font-semibold text-ink">{entry.target}</span>
                      <span className="text-ink-muted">by {entry.actorName}</span>
                    </div>
                    <span className="text-ink-muted tabular-nums">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Admin Accounts Tab */}
      {tab === 'admins' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">Administrator Account Management</CardTitle>
              <CardDescription>
                Create, edit, suspend, reactivate, and reset mock passwords for Darul Hasanath
                administrators. The last active Super Admin is protected against removal or
                demotion.
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={openCreateAdmin}
            >
              Add Administrator
            </Button>
          </CardHeader>

          <div className="mb-4 max-w-sm relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              value={adminSearch}
              onChange={(e) => setAdminSearch(e.target.value)}
              placeholder="Search administrators..."
              className="w-full h-10 rounded-[10px] border border-border-strong bg-surface pl-9 pr-3 text-sm text-ink focus:outline-none focus:border-primary"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Administrator</th>
                  <th className="py-2 pr-3 font-semibold">Role</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Last Login</th>
                  <th className="py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredAdmins.map((acc) => (
                  <tr key={acc.id}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-ink">{acc.fullName}</div>
                      <div className="text-ink-muted">@{acc.username}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge variant={acc.role === 'super_admin' ? 'violet' : 'emerald'}>
                        {acc.role}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge
                        variant={
                          acc.status === 'active'
                            ? 'emerald'
                            : acc.status === 'suspended'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {acc.status}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3 text-ink-muted tabular-nums">
                      {acc.lastLoginAt ? new Date(acc.lastLoginAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                          onClick={() => openEditAdmin(acc)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setResetTarget(acc);
                            setNewPassword('');
                          }}
                        >
                          Reset PW
                        </Button>
                        {acc.status !== 'active' ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setStatusTarget({ account: acc, status: 'active' })}
                          >
                            Activate
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setStatusTarget({ account: acc, status: 'inactive' })}
                            >
                              Deactivate
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-accent-danger hover:bg-accent-danger-soft"
                              onClick={() => setStatusTarget({ account: acc, status: 'suspended' })}
                            >
                              Suspend
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Global Audit Viewer Tab */}
      {tab === 'audit' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-primary" />
                Global Immutable Audit Viewer
              </CardTitle>
              <CardDescription>
                Read-only unified timeline across accounts, groups, recitations, competitions, and
                prizes.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="violet">{filteredAudit.length} record(s)</Badge>
              {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant="secondary"
                  size="sm"
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                  onClick={() =>
                    downloadExportReport(buildGlobalAuditExportPayload(filteredAudit), fmt)
                  }
                >
                  {fmt.toUpperCase()}
                </Button>
              ))}
            </div>
          </CardHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <Select
              label="Source"
              value={auditSource}
              onChange={(e) => setAuditSource(e.target.value as GlobalAuditSource | 'all')}
              options={[
                { value: 'all', label: 'All Sources' },
                { value: 'account', label: 'Accounts & Groups' },
                { value: 'recitation', label: 'Recitations' },
                { value: 'competition', label: 'Competitions' },
                { value: 'prize_rules', label: 'Prizes & Rules' },
                { value: 'system_settings', label: 'System Settings' },
              ]}
            />
            <Select
              label="Action Type"
              value={auditAction}
              onChange={(e) => setAuditAction(e.target.value)}
              options={[
                { value: 'all', label: 'All Actions' },
                ...uniqueActions.map((a) => ({ value: a, label: a.replace(/_/g, ' ') })),
              ]}
            />
            <Select
              label="Competition"
              value={auditCompId}
              onChange={(e) => setAuditCompId(e.target.value)}
              options={[
                { value: 'all', label: 'All Competitions' },
                ...competitions.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Input
              label="Administrator"
              value={auditActor}
              onChange={(e) => setAuditActor(e.target.value)}
              placeholder="Filter by actor name"
            />
            <Input
              label="Affected Student"
              value={auditStudent}
              onChange={(e) => setAuditStudent(e.target.value)}
              placeholder="Student name or username"
            />
            <Input
              label="Group"
              value={auditGroup}
              onChange={(e) => setAuditGroup(e.target.value)}
              placeholder="Group name"
            />
            <Input
              label="Date From"
              type="date"
              value={auditDateFrom}
              onChange={(e) => setAuditDateFrom(e.target.value)}
            />
            <Input
              label="Date To"
              type="date"
              value={auditDateTo}
              onChange={(e) => setAuditDateTo(e.target.value)}
            />
          </div>

          {filteredAudit.length === 0 ? (
            <EmptyState
              icon={<History className="h-6 w-6" />}
              title="No matching audit entries"
              description="Adjust your audit filters or perform administrative operations to populate logs."
            />
          ) : (
            <ul className="divide-y divide-border text-xs max-h-[520px] overflow-y-auto">
              {filteredAudit.map((entry) => (
                <li key={entry.id} className="py-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral">{entry.source.replace('_', ' ')}</Badge>
                      <Badge variant="sage">{entry.action.replace(/_/g, ' ')}</Badge>
                      <span className="font-semibold text-ink">{entry.target}</span>
                      <span className="text-ink-muted">
                        by {entry.actorName} ({entry.actorRole})
                      </span>
                    </div>
                    <span className="text-ink-muted tabular-nums">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                  {entry.details && <p className="text-ink-secondary">{entry.details}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* Create / Edit Admin Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">
              {editing ? 'Edit Administrator Account' : 'Create Administrator Account'}
            </h3>
            {formError && (
              <div className="rounded-[10px] border border-[#ecc9c5] bg-accent-danger-soft px-3 py-2 text-xs text-accent-danger">
                {formError}
              </div>
            )}
            <form onSubmit={handleSaveAdmin} className="space-y-3.5">
              <Input
                label="Full Name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="Username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <Select
                label="Role"
                value={role}
                onChange={(e) => setRole(e.target.value as Extract<UserRole, 'admin' | 'super_admin'>)}
                options={[
                  { value: 'admin', label: 'Admin (admin)' },
                  { value: 'super_admin', label: 'Super Admin (super_admin)' },
                ]}
              />
              <Input
                label="Department / Group"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
              {!editing && (
                <Input
                  label="Initial Password (min 6 chars)"
                  type="password"
                  required
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                />
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status Confirmation Modal */}
      {statusTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">Change Administrator Status?</h3>
            <p className="text-sm text-ink-secondary">
              Set <strong>{statusTarget.account.fullName}</strong> (@{statusTarget.account.username}
              ) to <strong>{statusTarget.status}</strong>?
            </p>
            <Input
              label="Reason (optional)"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button variant="secondary" onClick={() => setStatusTarget(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void handleStatusConfirm()}>
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-ink">Reset Administrator Password</h3>
            <p className="text-xs text-ink-secondary">
              Set a new mock password for <strong>{resetTarget.fullName}</strong>. Passwords are
              never recorded in audit logs.
            </p>
            <Input
              label="New Password (min 6 chars)"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button variant="secondary" type="button" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit">
                Reset Password
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
