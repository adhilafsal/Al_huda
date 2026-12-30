import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '../../../components/layout';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  ProgressBar,
  Select,
  StatCard,
} from '../../../components/ui';
import { useRecitation } from '../../../context/RecitationContext';
import {
  buildCampaignPeriodExportData,
  buildClassOverallAnalysisExportData,
  buildClassStudentAnalysisExportData,
  downloadExportReport,
  downloadSeparateClassPdfs,
  type ClassOverallAnalysisRow,
} from '../../competition/utils/reportExportUtils';
import { CLASS_NAMES, compareClassNames } from '../../groups/services/groupService';
import { useQuranMetadata } from '../../quran';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import { CompletionHistory } from '../components/CompletionHistory';
import { RecitationBarChart } from '../components/ProgressChart';
import { QuranCompletionCard } from '../components/QuranCompletionCard';
import { useAdminProgress } from '../hooks';
import type { AdminStudentProgressRow } from '../types/progress';
import { buildCampaignPeriodReport } from '../utils/dailyTargetEngine';

export function AdminAnalyticsPage() {
  const { records } = useRecitation();
  const { engine } = useQuranMetadata();
  const settings = getSystemSettingsSync();

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [studentQuery, setStudentQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [completionFilter, setCompletionFilter] = useState('all');
  const [progressFilter, setProgressFilter] = useState('all');
  const [onlyNonEmptyPdf, setOnlyNonEmptyPdf] = useState(true);
  const [batchStatus, setBatchStatus] = useState('');
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);
  const [inspectRow, setInspectRow] = useState<AdminStudentProgressRow | null>(null);

  const summary = useAdminProgress({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  // Always include Classes 1–10 plus any custom class/group names
  const allClassNames = useMemo(() => {
    const names = new Set<string>([
      ...CLASS_NAMES,
      ...summary.rows.map((r) => r.groupName).filter(Boolean),
    ]);
    return Array.from(names).sort(compareClassNames);
  }, [summary.rows]);

  // Class-wise overall & Khatm breakdown (Classes 1–10)
  const classSummaryRows = useMemo<ClassOverallAnalysisRow[]>(() => {
    return allClassNames.map((className) => {
      const members = summary.rows.filter((r) => r.groupName === className);
      const studentCount = members.length;
      const activeStudents = members.filter((r) => r.totalSessions > 0).length;
      const totalKhatms = members.reduce((s, r) => s + r.completedCyclesCount, 0);
      const avgKhatmPercent =
        studentCount > 0
          ? Number(
              (
                members.reduce((s, r) => s + r.activeCyclePercent, 0) / studentCount
              ).toFixed(1),
            )
          : 0;
      const totalAyahs = members.reduce((s, r) => s + r.totalAyahsRecited, 0);
      const totalSessions = members.reduce((s, r) => s + r.totalSessions, 0);
      return {
        className,
        studentCount,
        activeStudents,
        totalKhatms,
        avgKhatmPercent,
        totalAyahs,
        totalSessions,
      };
    });
  }, [allClassNames, summary.rows]);

  const filteredRows = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return summary.rows.filter((row) => {
      if (classFilter !== 'all' && row.groupName !== classFilter) return false;
      if (q && !row.studentName.toLowerCase().includes(q) && !row.username.toLowerCase().includes(q)) {
        return false;
      }
      if (completionFilter === '0' && row.completedCyclesCount !== 0) return false;
      if (completionFilter === '1+' && row.completedCyclesCount < 1) return false;
      if (completionFilter === '2+' && row.completedCyclesCount < 2) return false;
      if (progressFilter === 'under25' && row.activeCyclePercent >= 25) return false;
      if (progressFilter === '25to75' && (row.activeCyclePercent < 25 || row.activeCyclePercent > 75)) {
        return false;
      }
      if (progressFilter === 'over75' && row.activeCyclePercent <= 75) return false;
      return true;
    });
  }, [summary.rows, classFilter, studentQuery, completionFilter, progressFilter]);

  const classChartData = classSummaryRows.map((c) => ({
    label: c.className.replace(/^Class\s+/i, 'C'),
    fullLabel: c.className,
    avgPercent: c.avgKhatmPercent,
    khatms: c.totalKhatms,
  }));

  const handleDownloadPeriodPdf = (granularity: 'daily' | 'weekly' | 'monthly') => {
    const scopedStudents = (
      classFilter === 'all'
        ? summary.rows
        : summary.rows.filter((r) => r.groupName === classFilter)
    ).map((r) => ({ id: r.studentId }));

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
    downloadExportReport(payload, 'pdf');
  };

  const separatePdfClasses = useMemo(() => {
    const base =
      classFilter === 'all'
        ? classSummaryRows
        : classSummaryRows.filter((c) => c.className === classFilter);
    return onlyNonEmptyPdf && classFilter === 'all'
      ? base.filter((c) => c.studentCount > 0)
      : base;
  }, [classSummaryRows, classFilter, onlyNonEmptyPdf]);

  const handleDownloadSeparateClassPdfs = async () => {
    if (separatePdfClasses.length === 0 || isBatchDownloading) return;
    setIsBatchDownloading(true);
    try {
      const payloads = separatePdfClasses.map((c) => {
        const classStudents = filteredRows.filter((r) => r.groupName === c.className);
        return buildClassStudentAnalysisExportData(classStudents, c.className, {
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        });
      });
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
    <div className="space-y-6">
      <PageHeader
        title="Class & Cohort Analytics"
        subtitle="Class 1–10 overall Khatm progress, period reports, and PDF downloads"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() =>
                downloadExportReport(
                  buildClassOverallAnalysisExportData(classSummaryRows, {
                    dateFrom: dateFrom || undefined,
                    dateTo: dateTo || undefined,
                  }),
                  'pdf',
                )
              }
            >
              Summary PDF
            </Button>
            <Button
              size="sm"
              variant="primary"
              isLoading={isBatchDownloading}
              disabled={separatePdfClasses.length === 0}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() => void handleDownloadSeparateClassPdfs()}
            >
              {classFilter === 'all'
                ? `Separate PDFs (${separatePdfClasses.length})`
                : `${classFilter} PDF`}
            </Button>
          </div>
        }
      />

      {batchStatus && (
        <div
          role="status"
          className="rounded-[12px] bg-primary-soft border border-[#ded8ca] px-4 py-2 text-xs font-medium text-primary"
        >
          {batchStatus}
        </div>
      )}

      {/* Overall Cohort KPIs */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Students" value={summary.totalRegisteredStudents} tone="blue" icon={<Users className="w-4 h-4" />} />
        <StatCard label="Active Readers" value={summary.activeReadingStudents} tone="emerald" icon={<UserCheck className="w-4 h-4" />} />
        <StatCard label="Total Sessions" value={summary.totalRecordedSessions} tone="violet" icon={<Activity className="w-4 h-4" />} />
        <StatCard label="Reported Ayahs" value={summary.totalReportedAyahs.toLocaleString()} tone="sage" icon={<BookOpen className="w-4 h-4" />} />
        <StatCard label="Completions" value={summary.totalQuranCompletions} tone="amber" icon={<Award className="w-4 h-4" />} />
        <StatCard
          label="≥1 Completion"
          value={summary.studentsWithCompletion}
          tone="emerald"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </section>

      {/* Class-wise Analysis (Classes 1–10) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-5 space-y-3">
          <CardHeader className="mb-0">
            <CardTitle className="text-base">Avg Khatm Progress by Class</CardTitle>
          </CardHeader>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3ddd0" />
                <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#6c7a70' }} />
                <YAxis unit="%" tick={{ fontSize: 10.5, fill: '#6c7a70' }} domain={[0, 100]} />
                <Tooltip
                  formatter={(value: number) => [`${value}%`, 'Avg Progress']}
                  labelFormatter={(_, payload) =>
                    String(payload?.[0]?.payload?.fullLabel ?? '')
                  }
                />
                <Bar dataKey="avgPercent" name="Avg Progress %" fill="#141817" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-border/70">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() => handleDownloadPeriodPdf('daily')}
            >
              Daily PDF
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() => handleDownloadPeriodPdf('weekly')}
            >
              Weekly PDF
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={() => handleDownloadPeriodPdf('monthly')}
            >
              Monthly PDF
            </Button>
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-7 space-y-3">
          <CardHeader className="mb-0">
            <CardTitle className="text-base">Class 1–10 Analysis & PDF Downloads</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Class</th>
                  <th className="py-2 pr-2 font-semibold">Students</th>
                  <th className="py-2 pr-2 font-semibold">Active</th>
                  <th className="py-2 pr-2 font-semibold">Khatms</th>
                  <th className="py-2 pr-2 font-semibold">Avg %</th>
                  <th className="py-2 pr-2 font-semibold">Ayahs</th>
                  <th className="py-2 font-semibold text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {classSummaryRows.map((c) => {
                  const classStudents = summary.rows.filter((r) => r.groupName === c.className);
                  return (
                    <tr
                      key={c.className}
                      className={
                        classFilter === c.className
                          ? 'bg-primary-soft/50'
                          : 'hover:bg-surface-hover/50'
                      }
                    >
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          onClick={() =>
                            setClassFilter((prev) => (prev === c.className ? 'all' : c.className))
                          }
                          className="font-semibold text-ink hover:text-primary cursor-pointer"
                        >
                          {c.className}
                        </button>
                      </td>
                      <td className="py-2 pr-2 tabular-nums">{c.studentCount}</td>
                      <td className="py-2 pr-2 tabular-nums">{c.activeStudents}</td>
                      <td className="py-2 pr-2 tabular-nums font-semibold text-primary">
                        {c.totalKhatms}
                      </td>
                      <td className="py-2 pr-2 tabular-nums">{c.avgKhatmPercent}%</td>
                      <td className="py-2 pr-2 tabular-nums">{c.totalAyahs.toLocaleString()}</td>
                      <td className="py-2 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<Download className="w-3 h-3" />}
                          onClick={() =>
                            downloadExportReport(
                              buildClassStudentAnalysisExportData(classStudents, c.className, {
                                dateFrom: dateFrom || undefined,
                                dateTo: dateTo || undefined,
                              }),
                              'pdf',
                            )
                          }
                          aria-label={`Download ${c.className} Analysis PDF`}
                        >
                          PDF
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Filters */}
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <Select
            label="Class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Classes (1–10)' },
              ...allClassNames.map((c) => ({ value: c, label: c })),
            ]}
          />
          <Input
            label="Student / Username"
            placeholder="Search student…"
            value={studentQuery}
            onChange={(e) => setStudentQuery(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" />}
          />
          <Input label="From Date" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <Input label="To Date" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          <Select
            label="Completions"
            value={completionFilter}
            onChange={(e) => setCompletionFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Any Count' },
              { value: '0', label: '0 Completions' },
              { value: '1+', label: '1+ Completions' },
              { value: '2+', label: '2+ Completions' },
            ]}
          />
          <Select
            label="Current Cycle %"
            value={progressFilter}
            onChange={(e) => setProgressFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Any Progress' },
              { value: 'under25', label: 'Under 25%' },
              { value: '25to75', label: '25% – 75%' },
              { value: 'over75', label: 'Over 75%' },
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
            Filters above apply to every downloaded class PDF.
          </span>
        </div>
      </Card>

      {/* Student-wise Table */}
      {filteredRows.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No students match these filters"
          description="Try broadening your search, class, or progress filters."
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-inset border-b border-border text-ink-muted font-semibold">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4 text-right">Completed Khatms</th>
                  <th className="py-3 px-4">Current Position</th>
                  <th className="py-3 px-4">Partial Progress</th>
                  <th className="py-3 px-4 text-right">Sessions</th>
                  <th className="py-3 px-4">Last Activity</th>
                  <th className="py-3 px-4 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredRows.map((row) => (
                  <tr key={row.studentId} className="hover:bg-surface-hover/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink">{row.studentName}</div>
                      <div className="text-[11px] text-ink-muted">@{row.username}</div>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary whitespace-nowrap">
                      {row.groupName}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Badge variant={row.completedCyclesCount > 0 ? 'emerald' : 'neutral'}>
                        {row.completedCyclesCount}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="font-semibold text-ink">
                        Khatm #{row.currentCycleNumber} · {row.nextExpectedSurah}:{row.nextExpectedAyah}
                      </div>
                      <div className="text-[10.5px] text-ink-muted">
                        p.{row.nextExpectedPage} · Juz {row.nextExpectedJuz}
                      </div>
                    </td>
                    <td className="py-3 px-4 w-44">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={row.activeCyclePercent} tone="emerald" size="xs" />
                        <span className="tabular-nums font-semibold text-ink-secondary w-11 text-right">
                          {row.activeCyclePercent}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-ink">
                      {row.totalSessions}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-ink-muted">
                      {row.lastActivityDate ?? '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                        onClick={() => setInspectRow(row)}
                      >
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Calculation Audit Modal for Individual Student */}
      {inspectRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Progress calculation for ${inspectRow.studentName}`}
        >
          <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
              <div>
                <h2 className="text-lg font-bold text-ink">{inspectRow.studentName}</h2>
                <p className="text-xs text-ink-muted">
                  @{inspectRow.username} · {inspectRow.groupName} ·{' '}
                  {inspectRow.snapshot.totalSessions} eligible sessions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectRow(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <QuranCompletionCard snapshot={inspectRow.snapshot} compact />
                <Card padding="lg">
                  <h3 className="text-sm font-semibold text-ink mb-3">Daily Reading Volume</h3>
                  <RecitationBarChart data={inspectRow.snapshot.dailySeries} height={210} />
                </Card>
              </div>
              <CompletionHistory cycles={inspectRow.snapshot.allCycles} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
