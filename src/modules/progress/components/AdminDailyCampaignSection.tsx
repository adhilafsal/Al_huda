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
  downloadSeparateClassPdfs,
} from '../../competition/utils/reportExportUtils';
import { CLASS_NAMES, compareClassNames } from '../../groups/services/groupService';
import { useQuranMetadata } from '../../quran';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import { useAdminDailyCampaign } from '../hooks/useDailyTarget';
import {
  buildCampaignPeriodReport,
  DAILY_TARGET_STATUS_LABELS,
  getTodayDateInTimeZone,
  type AdminDailyGroupRow,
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
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyNonEmptyPdf, setOnlyNonEmptyPdf] = useState(false);
  const [batchStatus, setBatchStatus] = useState<string>('');
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);

  const summary = useAdminDailyCampaign(students, selectedDate);

  // Always include Classes 1–10 plus any custom group names sorted naturally
  const allClassNames = useMemo(() => {
    const names = new Set<string>([
      ...CLASS_NAMES,
      ...summary.groupRows.map((g) => g.groupName),
    ]);
    return Array.from(names).sort(compareClassNames);
  }, [summary.groupRows]);

  // Complete class-wise rows covering Classes 1–10 even if a class has 0 students yet
  const fullClassRows = useMemo<AdminDailyGroupRow[]>(() => {
    const byName = new Map(summary.groupRows.map((g) => [g.groupName, g]));
    return allClassNames.map((className) => {
      return (
        byName.get(className) ?? {
          groupName: className,
          studentCount: 0,
          achievedCount: 0,
          exceededCount: 0,
          belowTargetCount: 0,
          notStartedCount: 0,
          totalJuzCompleted: 0,
          totalJuzRead: 0,
          totalAyahs: 0,
          achievementPercent: 0,
        }
      );
    });
  }, [allClassNames, summary.groupRows]);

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
      if (classFilter !== 'all' && row.groupName !== classFilter) return false;
      if (statusFilter !== 'all' && row.daily.status !== statusFilter) return false;
      return true;
    });
  }, [summary.studentRows, studentQuery, classFilter, statusFilter]);

  const filteredClasses = useMemo(
    () =>
      classFilter === 'all'
        ? fullClassRows
        : fullClassRows.filter((g) => g.groupName === classFilter),
    [fullClassRows, classFilter],
  );

  // Scoped KPIs reflect the selected class (or all classes when 'all')
  const scopedKpis = useMemo(() => {
    const baseRows =
      classFilter === 'all'
        ? summary.studentRows
        : summary.studentRows.filter((r) => r.groupName === classFilter);
    const enrolled = baseRows.length;
    let achieved = 0;
    let exceeded = 0;
    let below = 0;
    let notStarted = 0;
    let juzRead = 0;
    let juzCompleted = 0;

    for (const r of baseRows) {
      juzRead += r.daily.juzReadToday;
      juzCompleted += r.daily.completedJuzs;
      if (r.daily.status === 'target_exceeded') {
        achieved += 1;
        exceeded += 1;
      } else if (r.daily.status === 'target_achieved') {
        achieved += 1;
      } else if (r.daily.status === 'in_progress') {
        below += 1;
      } else {
        notStarted += 1;
      }
    }

    return {
      enrolled,
      achieved,
      exceeded,
      below,
      notStarted,
      juzRead: Math.round(juzRead * 100) / 100,
      juzCompleted,
      achievementPercent: enrolled > 0 ? Number(((achieved / enrolled) * 100).toFixed(1)) : 0,
    };
  }, [summary.studentRows, classFilter]);

  const chartData = filteredClasses.map((g) => ({
    label: g.groupName.replace(/^Class\s+/i, 'C'),
    fullLabel: g.groupName,
    juzRead: g.totalJuzRead,
    achievement: g.achievementPercent,
  }));

  const handleExportPeriod = (
    granularity: 'daily' | 'weekly' | 'monthly',
    format: 'csv' | 'xlsx' | 'pdf',
  ) => {
    const scopedStudents =
      classFilter === 'all'
        ? students
        : students.filter((s) => (s.groupName?.trim() || 'Unassigned') === classFilter);
    const rows = buildCampaignPeriodReport(scopedStudents, records, granularity, {
      dailyTarget: settings.competitionDefaults.dailyJuzTarget,
      timeZone: settings.institution.timeZone,
      engine: engine ?? undefined,
    });
    const payload = buildCampaignPeriodExportData(
      granularity,
      rows,
      settings.competitionDefaults.dailyJuzTarget,
      classFilter,
    );
    downloadExportReport(payload, format);
  };

  const fullSummaryWithAllClasses = useMemo(
    () => ({ ...summary, groupRows: fullClassRows }),
    [summary, fullClassRows],
  );

  const separatePdfTargets = useMemo(() => {
    const base =
      classFilter === 'all'
        ? fullClassRows
        : fullClassRows.filter((g) => g.groupName === classFilter);
    return onlyNonEmptyPdf && classFilter === 'all'
      ? base.filter((g) => g.studentCount > 0)
      : base;
  }, [fullClassRows, classFilter, onlyNonEmptyPdf]);

  const handleDownloadSeparateClassPdfs = async () => {
    if (separatePdfTargets.length === 0 || isBatchDownloading) return;
    setIsBatchDownloading(true);
    try {
      const payloads = separatePdfTargets.map((g) =>
        buildDailyCampaignExportData(summary, g.groupName, statusFilter),
      );
      const count = await downloadSeparateClassPdfs(payloads, (done, total) => {
        setBatchStatus(`Downloading PDF ${done} of ${total}…`);
      });
      setBatchStatus(`Downloaded ${count} separate class PDF${count === 1 ? '' : 's'}.`);
      window.setTimeout(() => setBatchStatus(''), 3500);
    } finally {
      setIsBatchDownloading(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-bold tracking-[-0.02em] text-ink">
            Class-based Daily Analysis
            {classFilter !== 'all' ? ` · ${classFilter}` : ''}
          </h2>
          <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
            Target: {summary.dailyTarget} Juz/day · Date: {summary.date}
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
              downloadExportReport(
                buildDailyCampaignExportData(summary, classFilter, statusFilter),
                'csv',
              )
            }
          >
            CSV
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            onClick={() =>
              downloadExportReport(
                buildDailyCampaignExportData(summary, classFilter, statusFilter),
                'xlsx',
              )
            }
          >
            Excel
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={() =>
              downloadExportReport(buildDailyGroupExportData(fullSummaryWithAllClasses), 'pdf')
            }
          >
            Summary PDF
          </Button>
          <Button
            size="sm"
            variant="primary"
            isLoading={isBatchDownloading}
            disabled={separatePdfTargets.length === 0}
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={() => void handleDownloadSeparateClassPdfs()}
          >
            {classFilter === 'all'
              ? `Daily Performance PDFs (${separatePdfTargets.length})`
              : `${classFilter} Daily Performance PDF`}
          </Button>
        </div>
      </div>

      {batchStatus && (
        <div
          role="status"
          className="rounded-[12px] bg-primary-soft border border-[#ded8ca] px-4 py-2 text-xs font-medium text-primary"
        >
          {batchStatus}
        </div>
      )}

      {/* Campaign KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          label="Enrolled"
          value={scopedKpis.enrolled}
          tone="blue"
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Achieved"
          value={scopedKpis.achieved}
          tone="emerald"
          subtitle={`${scopedKpis.exceeded} exceeded`}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Below Target"
          value={scopedKpis.below}
          tone="amber"
          icon={<Target className="w-4 h-4" />}
        />
        <StatCard
          label="Not Started"
          value={scopedKpis.notStarted}
          tone="violet"
          icon={<AlertCircle className="w-4 h-4" />}
        />
        <StatCard
          label="Juz Today"
          value={scopedKpis.juzRead}
          tone="sage"
          subtitle={`${scopedKpis.juzCompleted} full Juz`}
          icon={<BookOpen className="w-4 h-4" />}
        />
        <StatCard
          featured
          label="Achievement"
          value={`${scopedKpis.achievementPercent}%`}
          tone="emerald"
          progress={scopedKpis.achievementPercent}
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
            label="Class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Classes (1–10)' },
              ...allClassNames.map((c) => ({ value: c, label: c })),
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

        <div className="mt-3 pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 text-ink-secondary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyNonEmptyPdf}
              onChange={(e) => setOnlyNonEmptyPdf(e.target.checked)}
              className="accent-[#141817] rounded"
            />
            <span>Separate PDF download: only classes with students</span>
          </label>
          <span className="text-[11px] text-ink-muted">
            Tip: Select a class above to download just that class&apos;s filtered PDF.
          </span>
        </div>
      </Card>

      {/* Class Chart + Class-wise Summary Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle className="text-base">Class Juz Read ({summary.date})</CardTitle>
              <CardDescription>Classes 1–10 canonical Juz read today</CardDescription>
            </div>
          </CardHeader>
          <div className="h-64 w-full">
            {chartData.length === 0 ? (
              <p className="text-xs text-ink-muted py-16 text-center">No class data.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ddd0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#6c7a70' }} />
                  <YAxis tick={{ fontSize: 10.5, fill: '#6c7a70' }} />
                  <Tooltip
                    formatter={(value: number) => [`${value} Juz`, 'Juz Read']}
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.fullLabel ?? '')
                    }
                  />
                  <Bar dataKey="juzRead" name="Juz Read" fill="#141817" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-7 space-y-3">
          <CardHeader className="mb-0">
            <div>
              <CardTitle className="text-base">Class-wise Performance (1–10)</CardTitle>
              <CardDescription>Daily target achievement & 1-click class PDFs</CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadExportReport(buildDailyGroupExportData(fullSummaryWithAllClasses), 'csv')
                }
              >
                Class CSV
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="w-3 h-3" />}
                onClick={() => handleExportPeriod('weekly', 'pdf')}
              >
                Weekly PDF
              </Button>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="w-3 h-3" />}
                onClick={() => handleExportPeriod('monthly', 'pdf')}
              >
                Monthly PDF
              </Button>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Class</th>
                  <th className="py-2 pr-2 font-semibold">Students</th>
                  <th className="py-2 pr-2 font-semibold">Achieved</th>
                  <th className="py-2 pr-2 font-semibold">Below</th>
                  <th className="py-2 pr-2 font-semibold">Not Started</th>
                  <th className="py-2 pr-2 font-semibold">Juz Read</th>
                  <th className="py-2 pr-2 font-semibold text-right">Hit %</th>
                  <th className="py-2 font-semibold text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredClasses.map((g) => (
                  <tr
                    key={g.groupName}
                    className={
                      classFilter === g.groupName
                        ? 'bg-primary-soft/50'
                        : 'hover:bg-surface-hover/50'
                    }
                  >
                    <td className="py-2 pr-3">
                      <button
                        type="button"
                        onClick={() =>
                          setClassFilter((prev) => (prev === g.groupName ? 'all' : g.groupName))
                        }
                        className="font-semibold text-ink hover:text-primary cursor-pointer text-left"
                      >
                        {g.groupName}
                      </button>
                    </td>
                    <td className="py-2 pr-2 tabular-nums">{g.studentCount}</td>
                    <td className="py-2 pr-2 tabular-nums text-primary font-semibold">
                      {g.achievedCount}
                    </td>
                    <td className="py-2 pr-2 tabular-nums">{g.belowTargetCount}</td>
                    <td className="py-2 pr-2 tabular-nums">{g.notStartedCount}</td>
                    <td className="py-2 pr-2 tabular-nums font-medium">{g.totalJuzRead}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-12 hidden sm:block">
                          <ProgressBar value={g.achievementPercent} tone="emerald" size="xs" />
                        </div>
                        <span className="font-semibold text-ink">{g.achievementPercent}%</span>
                      </div>
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Download className="w-3 h-3" />}
                        onClick={() =>
                          downloadExportReport(
                            buildDailyCampaignExportData(summary, g.groupName, statusFilter),
                            'pdf',
                          )
                        }
                        aria-label={`Download ${g.groupName} Daily Performance PDF`}
                      >
                        Daily PDF
                      </Button>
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
                  <th className="py-2 pr-3 font-semibold">Class</th>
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
