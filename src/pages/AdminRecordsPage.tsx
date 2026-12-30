import {
  Activity,
  Award,
  BookOpen,
  Calendar,
  Eye,
  Flag,
  Search,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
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
  ProgressBar,
  Select,
  StatCard,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRecitation } from '../context/RecitationContext';
import { SURAHS, getSurahByNumber } from '../data/surahs';
import {
  analyzeRangeOverlap,
  FlagBadge,
  formatRecitationTime,
  recitationRecordService,
  RecordDetailModal,
  type RecitationRecord,
} from '../modules/recitation';

export function AdminRecordsPage() {
  const { user } = useAuth();
  const { records, getAuditLogsForRecord, setRecordFlag } = useRecitation();
  const navigate = useNavigate();

  const [studentQuery, setStudentQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [flagFilter, setFlagFilter] = useState('all');
  const [surahFilter, setSurahFilter] = useState('all');
  const [juzFilter, setJuzFilter] = useState('all');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [historyStudentId, setHistoryStudentId] = useState<string | null>(null);

  const summary = useMemo(() => recitationRecordService.computeAdminSummary(records), [records]);

  const filtered = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (historyStudentId && r.studentId !== historyStudentId) return false;
      if (flagFilter !== 'all' && r.flag !== flagFilter) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      if (surahFilter !== 'all') {
        const s = Number(surahFilter);
        if (s < r.startSurah || s > r.endSurah) return false;
      }
      if (juzFilter !== 'all') {
        const j = Number(juzFilter);
        if (j < r.startJuz || j > r.endJuz) return false;
      }
      if (q) {
        const match =
          (r.studentName ?? '').toLowerCase().includes(q) ||
          (r.username ?? '').toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [records, historyStudentId, studentQuery, dateFilter, flagFilter, surahFilter, juzFilter]);

  const selectedRecord = useMemo<RecitationRecord | null>(
    () => records.find((r) => r.id === selectedRecordId) ?? null,
    [records, selectedRecordId],
  );

  const selectedOverlap = useMemo(() => {
    if (!selectedRecord) return undefined;
    const sameStudent = records.filter((r) => r.studentId === selectedRecord.studentId);
    return analyzeRangeOverlap(
      selectedRecord.startPosition,
      selectedRecord.endPosition,
      sameStudent,
      selectedRecord.id,
    );
  }, [selectedRecord, records]);

  const clearFilters = () => {
    setStudentQuery('');
    setDateFilter('');
    setFlagFilter('all');
    setSurahFilter('all');
    setJuzFilter('all');
    setHistoryStudentId(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recitation Records Overview"
        subtitle="Automatically recorded sessions across all students — flag, correct, or exclude exceptions"
        actions={
          historyStudentId ? (
            <Button size="sm" variant="outline" onClick={() => setHistoryStudentId(null)}>
              Clear Student Filter
            </Button>
          ) : undefined
        }
      />

      {/* Live Summary Stat Cards (NO approval queue!) */}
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
          subtitle={`${summary.activeStudents} active`}
          icon={<Users className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Total Sessions"
          value={summary.totalSessions}
          tone="emerald"
          icon={<Activity className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Recorded Today"
          value={summary.recordedToday}
          tone="violet"
          icon={<Calendar className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Unique Ayahs"
          value={summary.totalUniqueAyahsAcrossCohort.toLocaleString()}
          tone="amber"
          subtitle={`${summary.flaggedCount} flagged · ${summary.excludedCount} excl.`}
          icon={<Flag className="w-4.5 h-4.5" />}
        />
      </section>

      {/* Most Active Students (Admin-only private view) */}
      <Card padding="lg">
        <CardHeader className="mb-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-4 h-4 text-primary" />
              <span>Most Active Students</span>
            </CardTitle>
            <CardDescription>Private to administrators — deduplicated unique coverage</CardDescription>
          </div>
        </CardHeader>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {summary.mostActiveStudents.slice(0, 3).map((stu, idx) => (
            <button
              key={stu.studentId}
              type="button"
              onClick={() => setHistoryStudentId(stu.studentId)}
              className="text-left rounded-[12px] bg-surface-inset border border-border/70 p-3.5 hover:border-border-strong transition-colors cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-ink truncate">
                    #{idx + 1} · {stu.studentName}
                  </div>
                  <div className="text-[10.5px] text-ink-muted">@{stu.username}</div>
                </div>
                <Badge variant="emerald">{stu.sessions} sessions</Badge>
              </div>
              <ProgressBar value={stu.completionPercent} tone="emerald" size="xs" />
              <div className="text-[11px] text-ink-secondary tabular-nums">
                {stu.uniqueAyahs.toLocaleString()} unique ayahs ({stu.completionPercent}%)
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Filters */}
      <Card padding="md" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            label="Student / Username"
            placeholder="Name, username, or ID…"
            value={studentQuery}
            onChange={(e) => setStudentQuery(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" />}
          />
          <Input
            label="Date"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
          <Select
            label="Flag State"
            value={flagFilter}
            onChange={(e) => setFlagFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Records' },
              { value: 'normal', label: 'Recorded (Normal)' },
              { value: 'flagged', label: 'Flagged' },
              { value: 'excluded', label: 'Excluded' },
            ]}
          />
          <Select
            label="Surah"
            value={surahFilter}
            onChange={(e) => setSurahFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Surahs' },
              ...SURAHS.map((s) => ({ value: String(s.number), label: `${s.number}. ${s.name}` })),
            ]}
          />
          <Select
            label="Juz"
            value={juzFilter}
            onChange={(e) => setJuzFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Juz' },
              ...Array.from({ length: 30 }, (_, i) => ({
                value: String(i + 1),
                label: `Juz ${i + 1}`,
              })),
            ]}
          />
        </div>
      </Card>

      {/* Records Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-5 h-5" />}
          title="No records match these filters"
          description="Try broadening your filter selection to view student recitation activity."
          action={
            <Button size="sm" variant="outline" onClick={clearFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-inset border-b border-border text-ink-muted font-semibold">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Quran Range</th>
                  <th className="py-3 px-4 text-right">Ayahs</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((record) => {
                  const sStart = getSurahByNumber(record.startSurah)?.name ?? `S${record.startSurah}`;
                  const sEnd = getSurahByNumber(record.endSurah)?.name ?? `S${record.endSurah}`;
                  const rangeLabel =
                    record.startSurah === record.endSurah
                      ? `${sStart} ${record.startAyah}–${record.endAyah}`
                      : `${sStart} ${record.startAyah} → ${sEnd} ${record.endAyah}`;

                  const sameStudent = records.filter((r) => r.studentId === record.studentId);
                  const rowOverlap = analyzeRangeOverlap(
                    record.startPosition,
                    record.endPosition,
                    sameStudent,
                    record.id,
                  );

                  return (
                    <tr key={record.id} className="hover:bg-surface-hover/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink">
                          {record.studentName ?? record.studentId}
                        </div>
                        <div className="text-[11px] text-ink-muted">
                          @{record.username ?? 'user'} · {record.id}
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <div className="font-medium text-ink">{record.date}</div>
                        <div className="text-[11px] text-ink-muted">
                          {formatRecitationTime(record)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-ink">{rangeLabel}</span>
                          {rowOverlap.hasOverlap && (
                            <Badge variant="amber">Overlap</Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-ink-muted tabular-nums">
                          p.{record.startPage === record.endPage ? record.startPage : `${record.startPage}–${record.endPage}`}
                          {' · '}Juz{' '}
                          {record.startJuz === record.endJuz ? record.startJuz : `${record.startJuz}–${record.endJuz}`}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-ink tabular-nums">
                        {record.totalAyahs}
                      </td>
                      <td className="py-3 px-4">
                        <FlagBadge flag={record.flag} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Eye className="w-3.5 h-3.5" />}
                          onClick={() => setSelectedRecordId(record.id)}
                        >
                          Manage
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {selectedRecord && user && (
        <RecordDetailModal
          record={selectedRecord}
          auditLogs={getAuditLogsForRecord(selectedRecord.id)}
          overlap={selectedOverlap}
          mode="admin"
          onClose={() => setSelectedRecordId(null)}
          onViewStudentHistory={(studentId) => {
            setHistoryStudentId(studentId);
            setSelectedRecordId(null);
          }}
          onEditRecord={(rec) => {
            setSelectedRecordId(null);
            navigate(`/admin/records/edit?edit=${rec.id}`);
          }}
          onAdminSetFlag={async (flag, reason) => {
            await setRecordFlag({
              recordId: selectedRecord.id,
              flag,
              administratorId: user.id,
              administratorName: user.fullName,
              administratorRole: user.role,
              reason,
            });
          }}
        />
      )}
    </div>
  );
}
