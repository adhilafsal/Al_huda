import { BookOpen, Calendar, CheckCircle2, Eye, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  StatCard,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRecitation } from '../context/RecitationContext';
import { getSurahByNumber } from '../data/surahs';
import {
  analyzeRangeOverlap,
  computeOfficialCoverage,
  FlagBadge,
  formatRecitationTime,
  RecordDetailModal,
  type RecitationRecord,
} from '../modules/recitation';

type DatePreset = 'all' | 'today' | 'week' | 'month' | 'custom';

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function StudentRecordsPage() {
  const { user } = useAuth();
  const { records, getAuditLogsForRecord, deleteRecord } = useRecitation();
  const navigate = useNavigate();

  const [flagFilter, setFlagFilter] = useState('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const myRecords = useMemo(
    () => records.filter((r) => r.studentId === (user?.id ?? 'student-1')),
    [records, user?.id],
  );

  const coverage = useMemo(() => computeOfficialCoverage(myRecords), [myRecords]);

  const filtered = useMemo(() => {
    const today = toIsoDate(new Date());
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const monthAgo = new Date();
    monthAgo.setDate(monthAgo.getDate() - 30);

    return myRecords.filter((r) => {
      if (flagFilter !== 'all' && r.flag !== flagFilter) return false;
      if (datePreset === 'today' && r.date !== today) return false;
      if (datePreset === 'week' && r.date < toIsoDate(weekAgo)) return false;
      if (datePreset === 'month' && r.date < toIsoDate(monthAgo)) return false;
      if (datePreset === 'custom') {
        if (customFrom && r.date < customFrom) return false;
        if (customTo && r.date > customTo) return false;
      }
      return true;
    });
  }, [myRecords, flagFilter, datePreset, customFrom, customTo]);

  const selectedRecord = useMemo<RecitationRecord | null>(
    () => myRecords.find((r) => r.id === selectedRecordId) ?? null,
    [myRecords, selectedRecordId],
  );

  const selectedOverlap = useMemo(() => {
    if (!selectedRecord) return undefined;
    return analyzeRangeOverlap(
      selectedRecord.startPosition,
      selectedRecord.endPosition,
      myRecords,
      selectedRecord.id,
    );
  }, [selectedRecord, myRecords]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Recitation Records"
        subtitle="Your complete recitation history — automatically recorded and deduplicated"
        actions={
          <Link to="/student/log">
            <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
              Log Recitation
            </Button>
          </Link>
        }
      />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          featured
          label="Unique Completion"
          value={`${coverage.completionPercent}%`}
          tone="sage"
          progress={coverage.completionPercent}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Unique Ayahs"
          value={coverage.uniqueAyahsCovered.toLocaleString()}
          tone="emerald"
          subtitle={`${coverage.repeatedAyahs} repeated`}
          icon={<BookOpen className="w-4 h-4" />}
        />
        <StatCard
          label="Today's Sessions"
          value={coverage.todaySessions}
          tone="blue"
          subtitle={`${coverage.todayAyahs} ayahs today`}
          icon={<Calendar className="w-4 h-4" />}
        />
        <StatCard
          label="Total Sessions"
          value={coverage.countedSessions}
          tone="violet"
          subtitle={coverage.excludedSessions ? `${coverage.excludedSessions} excluded` : 'All counted'}
          icon={<Calendar className="w-4 h-4" />}
        />
      </section>

      <Card padding="md" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            label="Date Range"
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
            options={[
              { value: 'all', label: 'All Dates' },
              { value: 'today', label: 'Today' },
              { value: 'week', label: 'This Week' },
              { value: 'month', label: 'This Month' },
              { value: 'custom', label: 'Custom Range' },
            ]}
          />

          <Select
            label="Record State"
            value={flagFilter}
            onChange={(e) => setFlagFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Records' },
              { value: 'normal', label: 'Recorded (Normal)' },
              { value: 'flagged', label: 'Flagged (Counted)' },
              { value: 'excluded', label: 'Excluded' },
            ]}
          />

          {datePreset === 'custom' && (
            <>
              <Input
                label="From Date"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
              <Input
                label="To Date"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </>
          )}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title="No matching records"
          description="Try clearing your filters or record a new recitation session."
          action={
            <Button size="sm" onClick={() => navigate('/student/log')}>
              Log Recitation
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((record) => {
            const startName = getSurahByNumber(record.startSurah)?.name ?? `Surah ${record.startSurah}`;
            const endName = getSurahByNumber(record.endSurah)?.name ?? `Surah ${record.endSurah}`;
            const rangeText =
              record.startSurah === record.endSurah
                ? `${startName} ${record.startAyah}–${record.endAyah}`
                : `${startName} ${record.startAyah} → ${endName} ${record.endAyah}`;

            return (
              <Card key={record.id} padding="md" className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-ink-muted">
                        {record.id}
                      </span>
                      <FlagBadge flag={record.flag} />
                      <span className="text-xs text-ink-muted tabular-nums">
                        {record.date} · {formatRecitationTime(record)}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-ink">{rangeText}</div>
                    <div className="text-xs text-ink-muted tabular-nums">
                      Page{' '}
                      {record.startPage === record.endPage
                        ? record.startPage
                        : `${record.startPage}–${record.endPage}`}
                      {' · '}Juz{' '}
                      {record.startJuz === record.endJuz
                        ? record.startJuz
                        : `${record.startJuz}–${record.endJuz}`}
                      {' · '}
                      <strong className="text-ink-secondary">{record.totalAyahs} ayahs</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                      onClick={() => setSelectedRecordId(record.id)}
                    >
                      Details
                    </Button>
                    {record.flag !== 'excluded' && user && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${record.id}`}
                        onClick={() =>
                          void deleteRecord({
                            recordId: record.id,
                            actorId: user.id,
                            actorName: user.fullName,
                            actorRole: user.role,
                          })
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5 text-accent-danger" />
                      </Button>
                    )}
                  </div>
                </div>

                {record.flagReason && (
                  <div className="rounded-[10px] bg-surface-inset border border-border/70 px-3 py-2 text-xs text-ink-secondary">
                    <strong className="text-ink">Admin note:</strong> {record.flagReason}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {selectedRecord && user && (
        <RecordDetailModal
          record={selectedRecord}
          auditLogs={getAuditLogsForRecord(selectedRecord.id)}
          overlap={selectedOverlap}
          mode="student"
          onClose={() => setSelectedRecordId(null)}
          onEditRecord={(rec) => {
            setSelectedRecordId(null);
            navigate(`/student/log?edit=${rec.id}`);
          }}
          onDeleteRecord={async (rec, reason) => {
            await deleteRecord({
              recordId: rec.id,
              actorId: user.id,
              actorName: user.fullName,
              actorRole: user.role,
              reason,
            });
          }}
        />
      )}
    </div>
  );
}
