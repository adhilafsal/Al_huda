import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Eye,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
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
import { CompletionHistory } from '../components/CompletionHistory';
import { RecitationBarChart } from '../components/ProgressChart';
import { QuranCompletionCard } from '../components/QuranCompletionCard';
import { useAdminProgress } from '../hooks';
import type { AdminStudentProgressRow } from '../types/progress';

export function AdminAnalyticsPage() {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [studentQuery, setStudentQuery] = useState('');
  const [completionFilter, setCompletionFilter] = useState('all');
  const [progressFilter, setProgressFilter] = useState('all');
  const [inspectRow, setInspectRow] = useState<AdminStudentProgressRow | null>(null);

  const summary = useAdminProgress({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const filteredRows = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return summary.rows.filter((row) => {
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
  }, [summary.rows, studentQuery, completionFilter, progressFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cohort Khatm Analytics"
        subtitle="Private admin ranking by completed sequential Khatms (partial progress shown separately)"
        actions={<Badge variant="blue">Admin Only · Private</Badge>}
      />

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

      {/* Filters */}
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
      </Card>

      {/* Student-wise Table */}
      {filteredRows.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No students match these filters"
          description="Try broadening your search or progress filters."
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-inset border-b border-border text-ink-muted font-semibold">
                  <th className="py-3 px-4">Student</th>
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
                  @{inspectRow.username} · Deterministic cycle calculation breakdown (
                  {inspectRow.snapshot.totalSessions} eligible sessions,{' '}
                  {inspectRow.snapshot.excludedSessions} excluded,{' '}
                  {inspectRow.snapshot.flaggedSessions} flagged)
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
