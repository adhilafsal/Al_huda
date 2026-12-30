import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  ClipboardList,
  Settings,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressBar,
  StatCard,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRecitation } from '../context/RecitationContext';
import { getSurahByNumber } from '../data/surahs';
import { AdminDailyCampaignSection } from '../modules/progress';
import { FlagBadge, formatRecitationTime, recitationRecordService } from '../modules/recitation';
import { services } from '../services';
import type { UserAccount } from '../types';
import { ROLE_LABELS } from '../utils/rbac';

export function AdminDashboardPage() {
  const { user, hasPermission } = useAuth();
  const { records } = useRecitation();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<UserAccount[]>([]);

  useEffect(() => {
    void services.accounts.listAccounts().then(setAccounts);
  }, []);

  const students = accounts.filter((a) => a.role === 'student');
  const summary = useMemo(
    () => recitationRecordService.computeAdminSummary(records, students.length || 3),
    [records, students.length],
  );
  const recentActivity = records.slice(0, 5);
  const isSuperAdmin = hasPermission('super_admin:access');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle={`Signed in as ${user?.fullName ?? 'Administrator'} (${user ? ROLE_LABELS[user.role] : 'Admin'})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => navigate('/admin/poster')}
            >
              Daily Poster
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Users className="w-3.5 h-3.5" />}
              onClick={() => navigate('/admin/students')}
            >
              Manage Students
            </Button>
            <Badge variant={isSuperAdmin ? 'violet' : 'blue'}>
              {isSuperAdmin ? 'Super Admin Access' : 'Admin Access'}
            </Badge>
          </div>
        }
      />

      {/* Live Cohort Stats (No approval queue!) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <StatCard
          featured
          label="Avg Completion"
          value={`${summary.averageCompletionPercent}%`}
          tone="sage"
          progress={summary.averageCompletionPercent}
          icon={<BookOpen className="w-4.5 h-4.5" />}
          className="col-span-2 sm:col-span-1"
        />
        <StatCard
          label="Total Students"
          value={summary.totalStudents}
          tone="blue"
          icon={<Users className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Active Students"
          value={summary.activeStudents}
          tone="emerald"
          icon={<UserCheck className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Total Sessions"
          value={summary.totalSessions}
          tone="violet"
          subtitle={`${summary.recordedToday} today`}
          icon={<Activity className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Unique Ayahs"
          value={summary.totalUniqueAyahsAcrossCohort.toLocaleString()}
          tone="amber"
          icon={<Award className="w-4.5 h-4.5" />}
        />
      </section>

      {/* Live Daily Campaign Performance (3 Juz/day target) */}
      <AdminDailyCampaignSection students={students} isSuperAdmin={isSuperAdmin} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Most Active Students (Admin-only) */}
        <Card padding="lg" className="lg:col-span-5 space-y-3">
          <CardHeader className="mb-1">
            <div>
              <CardTitle>Most Active Students</CardTitle>
              <CardDescription>Private to administrators</CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-2.5">
            {summary.mostActiveStudents.map((stu, idx) => (
              <div
                key={stu.studentId}
                className="rounded-[12px] bg-surface-inset border border-border/70 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink truncate">
                    {idx + 1}. {stu.studentName}
                  </span>
                  <span className="text-[11px] font-semibold text-primary tabular-nums">
                    {stu.uniqueAyahs.toLocaleString()} ayahs
                  </span>
                </div>
                <ProgressBar value={stu.completionPercent} tone="emerald" size="xs" />
                <div className="text-[10.5px] text-ink-muted tabular-nums">
                  {stu.sessions} sessions · {stu.completionPercent}% complete
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Recent Recitation Activity */}
        <Card padding="lg" className="lg:col-span-7 space-y-3">
          <CardHeader className="mb-1">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Automatically recorded student sessions</CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              onClick={() => navigate('/admin/records')}
            >
              All Records
            </Button>
          </CardHeader>
          <div className="space-y-2">
            {recentActivity.map((rec) => {
              const sName = getSurahByNumber(rec.startSurah)?.name ?? `S${rec.startSurah}`;
              return (
                <div
                  key={rec.id}
                  onClick={() => navigate('/admin/records')}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-surface-inset border border-border/70 px-3.5 py-2.5 hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink truncate">
                      {rec.studentName ?? rec.studentId} · {sName} {rec.startAyah}–{rec.endAyah}
                    </div>
                    <div className="text-[10.5px] text-ink-muted tabular-nums">
                      {rec.date} · {formatRecitationTime(rec)} · {rec.totalAyahs} ayahs
                    </div>
                  </div>
                  <FlagBadge flag={rec.flag} />
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card padding="lg" className="flex flex-col justify-between gap-4">
          <div>
            <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center mb-3">
              <Trophy className="w-5 h-5" />
            </div>
            <CardTitle>Competition & Private Leaderboard</CardTitle>
            <CardDescription className="mt-1">
              Administrator-only view of the Ramadan Khatam Challenge and cohort rankings. Never
              exposed publicly to students.
            </CardDescription>
          </div>
          <Button
            variant="primary"
            size="sm"
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            onClick={() => navigate('/admin/competition')}
            className="self-start"
          >
            Open Competition
          </Button>
        </Card>

        <Card padding="lg" className="flex flex-col justify-between gap-4">
          <div>
            <div className="w-10 h-10 rounded-full bg-accent-blue-soft text-accent-blue flex items-center justify-center mb-3">
              <ClipboardList className="w-5 h-5" />
            </div>
            <CardTitle>Exception Flags & Audit History</CardTitle>
            <CardDescription className="mt-1">
              Review overlapping entries, flag suspicious records, correct erroneous ranges, or
              exclude invalid records with full immutable audit tracking.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            onClick={() => navigate('/admin/analytics')}
            className="self-start"
          >
            Cohort Analytics
          </Button>
        </Card>
      </div>

      {isSuperAdmin && (
        <Card variant="tinted" padding="lg">
          <CardHeader className="mb-1">
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-full bg-accent-violet-soft text-accent-violet flex items-center justify-center shrink-0">
                <Settings className="w-5 h-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Super Admin Operations</CardTitle>
                  <Badge variant="violet">Restricted</Badge>
                </div>
                <CardDescription className="mt-1">
                  Only Super Administrators can access system configuration and administrator controls.
                </CardDescription>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/admin/system')}
              className="shrink-0"
            >
              System Settings
            </Button>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}
