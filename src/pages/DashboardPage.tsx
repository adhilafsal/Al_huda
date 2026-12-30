import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Play,
  Plus,
  Share2,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Button,
  Card,
  CardTitle,
  ProgressBar,
  ProgressRing,
  StatCard,
  SurahNumberBadge,
  Tabs,
} from '../components/ui';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { getSurahByNumber, SURAHS } from '../data/surahs';
import { DailyTargetSection, useDailyTarget, useStudentProgress } from '../modules/progress';

/**
 * Clean 5-card Student Journey Dashboard aligned to STRICT SEQUENTIAL KHATM tracking.
 */
export function DashboardPage() {
  const { bookmarks, isLoading } = useAppData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [copiedNotice, setCopiedNotice] = useState(false);

  const progress = useStudentProgress(user?.id ?? 'student-1');
  const dailyTarget = useDailyTarget(user?.id ?? 'student-1');
  const seq = progress.sequential;

  if (isLoading) {
    return (
      <div className="py-20 text-center text-sm text-ink-muted">Loading your Quran journey…</div>
    );
  }

  const nextSurah = getSurahByNumber(seq.nextExpectedSurah);

  // Derive exact per-Surah progress for the active sequential Khatm
  const recentSurahRows = (() => {
    let remaining = seq.currentKhatmAyahsCompleted;
    const rows = SURAHS.map((surah) => {
      const done = Math.min(surah.ayahCount, Math.max(0, remaining));
      remaining -= done;
      const pct = Math.round((done / surah.ayahCount) * 100);
      const status: 'completed' | 'in_progress' | 'not_started' =
        done === surah.ayahCount ? 'completed' : done > 0 ? 'in_progress' : 'not_started';
      return { surah, done, pct, status };
    });
    const touched = rows.filter((r) => r.done > 0);
    if (touched.length === 0) return rows.slice(0, 5);
    return touched.slice(-5).reverse();
  })();

  const handleShare = async () => {
    const shareText = `Tharteel — Quran Completion Campaign: ${seq.completedKhatms} completed Khatm(s) · Khatm #${seq.currentKhatmNumber} (${seq.currentKhatmPercentage}% complete, at Surah ${seq.nextExpectedSurah}:${seq.nextExpectedAyah}).`;
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      // Clipboard may be unavailable
    }
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 2200);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Your Journey"
        subtitle="Sequential Quran Khatm tracker for Ramadan"
        className="mb-1"
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Share2 className="w-3.5 h-3.5" />}
              onClick={() => void handleShare()}
            >
              {copiedNotice ? 'Copied!' : 'Share Journey'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<BarChart3 className="w-3.5 h-3.5" />}
              onClick={() => navigate('/student/analytics')}
            >
              Analytics
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => navigate('/student/log')}
            >
              Log Reading
            </Button>
          </>
        }
      />

      {/* Exact clean 5-card row (zero truncation!) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <StatCard
          featured
          label="Complete"
          value={`${seq.currentKhatmPercentage}%`}
          tone="sage"
          progress={seq.currentKhatmPercentage}
          icon={<Clock className="w-4.5 h-4.5" />}
          className="col-span-2 sm:col-span-1"
        />
        <StatCard
          label="Khatms"
          value={seq.completedKhatms}
          tone="emerald"
          icon={<Award className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Ayahs Done"
          value={seq.currentKhatmAyahsCompleted.toLocaleString()}
          tone="blue"
          icon={<CheckCircle2 className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Remaining"
          value={seq.currentKhatmAyahsRemaining.toLocaleString()}
          tone="amber"
          icon={<BookOpen className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Current Khatm"
          value={`#${seq.currentKhatmNumber}`}
          tone="violet"
          icon={<Zap className="w-4.5 h-4.5" />}
        />
      </section>

      {/* Continue Quran Reading banner connected to the student's strict sequential cursor */}
      <Card padding="md" className="sm:px-6 sm:py-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/student/read-quran?surah=${seq.nextExpectedSurah}&ayah=${seq.nextExpectedAyah}`,
                )
              }
              aria-label="Continue Quran Reading"
              className="w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center shrink-0 primary-shadow hover:bg-primary-hover transition-colors cursor-pointer"
            >
              <Play className="w-4.5 h-4.5 fill-current ml-0.5" />
            </button>
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-ink truncate">
                Surah {seq.nextExpectedSurah}
                {nextSurah ? ` · ${nextSurah.name}` : ''}, Ayah {seq.nextExpectedAyah}
                <span className="text-xs font-normal text-ink-muted">
                  {' '}
                  · Juz {seq.nextExpectedJuz} · Page {seq.nextExpectedPage}
                </span>
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            onClick={() =>
              navigate(
                `/student/read-quran?surah=${seq.nextExpectedSurah}&ayah=${seq.nextExpectedAyah}`,
              )
            }
            className="sm:shrink-0"
          >
            Continue Quran Reading
          </Button>
        </div>

        <div className="mt-4 pt-3.5 border-t border-border/70 flex flex-col items-center gap-1.5">
          <div className="w-full max-w-[360px]">
            <ProgressBar value={seq.currentKhatmPercentage} tone="emerald" size="xs" />
          </div>
          <p className="text-[11px] font-medium text-ink-muted tabular-nums">
            {seq.currentKhatmPercentage}% of Khatm #{seq.currentKhatmNumber} sequentially complete
          </p>
        </div>
      </Card>

      {/* Pill Tab Bar */}
      <Tabs
        activeId="overview"
        items={[
          { id: 'overview', label: 'Overview', icon: <LayoutGrid className="w-3.5 h-3.5" />, to: '/student' },
          { id: 'surahs', label: 'All Surahs', icon: <BookOpen className="w-3.5 h-3.5" />, to: '/student/surahs' },
          {
            id: 'bookmarks',
            label: 'Bookmarks',
            icon: <Bookmark className="w-3.5 h-3.5" />,
            badge: bookmarks.length,
            to: '/student/bookmarks',
          },
        ]}
      />

      {/* Daily Quran Reading Target (default 3 Juz/day) */}
      <DailyTargetSection summary={dailyTarget} />

      {/* Your Progress section */}
      <div className="flex items-center justify-between pt-2">
        <h2 className="text-[19px] font-bold tracking-[-0.02em] text-ink">Your Progress</h2>
        <Link
          to="/student/read-quran"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover transition-colors"
        >
          <span>Browse Quran</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="my-3">
            <ProgressRing
              value={seq.currentKhatmPercentage}
              size={188}
              strokeWidth={11}
              label={`Khatm #${seq.currentKhatmNumber}`}
            />
          </div>

          <div className="w-full max-w-[260px] grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-border/70 text-center">
            <div>
              <div className="text-[19px] font-bold text-ink tabular-nums leading-tight">
                {seq.currentKhatmAyahsCompleted.toLocaleString()}
              </div>
              <div className="text-[11px] text-ink-muted mt-0.5 tabular-nums">of 6,236 ayahs</div>
            </div>
            <div>
              <div className="text-[19px] font-bold text-ink tabular-nums leading-tight">
                {seq.completedKhatms}
              </div>
              <div className="text-[11px] text-ink-muted mt-0.5">completed Khatms</div>
            </div>
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <CardTitle>Surah Progress</CardTitle>
            <Link
              to="/student/surahs"
              className="text-xs font-medium text-ink-muted hover:text-primary transition-colors"
            >
              All Surahs
            </Link>
          </div>

          <div className="flex flex-col gap-2.5 flex-1">
            {recentSurahRows.map(({ surah, done, pct, status }) => (
              <div
                key={surah.number}
                onClick={() => navigate(`/student/read-quran?surah=${surah.number}`)}
                className="group flex items-center gap-3 sm:gap-3.5 rounded-[12px] bg-surface-inset border border-border/70 px-3 sm:px-3.5 py-2.5 hover:bg-surface-hover hover:border-border-strong hover:-translate-y-[1px] transition-all duration-150 cursor-pointer"
              >
                <SurahNumberBadge number={surah.number} status={status} />

                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-ink truncate">
                    {surah.name}
                  </div>
                  <div className="text-[11px] text-ink-muted tabular-nums">
                    {done}/{surah.ayahCount} ayahs
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-20 sm:w-28">
                    <ProgressBar
                      value={pct}
                      tone={status === 'completed' ? 'emerald' : 'auto'}
                      size="xs"
                    />
                  </div>
                  <span className="text-xs font-semibold text-ink-secondary tabular-nums w-9 text-right">
                    {pct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
