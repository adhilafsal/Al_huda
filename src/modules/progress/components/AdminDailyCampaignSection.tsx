import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  Settings,
  Target,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  ProgressBar,
  Select,
  StatCard,
} from '../../../components/ui';
import type { BadgeVariant } from '../../../components/ui/Badge';
import { useRecitation } from '../../../context/RecitationContext';
import type { UserAccount } from '../../../types';
import {
  buildCampaignPeriodExportData,
  buildDailyCampaignExportData,
  buildDailyGroupExportData,
  downloadExportReport,
} from '../../competition/utils/reportExportUtils';
import { useQuranMetadata } from '../../quran';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import { useAdminDailyCampaign } from '../hooks/useDailyTarget';
import {
  buildCampaignPeriodReport,
  DAILY_TARGET_STATUS_LABELS,
  getTodayDateInTimeZone,
  type DailyTargetStatus,
} from '../utils/dailyTargetEngine';

const STATUS_BADGE_VARIANT: Record<DailyTargetStatus, BadgeVariant> = {
  not_started: 'neutral',
  in_progress: 'amber',
  target_achieved: 'emerald',
  target_exceeded: 'violet',
};

export interface AdminDailyCampaignSectionProps {
  students: UserAccount[];
  isSuperAdmin: boolean;
}

export function AdminDailyCampaignSection({
  students,
  isSuperAdmin,
}: AdminDailyCampaignSectionProps) {
  const navigate = useNavigate();
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();
  const settings = getSystemSettingsSync();

  const [selectedDate, setSelectedDate] = useState(() =>
    getTodayDateInTimeZone(settings.institution.timeZone),
  );
  const [studentQuery, setStudentQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const summary = useAdminDailyCampaign(students, selectedDate);

  const groupNames = useMemo(
    () => summary.groupRows.map((g) => g.groupName),
    [summary.groupRows],
  );

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return summary.studentRows.filter((row) => {
      if (
        q &&
        !row.studentName.toLowerCase().includes(q) &&
        !row.username.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (groupFilter !== 'all' && row.groupName !== groupFilter) return false;
      if (statusFilter !== 'all' && row.daily.status !== statusFilter) return false;
      return true;
    });
  }, [summary.studentRows, studentQuery, groupFilter, statusFilter]);

  const filteredGroups = useMemo(
    () =>
      groupFilter === 'all'
        ? summary.groupRows
        : summary.groupRows.filter((g) => g.groupName === groupFilter),
    [summary.groupRows, groupFilter],
  );

  const chartData = filteredGroups.map((g) => ({
    group: g.groupName.length > 16 ? `${g.groupName.slice(0, 15)}…` : g.groupName,
    juzRead: g.totalJuzRead,
    achievement: g.achievementPercent,
  }));

  const handleExportPeriod = (granularity: 'daily' | 'weekly' | 'monthly', format: 'csv' | 'xlsx' | 'pdf') => {
    const rows = buildCampaignPeriodReport(students, records, granularity, {
      dailyTarget: settings.competitionDefaults.dailyJuzTarget,
      timeZone: settings.institution.timeZone,
      engine: engine ?? undefined,
    });
    const payload = buildCampaignPeriodExportData(granularity, rows, settings.competitionDefaults.dailyJuzTarget);
    downloadExportReport(payload, format);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-bold tracking-[-0.02em] text-ink">
            Daily Campaign Performance
          </h2>
          <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
            Target: {summary.dailyTarget} Juz/day ({summary.daysPerKhatm} days/Khatm) · Date:{' '}
            {summary.date} ({summary.timeZone})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Settings className="w-3.5 h-3.5" />}
              onClick={() => navigate('/admin/system/settings')}
            >
              Configure Target
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<FileText className="w-3.5 h-3.5" />}
            onClick={() =>
              downloadExportReport(buildDailyCampaignExportData(summary), 'csv')
            }
          >
            Daily CSV
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            onClick={() =>
              downloadExportReport(buildDailyCampaignExportData(summary), 'xlsx')
            }
          >
            Excel
          </Button>
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={() =>
              downloadExportReport(buildDailyCampaignExportData(summary), 'pdf')
            }
          >
            PDF
          </Button>
        </div>
      </div>

      {/* Campaign KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          label="Enrolled"
          value={summary.totalEnrolledStudents}
          tone="blue"
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Achieved"
          value={summary.studentsAchievedTarget}
          tone="emerald"
          subtitle={`${summary.studentsExceededTarget} exceeded`}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Below Target"
          value={summary.studentsBelowTarget}
          tone="amber"
          icon={<Target className="w-4 h-4" />}
        />
        <StatCard
          label="Not Started"
          value={summary.studentsNotStarted}
          tone="violet"
          icon={<AlertCircle className="w-4 h-4" />}
        />
        <StatCard
          label="Juz Today"
          value={summary.totalJuzReadToday}
          tone="sage"
          subtitle={`${summary.totalJuzCompletedToday} full Juz`}
          icon={<BookOpen className="w-4 h-4" />}
        />
        <StatCard
          featured
          label="Achievement"
          value={`${summary.overallAchievementPercent}%`}
          tone="emerald"
          progress={summary.overallAchievementPercent}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      {/* Filters */}
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            label="Reading Date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <Input
            label="Student / Username"
            placeholder="Search student…"
            value={studentQuery}
            onChange={(e) => setStudentQuery(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" />}
          />
          <Select
            label="Group"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Groups' },
              ...groupNames.map((g) => ({ value: g, label: g })),
            ]}
          />
          <Select
            label="Target Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'target_exceeded', label: 'Target Exceeded' },
              { value: 'target_achieved', label: 'Target Achieved' },
              { value: 'in_progress', label: 'In Progress (Below Target)' },
              { value: 'not_started', label: 'Not Started' },
            ]}
          />
        </div>
      </Card>

      {/* Group Chart + Group Summary Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle className="text-base">Group Juz Read ({summary.date})</CardTitle>
              <CardDescription>Total canonical Juz read per group today</CardDescription>
            </div>
          </CardHeader>
          <div className="h-56 w-full">
            {chartData.length === 0 ? (
              <p className="text-xs text-ink-muted py-16 text-center">No group data.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ddd0" />
                  <XAxis dataKey="group" tick={{ fontSize: 10.5, fill: '#6c7a70' }} />
                  <YAxis tick={{ fontSize: 10.5, fill: '#6c7a70' }} />
                  <Tooltip />
                  <Bar dataKey="juzRead" name="Juz Read" fill="#0e4a38" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-7 space-y-3">
          <CardHeader className="mb-0">
            <div>
              <CardTitle className="text-base">Group-wise Performance</CardTitle>
              <CardDescription>Daily target achievement across groups</CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => downloadExportReport(buildDailyGroupExportData(summary), 'csv')}
              >
                Group CSV
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleExportPeriod('weekly', 'csv')}>
                Weekly
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleExportPeriod('monthly', 'csv')}>
                Monthly
              </Button>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Group</th>
                  <th className="py-2 pr-3 font-semibold">Students</th>
                  <th className="py-2 pr-3 font-semibold">Achieved</th>
                  <th className="py-2 pr-3 font-semibold">Below</th>
                  <th className="py-2 pr-3 font-semibold">Not Started</th>
                  <th className="py-2 pr-3 font-semibold">Juz Read</th>
                  <th className="py-2 font-semibold text-right">Hit %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredGroups.map((g) => (
                  <tr key={g.groupName}>
                    <td className="py-2.5 pr-3 font-semibold text-ink">{g.groupName}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{g.studentCount}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-primary font-semibold">
                      {g.achievedCount}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{g.belowTargetCount}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{g.notStartedCount}</td>
                    <td className="py-2.5 pr-3 tabular-nums font-medium">{g.totalJuzRead}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-14 hidden sm:block">
                          <ProgressBar value={g.achievementPercent} tone="emerald" size="xs" />
                        </div>
                        <span className="font-semibold text-ink">{g.achievementPercent}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Individual Student Daily Performance Table */}
      <Card padding="lg" className="space-y-3">
        <CardHeader className="mb-0">
          <div>
            <CardTitle className="text-base">
              Individual Student Performance ({filteredStudents.length})
            </CardTitle>
            <CardDescription>
              Exact canonical Juz progress derived from verified recitation submissions
            </CardDescription>
          </div>
        </CardHeader>

        {filteredStudents.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            No students match the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Student</th>
                  <th className="py-2 pr-3 font-semibold">Group</th>
                  <th className="py-2 pr-3 font-semibold">Progress</th>
                  <th className="py-2 pr-3 font-semibold">Full Juz</th>
                  <th className="py-2 pr-3 font-semibold">Ayahs</th>
                  <th className="py-2 pr-3 font-semibold">Total Juz</th>
                  <th className="py-2 pr-3 font-semibold">Streak</th>
                  <th className="py-2 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredStudents.map((row) => (
                  <tr key={row.studentId}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-ink">{row.studentName}</div>
                      <div className="text-[10.5px] text-ink-muted">@{row.username}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-ink-secondary">{row.groupName}</td>
                    <td className="py-2.5 pr-3 tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-primary">
                        {row.daily.juzReadToday} / {row.daily.dailyTarget}
                      </span>
                      <span className="text-ink-muted ml-1">({row.daily.achievementPercent}%)</span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.daily.completedJuzs}</td>
                    <td className="py-2.5 pr-3 tabular-nums">
                      {row.daily.totalAyahsRecited.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.totalJuzCompleted}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.targetStreakDays}d</td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <Badge variant={STATUS_BADGE_VARIANT[row.daily.status]}>
                        {DAILY_TARGET_STATUS_LABELS[row.daily.status]}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </section>
  );
}
