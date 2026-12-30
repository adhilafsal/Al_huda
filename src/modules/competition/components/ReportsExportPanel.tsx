import {
  Award,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Trophy,
  Users,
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
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  StatCard,
} from '../../../components/ui';
import type { UserAccount } from '../../../types';
import {
  buildCampaignPeriodReport,
  computeAdminDailyCampaignSummary,
} from '../../progress/utils';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import { getSystemSettingsSync } from '../../system/services/systemSettingsService';
import { COMPETITION_STATUS_LABELS, type CompetitionConfig } from '../types/competition';
import type {
  CompetitionRulesConfig,
  FinalizedCompetitionResults,
  PrizeTier,
  TieResolutionRecord,
} from '../types/prize';
import { computeCompetitionMetrics } from '../utils/competitionMetrics';
import {
  buildCampaignPeriodExportData,
  buildCompetitionSummaryExportData,
  buildDailyCampaignExportData,
  buildDailyGroupExportData,
  buildGroupReportExportData,
  buildKhatmHistoryExportData,
  buildLeaderboardExportData,
  buildRecitationRecordsExportData,
  buildWinnerListExportData,
  downloadExportReport,
  type ExportTablePayload,
} from '../utils/reportExportUtils';
import { calculateWinners } from '../utils/winnerEngine';

interface ReportsExportPanelProps {
  competition: CompetitionConfig;
  allCompetitions: CompetitionConfig[];
  rules: CompetitionRulesConfig;
  prizes: PrizeTier[];
  tieResolutions: TieResolutionRecord[];
  finalizedResults: FinalizedCompetitionResults | null;
  allStudents: UserAccount[];
  allRecords: RecitationRecord[];
  engine: QuranMetadataEngine | null;
}

export function ReportsExportPanel({
  competition,
  allCompetitions,
  rules,
  prizes,
  tieResolutions,
  finalizedResults,
  allStudents,
  allRecords,
  engine,
}: ReportsExportPanelProps) {
  const [groupFilter, setGroupFilter] = useState('all');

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

  const studentById = useMemo(() => new Map(allStudents.map((s) => [s.id, s])), [allStudents]);
  const winners = finalizedResults ? finalizedResults.winners : calculated.winners;

  const groupNames = useMemo(() => {
    const set = new Set<string>();
    for (const s of allStudents) set.add(s.groupName || 'Unassigned');
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allStudents]);

  const filteredWinners = useMemo(
    () => (groupFilter === 'all' ? winners : winners.filter((w) => w.groupName === groupFilter)),
    [winners, groupFilter],
  );

  const filteredGroups = useMemo(
    () =>
      groupFilter === 'all'
        ? metrics.groupPerformance
        : metrics.groupPerformance.filter((g) => g.groupName === groupFilter),
    [metrics.groupPerformance, groupFilter],
  );

  const filteredStudents = useMemo(
    () =>
      groupFilter === 'all'
        ? allStudents
        : allStudents.filter((s) => (s.groupName || 'Unassigned') === groupFilter),
    [allStudents, groupFilter],
  );

  const filteredRecords = useMemo(() => {
    const allowedIds = new Set(filteredStudents.map((s) => s.id));
    return allRecords.filter((r) => r.flag !== 'excluded' && allowedIds.has(r.studentId));
  }, [allRecords, filteredStudents]);

  const dailyChartData = useMemo(() => {
    const bucket = new Map<string, number>();
    for (const r of filteredRecords) {
      bucket.set(r.date, (bucket.get(r.date) ?? 0) + r.totalAyahs);
    }
    return Array.from(bucket.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, ayahs]) => ({ date: date.slice(5), ayahs }));
  }, [filteredRecords]);

  const groupChartData = useMemo(
    () =>
      filteredGroups.map((g) => ({
        group: g.groupName.length > 16 ? `${g.groupName.slice(0, 14)}..` : g.groupName,
        khatms: g.totalCompletedKhatms,
        avgPartial: g.averagePartialPercent,
      })),
    [filteredGroups],
  );

  const exportItems: Array<{
    id: string;
    title: string;
    desc: string;
    build: () => ExportTablePayload;
  }> = [
    {
      id: 'leaderboard',
      title: 'Complete Leaderboard',
      desc: finalizedResults
        ? 'Finalized official snapshot (filtered by group).'
        : 'Provisional sequential Khatm rankings (filtered by group).',
      build: () =>
        buildLeaderboardExportData(
          competition,
          filteredWinners,
          studentById,
          Boolean(finalizedResults),
        ),
    },
    {
      id: 'winners',
      title: finalizedResults ? 'Finalized Winner List' : 'Provisional Winner List',
      desc: 'Top positions, prize tiers, and special recognition awards.',
      build: () => buildWinnerListExportData(competition, filteredWinners, finalizedResults),
    },
    {
      id: 'groups',
      title: 'Group Performance Report',
      desc: 'Group-level completed Khatms, combined partial progress, and targets.',
      build: () => buildGroupReportExportData(competition, filteredGroups),
    },
    {
      id: 'competition_summary',
      title: 'Competition Summary',
      desc: 'All Darul Hasanath competitions, dates, statuses, and targets.',
      build: () => buildCompetitionSummaryExportData(allCompetitions),
    },
    {
      id: 'khatm_history',
      title: 'Khatm Completion History',
      desc: 'Per-student sequential Khatm cycles (1:1 → 114:6).',
      build: () =>
        buildKhatmHistoryExportData(filteredStudents, allRecords, engine ?? undefined),
    },
    {
      id: 'recitation_records',
      title: 'Recitation Records',
      desc: 'Verified recitation logs (excludes passwords & credentials).',
      build: () => buildRecitationRecordsExportData(filteredRecords),
    },
    {
      id: 'daily_target',
      title: 'Daily Target Performance Report',
      desc: 'Per-student progress against the configured daily Juz target (default 3 Juz/day).',
      build: () => {
        const settings = getSystemSettingsSync();
        const summary = computeAdminDailyCampaignSummary(filteredStudents, allRecords, {
          dailyTarget: settings.competitionDefaults.dailyJuzTarget,
          timeZone: settings.institution.timeZone,
          engine: engine ?? undefined,
        });
        return buildDailyCampaignExportData(summary);
      },
    },
    {
      id: 'daily_group_target',
      title: 'Daily Group Target Report',
      desc: 'Group-wise achievement counts, Juz read, and completion percentages for today.',
      build: () => {
        const settings = getSystemSettingsSync();
        const summary = computeAdminDailyCampaignSummary(filteredStudents, allRecords, {
          dailyTarget: settings.competitionDefaults.dailyJuzTarget,
          timeZone: settings.institution.timeZone,
          engine: engine ?? undefined,
        });
        return buildDailyGroupExportData(summary);
      },
    },
    {
      id: 'weekly_campaign',
      title: 'Weekly Campaign Report',
      desc: 'Week-by-week student-days, target achievement rates, and total Juz read.',
      build: () => {
        const settings = getSystemSettingsSync();
        const rows = buildCampaignPeriodReport(filteredStudents, allRecords, 'weekly', {
          dailyTarget: settings.competitionDefaults.dailyJuzTarget,
          timeZone: settings.institution.timeZone,
          engine: engine ?? undefined,
        });
        return buildCampaignPeriodExportData(
          'weekly',
          rows,
          settings.competitionDefaults.dailyJuzTarget,
        );
      },
    },
    {
      id: 'monthly_campaign',
      title: 'Monthly Campaign Report',
      desc: 'Month-by-month campaign totals, Juz completed, and target achievement stats.',
      build: () => {
        const settings = getSystemSettingsSync();
        const rows = buildCampaignPeriodReport(filteredStudents, allRecords, 'monthly', {
          dailyTarget: settings.competitionDefaults.dailyJuzTarget,
          timeZone: settings.institution.timeZone,
          engine: engine ?? undefined,
        });
        return buildCampaignPeriodExportData(
          'monthly',
          rows,
          settings.competitionDefaults.dailyJuzTarget,
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Participating Students"
          value={filteredWinners.length}
          icon={<Users className="h-4 w-4" />}
          tone="blue"
        />
        <StatCard
          label="Completed Khatms"
          value={filteredWinners.reduce((s, w) => s + w.completedKhatms, 0)}
          icon={<Trophy className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Avg Partial Progress"
          value={`${metrics.averagePartialPercent}%`}
          icon={<Award className="h-4 w-4" />}
          tone="sage"
        />
        <StatCard
          label="Active Sessions"
          value={filteredRecords.length}
          icon={<BarChart3 className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">Daily Recitation Activity</CardTitle>
              <CardDescription>Total ayahs recorded per day (excluding excluded logs).</CardDescription>
            </div>
          </CardHeader>
          <div className="h-64 w-full">
            {dailyChartData.length === 0 ? (
              <p className="text-xs text-ink-muted py-20 text-center">No activity data available.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ddd0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6c7a70' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6c7a70' }} />
                  <Tooltip />
                  <Bar dataKey="ayahs" name="Ayahs" fill="#0e4a38" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">Group Completed Khatms</CardTitle>
              <CardDescription>
                Completed sequential Khatms by Darul Hasanath group.
              </CardDescription>
            </div>
          </CardHeader>
          <div className="h-64 w-full">
            {groupChartData.length === 0 ? (
              <p className="text-xs text-ink-muted py-20 text-center">No group data available.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groupChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ddd0" />
                  <XAxis dataKey="group" tick={{ fontSize: 11, fill: '#6c7a70' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6c7a70' }} />
                  <Tooltip />
                  <Bar dataKey="khatms" name="Completed Khatms" fill="#c59a3f" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Export Center */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Download className="h-4 w-4 text-primary" />
              Institutional Export Center (CSV, Excel & PDF)
            </CardTitle>
            <CardDescription>
              Formula-injection protected CSV (CWE-1236), native Excel (.xlsx), and multi-page
              Darul Hasanath PDF reports. Passwords and credentials are never exported.
            </CardDescription>
          </div>
          <div className="w-full sm:w-56">
            <Select
              aria-label="Filter exports by group"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Groups' },
                ...groupNames.map((g) => ({ value: g, label: g })),
              ]}
            />
          </div>
        </CardHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exportItems.map((item) => (
            <div
              key={item.id}
              className="rounded-[14px] border border-border bg-surface-inset p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="font-semibold text-sm text-ink">{item.title}</div>
                <p className="text-xs text-ink-muted mt-0.5">{item.desc}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                  onClick={() => downloadExportReport(item.build(), 'csv')}
                >
                  CSV
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileSpreadsheet className="h-3.5 w-3.5" />}
                  onClick={() => downloadExportReport(item.build(), 'xlsx')}
                >
                  Excel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => downloadExportReport(item.build(), 'pdf')}
                >
                  PDF
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Competition History Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Competition History</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-ink-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">Competition</th>
                <th className="py-2 pr-3 font-semibold">Year</th>
                <th className="py-2 pr-3 font-semibold">Dates</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold text-right">Target (Khatms)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {allCompetitions.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-3 font-semibold text-ink">{c.name}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{c.year}</td>
                  <td className="py-2.5 pr-3 text-ink-muted tabular-nums">
                    {c.startDate} → {c.endDate}
                  </td>
                  <td className="py-2.5 pr-3">
                    <Badge variant={c.status === 'active' ? 'emerald' : 'neutral'}>
                      {COMPETITION_STATUS_LABELS[c.status]}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{c.individualKhatmTarget}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
