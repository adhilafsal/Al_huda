import { ArrowLeft, Award, BookOpen, Calendar, Flame, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../../components/layout';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  ProgressBar,
  StatCard,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { CompletionHistory } from '../components/CompletionHistory';
import { CumulativeProgressChart, RecitationBarChart } from '../components/ProgressChart';
import { QuranCompletionCard } from '../components/QuranCompletionCard';
import { useStudentProgress } from '../hooks';

type Granularity = 'daily' | 'weekly' | 'monthly';

export function StudentAnalyticsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [granularity, setGranularity] = useState<Granularity>('daily');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Strictly scoped to the authenticated student's private records
  const snapshot = useStudentProgress(user?.id ?? 'student-1', {
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const periodData =
    granularity === 'daily'
      ? snapshot.dailySeries
      : granularity === 'weekly'
        ? snapshot.weeklySeries
        : snapshot.monthlySeries;

  const maxSurahAyahs = Math.max(1, ...snapshot.topSurahs.map((s) => s.ayahsRecited));

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Recitation Analytics"
        subtitle="Personal completion cycles, daily consistency, and most-read surahs"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/student')}
          >
            Back to Journey
          </Button>
        }
      />

      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          featured
          label="Quran Completions"
          value={snapshot.completedCyclesCount}
          tone="sage"
          progress={snapshot.activeCyclePercent}
          subtitle={`${snapshot.activeCyclePercent}% of Cycle #${snapshot.currentCycleNumber}`}
          icon={<Award className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Total Ayahs Recited"
          value={snapshot.totalAyahsRecited.toLocaleString()}
          tone="emerald"
          subtitle={`${snapshot.activeCycleUniqueAyahs.toLocaleString()} unique in cycle`}
          icon={<BookOpen className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Reading Sessions"
          value={snapshot.totalSessions}
          tone="blue"
          subtitle={`${snapshot.todaySessions} today`}
          icon={<Calendar className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Consistency Streak"
          value={`${snapshot.consistencyStreakDays}d`}
          tone="amber"
          icon={<Flame className="w-4.5 h-4.5" />}
        />
      </section>

      {/* Date Filter Bar */}
      <Card padding="md">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-md">
            <Input
              label="From Date"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <Input
              label="To Date"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            {(dateFrom || dateTo) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
              >
                Clear Dates
              </Button>
            )}
            <div className="inline-flex rounded-[10px] bg-surface-inset p-1 border border-border">
              {(['daily', 'weekly', 'monthly'] as Granularity[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={[
                    'px-3 py-1 rounded-[7px] text-xs font-semibold capitalize transition-colors cursor-pointer',
                    granularity === g ? 'bg-primary text-white' : 'text-ink-secondary hover:text-ink',
                  ].join(' ')}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle className="capitalize">{granularity} Ayahs Recited</CardTitle>
              <CardDescription>Total ayahs recorded per {granularity === 'daily' ? 'day' : granularity === 'weekly' ? 'week' : 'month'}</CardDescription>
            </div>
          </CardHeader>
          <RecitationBarChart data={periodData} />
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <span>Quran Progress Over Time</span>
              </CardTitle>
              <CardDescription>Cumulative unique ayahs covered in your active timeline</CardDescription>
            </div>
          </CardHeader>
          <CumulativeProgressChart data={snapshot.dailySeries} />
        </Card>
      </div>

      {/* Active Cycle + Completion History + Most Read Surahs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5">
          <QuranCompletionCard snapshot={snapshot} />
        </div>
        <div className="lg:col-span-7 space-y-4">
          <CompletionHistory cycles={snapshot.allCycles} />

          <Card padding="lg" className="space-y-3">
            <CardHeader className="mb-1">
              <div>
                <CardTitle>Most Frequently Read Surahs</CardTitle>
                <CardDescription>Based on your recorded sessions</CardDescription>
              </div>
            </CardHeader>
            {snapshot.topSurahs.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center">
                No surahs recorded in this date range yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {snapshot.topSurahs.map((s) => (
                  <div key={s.surahNumber} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">
                        {s.surahNumber}. {s.surahName}
                      </span>
                      <span className="text-ink-muted tabular-nums">
                        {s.ayahsRecited} ayahs · {s.sessions} {s.sessions === 1 ? 'session' : 'sessions'}
                      </span>
                    </div>
                    <ProgressBar
                      value={Math.round((s.ayahsRecited / maxSurahAyahs) * 100)}
                      tone="sage"
                      size="xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
