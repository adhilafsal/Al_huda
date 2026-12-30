import {
  Award,
  Download,
  Eye,
  Lock,
  Search,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
  Select,
} from '../../../components/ui';
import type { UserAccount } from '../../../types';
import { computeStudentSequentialProgress } from '../../progress/utils';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import type { CompetitionConfig } from '../types/competition';
import {
  PRIZE_TYPE_LABELS,
  TIE_BREAK_POLICY_LABELS,
  type CompetitionRulesConfig,
  type FinalizedCompetitionResults,
  type PrizeTier,
  type TieResolutionRecord,
} from '../types/prize';
import { computeCompetitionMetrics } from '../utils/competitionMetrics';
import {
  buildStudentReportExportData,
  downloadExportReport,
} from '../utils/reportExportUtils';
import { calculateWinners } from '../utils/winnerEngine';

interface LeaderboardPanelProps {
  competition: CompetitionConfig;
  rules: CompetitionRulesConfig;
  prizes: PrizeTier[];
  tieResolutions: TieResolutionRecord[];
  finalizedResults: FinalizedCompetitionResults | null;
  allStudents: UserAccount[];
  allRecords: RecitationRecord[];
  engine: QuranMetadataEngine | null;
}

export function LeaderboardPanel({
  competition,
  rules,
  prizes,
  tieResolutions,
  finalizedResults,
  allStudents,
  allRecords,
  engine,
}: LeaderboardPanelProps) {
  const [view, setView] = useState<'individual' | 'group'>('individual');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'eligible' | 'ineligible'>(
    'all',
  );
  const [sortBy, setSortBy] = useState<'khatms' | 'partial'>('khatms');
  const [inspectStudentId, setInspectStudentId] = useState<string | null>(null);

  const metrics = useMemo(
    () => computeCompetitionMetrics(competition, allStudents, allRecords, engine ?? undefined),
    [competition, allStudents, allRecords, engine],
  );

  const calculated = useMemo(
    () =>
      calculateWinners({
        competition,
        rules,
        prizes,
        tieResolutions,
        allStudents,
        allRecords,
        engine: engine ?? undefined,
      }),
    [competition, rules, prizes, tieResolutions, allStudents, allRecords, engine],
  );

  const studentById = useMemo(
    () => new Map(allStudents.map((s) => [s.id, s])),
    [allStudents],
  );

  // Never override finalized winner snapshots
  const sourceWinners = finalizedResults ? finalizedResults.winners : calculated.winners;

  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    for (const w of sourceWinners) set.add(w.groupName || 'Unassigned');
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sourceWinners]);

  const filteredWinners = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sourceWinners.filter((w) => {
      if (groupFilter !== 'all' && w.groupName !== groupFilter) return false;
      if (eligibilityFilter === 'eligible' && !w.eligibleForPrize) return false;
      if (eligibilityFilter === 'ineligible' && w.eligibleForPrize) return false;
      if (q) {
        const sid = (studentById.get(w.studentId)?.studentId ?? '').toLowerCase();
        const hit =
          w.studentName.toLowerCase().includes(q) ||
          w.username.toLowerCase().includes(q) ||
          sid.includes(q) ||
          w.groupName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    if (sortBy === 'partial') {
      return [...list].sort(
        (a, b) => b.partialAyahs - a.partialAyahs || b.completedKhatms - a.completedKhatms,
      );
    }
    return [...list].sort(
      (a, b) =>
        a.displayRank - b.displayRank ||
        b.completedKhatms - a.completedKhatms ||
        b.partialAyahs - a.partialAyahs,
    );
  }, [sourceWinners, search, groupFilter, eligibilityFilter, sortBy, studentById]);

  const podiumWinners = useMemo(
    () => sourceWinners.filter((w) => w.displayRank <= 3).slice(0, 6),
    [sourceWinners],
  );

  const inspectedStudent = useMemo(
    () => (inspectStudentId ? studentById.get(inspectStudentId) ?? null : null),
    [inspectStudentId, studentById],
  );

  const inspectedProgress = useMemo(
    () =>
      inspectedStudent
        ? computeStudentSequentialProgress(inspectedStudent.id, allRecords, engine ?? undefined)
        : null,
    [inspectedStudent, allRecords, engine],
  );

  const inspectedRecords = useMemo(
    () =>
      inspectedStudent
        ? allRecords
            .filter((r) => r.studentId === inspectedStudent.id)
            .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime))
        : [],
    [inspectedStudent, allRecords],
  );

  const inspectedDaily = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of inspectedRecords) {
      if (r.flag === 'excluded') continue;
      map.set(r.date, (map.get(r.date) ?? 0) + r.totalAyahs);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 7);
  }, [inspectedRecords]);

  return (
    <div className="space-y-6">
      {/* Winner Presentation Banner (Phase 6.5 Integration) */}
      <Card className="bg-surface-tinted border-[#f2dcd3]">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-4 w-4 text-primary" />
              Winner Standing — {competition.name}
            </CardTitle>
            <CardDescription>
              Policy: {TIE_BREAK_POLICY_LABELS[finalizedResults?.tieBreakPolicy ?? rules.tieBreakPolicy]}
            </CardDescription>
          </div>
          <Badge variant={finalizedResults ? 'emerald' : 'amber'}>
            {finalizedResults ? (
              <>
                <Lock className="h-3 w-3" /> Finalized Snapshot
              </>
            ) : (
              'Provisional Standings'
            )}
          </Badge>
        </CardHeader>

        {podiumWinners.length === 0 ? (
          <p className="text-xs text-ink-muted">No eligible participants ranked yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {podiumWinners.map((w) => (
              <button
                key={w.studentId}
                type="button"
                onClick={() => setInspectStudentId(w.studentId)}
                className="w-full text-left rounded-[14px] bg-surface border border-border p-4 space-y-2 card-shadow hover:border-primary/60 hover:bg-surface-hover transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <div className="flex items-center justify-between">
                  <Badge variant={w.displayRank === 1 ? 'emerald' : w.displayRank === 2 ? 'sage' : 'blue'}>
                    #{w.displayRank} {w.isTied ? '(Shared)' : ''}
                  </Badge>
                  <span className="text-xs font-bold text-primary tabular-nums">
                    {w.completedKhatms} Khatm(s)
                  </span>
                </div>
                <div>
                  <div className="font-bold text-sm text-ink">{w.studentName}</div>
                  <div className="text-[11px] text-ink-muted">
                    {w.groupName} · Partial: {w.partialPercent}% ({w.partialAyahs} ayahs)
                  </div>
                </div>
                {w.assignedPrize && (
                  <div className="text-[11px] font-medium text-ink-secondary pt-1 border-t border-border">
                    {w.assignedPrize.name} ({PRIZE_TYPE_LABELS[w.assignedPrize.prizeType]})
                  </div>
                )}
              </button>
            ))}
          </div>
        )}

        {finalizedResults && finalizedResults.specialRecognitionAwards.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#efd9d0] flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-ink-secondary inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-accent-amber" />
              Special Recognition:
            </span>
            {finalizedResults.specialRecognitionAwards.map((sr) => (
              <Badge key={`${sr.prizeId}-${sr.studentId}`} variant="amber">
                {sr.prizeName}: {sr.studentName}
              </Badge>
            ))}
          </div>
        )}
      </Card>

      {/* Switcher & Filters */}
      <Card padding="sm">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="inline-flex rounded-[10px] bg-surface-inset p-1 border border-border self-start">
            <button
              type="button"
              onClick={() => setView('individual')}
              className={[
                'px-3 py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors',
                view === 'individual'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              Individual Leaderboard
            </button>
            <button
              type="button"
              onClick={() => setView('group')}
              className={[
                'px-3 py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors',
                view === 'group'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              Group Leaderboard
            </button>
          </div>

          {view === 'individual' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 flex-1 lg:max-w-3xl">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-muted" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student or ID..."
                  className="w-full h-10 rounded-[10px] border border-border-strong bg-surface pl-8 pr-3 text-xs text-ink focus:outline-none focus:border-primary"
                />
              </div>
              <Select
                aria-label="Filter by group"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Groups' },
                  ...availableGroups.map((g) => ({ value: g, label: g })),
                ]}
              />
              <Select
                aria-label="Filter by participation eligibility"
                value={eligibilityFilter}
                onChange={(e) =>
                  setEligibilityFilter(e.target.value as 'all' | 'eligible' | 'ineligible')
                }
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'eligible', label: 'Prize Eligible' },
                  { value: 'ineligible', label: 'Below Min Khatm' },
                ]}
              />
              <Select
                aria-label="Sort leaderboard"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'khatms' | 'partial')}
                options={[
                  { value: 'khatms', label: 'Sort: Completed Khatms' },
                  { value: 'partial', label: 'Sort: Partial Progress' },
                ]}
              />
            </div>
          )}
        </div>
      </Card>

      {/* Individual Table */}
      {view === 'individual' ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">Private Individual Leaderboard</CardTitle>
              <CardDescription>
                Completed sequential Khatms are the primary rank metric. Students cannot view this
                table.
              </CardDescription>
            </div>
            <Badge variant="emerald">{filteredWinners.length} student(s)</Badge>
          </CardHeader>

          {filteredWinners.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No matching students"
              description="Adjust your search, group, or status filters."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Rank</th>
                    <th className="py-2 pr-3 font-semibold">Student</th>
                    <th className="py-2 pr-3 font-semibold">Student ID</th>
                    <th className="py-2 pr-3 font-semibold">Group</th>
                    <th className="py-2 pr-3 font-semibold text-right">Completed Khatms</th>
                    <th className="py-2 pr-3 font-semibold text-right">Partial Progress</th>
                    <th className="py-2 pr-3 font-semibold text-right">Total Ayahs</th>
                    <th className="py-2 pr-3 font-semibold">Participation</th>
                    <th className="py-2 pr-3 font-semibold">Achievement</th>
                    <th className="py-2 text-right font-semibold">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredWinners.map((w) => {
                    const stu = studentById.get(w.studentId);
                    const totalAyahs = w.completedKhatms * 6236 + w.partialAyahs;
                    return (
                      <tr
                        key={w.studentId}
                        onClick={() => setInspectStudentId(w.studentId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectStudentId(w.studentId);
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        className="hover:bg-surface-inset/70 transition-colors cursor-pointer focus:outline-none focus:bg-surface-inset"
                      >
                        <td className="py-2.5 pr-3 font-bold tabular-nums whitespace-nowrap">
                          #{w.displayRank}
                          {w.isTied && (
                            <Badge variant="amber" className="ml-1">
                              Tied
                            </Badge>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-ink">{w.studentName}</div>
                          <div className="text-ink-muted">@{w.username}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-ink-secondary">
                          {stu?.studentId ?? 'N/A'}
                        </td>
                        <td className="py-2.5 pr-3 text-ink-secondary">{w.groupName}</td>
                        <td className="py-2.5 pr-3 text-right font-bold text-primary tabular-nums">
                          {w.completedKhatms}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-ink-secondary tabular-nums">
                          {w.partialPercent}% ({w.partialAyahs})
                        </td>
                        <td className="py-2.5 pr-3 text-right text-ink-secondary tabular-nums">
                          {totalAyahs.toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge variant={w.eligibleForPrize ? 'emerald' : 'neutral'}>
                            {w.eligibleForPrize ? 'Eligible' : 'Active'}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-3">
                          {w.assignedPrize ? (
                            <Badge variant="sage">
                              <Award className="h-3 w-3" /> {w.assignedPrize.name}
                            </Badge>
                          ) : w.completedKhatms >= competition.individualKhatmTarget ? (
                            <Badge variant="emerald">Target Met</Badge>
                          ) : (
                            <span className="text-ink-muted">In Progress</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectStudentId(w.studentId);
                            }}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        /* Group Leaderboard */
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">Group Competition Rankings</CardTitle>
              <CardDescription>
                Aggregated group totals (separate from individual rankings). Ranked by total
                completed sequential Khatms.
              </CardDescription>
            </div>
            <Badge variant="blue">{metrics.groupPerformance.length} group(s)</Badge>
          </CardHeader>

          {metrics.groupPerformance.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No group standings"
              description="Assign eligible active students to groups to view group competition totals."
            />
          ) : (
            <div className="space-y-3">
              {metrics.groupPerformance.map((gp, idx) => (
                <div
                  key={gp.groupName}
                  className="rounded-[14px] border border-border bg-surface-inset p-4 space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-[9px] bg-primary text-white text-xs font-bold flex items-center justify-center tabular-nums">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="font-bold text-sm text-ink">{gp.groupName}</div>
                        <div className="text-[11px] text-ink-muted">
                          {gp.memberCount} participating student(s)
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                      <Badge variant="emerald">{gp.totalCompletedKhatms} Completed Khatms</Badge>
                      <span className="text-ink-secondary">
                        Combined partial: {gp.combinedPartialAyahs.toLocaleString()} ayahs (avg{' '}
                        {gp.averagePartialPercent}%)
                      </span>
                    </div>
                  </div>
                  {gp.groupTarget !== undefined && (
                    <ProgressBar
                      value={gp.totalCompletedKhatms}
                      max={gp.groupTarget}
                      label={`Group Khatm target: ${gp.totalCompletedKhatms} / ${gp.groupTarget}`}
                      showLabel
                      size="xs"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Student Performance Inspector Modal */}
      {inspectedStudent && inspectedProgress && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e2a21]/45 backdrop-blur-[2px] p-3 sm:p-4 animate-backdrop-enter"
          role="dialog"
          aria-modal="true"
          onClick={() => setInspectStudentId(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-[20px] bg-surface border border-border dropdown-shadow p-4 sm:p-6 space-y-5 animate-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Darul Hasanath · Student Performance Inspector
                </div>
                <h3 className="text-xl font-bold text-ink mt-0.5">{inspectedStudent.fullName}</h3>
                <p className="text-xs text-ink-muted">
                  @{inspectedStudent.username} · ID: {inspectedStudent.studentId ?? 'N/A'} · Group:{' '}
                  {inspectedStudent.groupName || 'Unassigned'} · Status: {inspectedStudent.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectStudentId(null)}
                className="p-1.5 rounded-[8px] text-ink-muted hover:text-ink hover:bg-surface-inset"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Progress Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-[12px] bg-primary-soft border border-[#f0cec0] p-3 text-center">
                <div className="text-xl font-bold text-primary tabular-nums">
                  {inspectedProgress.completedKhatms}
                </div>
                <div className="text-[11px] text-primary/80 font-medium">Completed Khatms</div>
              </div>
              <div className="rounded-[12px] bg-surface-inset border border-border p-3 text-center">
                <div className="text-xl font-bold text-ink tabular-nums">
                  {inspectedProgress.currentKhatmPercentage}%
                </div>
                <div className="text-[11px] text-ink-muted font-medium">Current Khatm</div>
              </div>
              <div className="rounded-[12px] bg-surface-inset border border-border p-3 text-center">
                <div className="text-xl font-bold text-ink tabular-nums">
                  {inspectedProgress.currentKhatmAyahsCompleted}
                </div>
                <div className="text-[11px] text-ink-muted font-medium">Current Ayahs</div>
              </div>
              <div className="rounded-[12px] bg-surface-inset border border-border p-3 text-center">
                <div className="text-xl font-bold text-ink tabular-nums">
                  {inspectedRecords.length}
                </div>
                <div className="text-[11px] text-ink-muted font-medium">Sessions</div>
              </div>
            </div>

            {/* Export Individual Report */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-surface-tinted border border-[#f2dcd3] px-4 py-3">
              <span className="text-xs font-semibold text-ink">
                Export Individual Student Report
              </span>
              <div className="flex gap-2">
                {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
                  <Button
                    key={fmt}
                    variant="secondary"
                    size="sm"
                    leftIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={() =>
                      downloadExportReport(
                        buildStudentReportExportData(
                          inspectedStudent,
                          allRecords,
                          engine ?? undefined,
                        ),
                        fmt,
                      )
                    }
                  >
                    {fmt.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>

            {/* Khatm Cycles */}
            <div>
              <h4 className="text-xs font-bold text-ink mb-2">Khatm Completion History</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {inspectedProgress.allCycles.map((c) => (
                  <div
                    key={c.khatmNumber}
                    className="rounded-[10px] border border-border bg-surface-inset p-3 text-xs flex justify-between items-center"
                  >
                    <div>
                      <div className="font-semibold text-ink">Khatm #{c.khatmNumber}</div>
                      <div className="text-[11px] text-ink-muted">
                        Started {c.startDate}
                        {c.completionDate ? ` · Done ${c.completionDate}` : ''}
                      </div>
                    </div>
                    <Badge variant={c.status === 'completed' ? 'emerald' : 'sage'}>
                      {c.status === 'completed' ? 'Completed' : `${c.ayahsCompleted} ayahs`}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            {/* Daily Activity */}
            {inspectedDaily.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-ink mb-2">Recent Daily Activity</h4>
                <div className="space-y-1.5">
                  {inspectedDaily.map(([date, ayahs]) => (
                    <div key={date} className="flex items-center gap-3 text-xs">
                      <span className="w-24 text-ink-muted tabular-nums">{date}</span>
                      <div className="flex-1">
                        <ProgressBar value={ayahs} max={Math.max(...inspectedDaily.map((d) => d[1]), 1)} size="xs" />
                      </div>
                      <span className="w-20 text-right font-semibold text-ink tabular-nums">
                        {ayahs} ayahs
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Records */}
            <div>
              <h4 className="text-xs font-bold text-ink mb-2">
                Recitation Records ({inspectedRecords.length})
              </h4>
              {inspectedRecords.length === 0 ? (
                <p className="text-xs text-ink-muted">No recitation records logged yet.</p>
              ) : (
                <div className="overflow-x-auto max-h-48 overflow-y-auto border border-border rounded-[10px]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-inset border-b border-border text-ink-muted sticky top-0">
                      <tr>
                        <th className="py-1.5 px-3 font-semibold">Date</th>
                        <th className="py-1.5 px-3 font-semibold">Range</th>
                        <th className="py-1.5 px-3 font-semibold text-right">Ayahs</th>
                        <th className="py-1.5 px-3 font-semibold">Flag</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {inspectedRecords.map((r) => (
                        <tr key={r.id}>
                          <td className="py-1.5 px-3 tabular-nums">{r.date}</td>
                          <td className="py-1.5 px-3 tabular-nums">
                            {r.startSurah}:{r.startAyah} → {r.endSurah}:{r.endAyah}
                          </td>
                          <td className="py-1.5 px-3 text-right tabular-nums">{r.totalAyahs}</td>
                          <td className="py-1.5 px-3">
                            <Badge
                              variant={
                                r.flag === 'excluded'
                                  ? 'danger'
                                  : r.flag === 'flagged'
                                    ? 'amber'
                                    : 'neutral'
                              }
                            >
                              {r.flag}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <Button variant="secondary" onClick={() => setInspectStudentId(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
