import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  CheckCircle2,
  LayoutGrid,
  Play,
  Plus,
  Share2,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
 * Mobile-first Student Journey Dashboard aligned to STRICT SEQUENTIAL KHATM tracking.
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
    const shareText = `Huda — Quran Completion Campaign: ${seq.completedKhatms} completed Khatm(s) · Khatm #${seq.currentKhatmNumber} (${seq.currentKhatmPercentage}% complete, at Surah ${seq.nextExpectedSurah}:${seq.nextExpectedAyah}).`;
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      // Clipboard may be unavailable
    }
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 2200);
  };

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* Stacked Editorial Hero (Mobile: crisp light card above rich emerald block; Desktop: side-by-side) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
        {/* Light Primary Hero Card */}
        <div className="lg:col-span-7 rounded-[26px] sm:rounded-[24px] bg-surface border border-border card-shadow p-6 sm:p-8 flex flex-col justify-between min-h-[210px] sm:min-h-[230px]">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-[32px] sm:text-[38px] font-bold tracking-[-0.03em] text-ink leading-[1.08]">
                Your Journey
              </h1>
              <p className="text-[28px] sm:text-[34px] text-primary leading-[1.1] mt-1">
                <span className="font-editorial">{seq.currentKhatmPercentage}% complete</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Share Journey"
              title={copiedNotice ? 'Copied!' : 'Share Journey'}
              className="w-10 h-10 rounded-[13px] bg-surface-inset border border-border/80 flex items-center justify-center text-ink-secondary hover:text-primary hover:border-primary/40 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              {copiedNotice ? (
                <CheckCircle2 className="w-4.5 h-4.5 text-primary" />
              ) : (
                <Share2 className="w-4.5 h-4.5" />
              )}
            </button>
          </div>

          <div className="mt-6 space-y-4">
            <ProgressBar value={seq.currentKhatmPercentage} tone="emerald" size="sm" />
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
              <Button
                variant="primary"
                size="md"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => navigate('/student/log')}
                className="min-h-[44px] rounded-[13px] sm:rounded-[11px]"
              >
                Log Reading
              </Button>
              <Button
                variant="outline"
                size="md"
                leftIcon={<BarChart3 className="w-4 h-4" />}
                onClick={() => navigate('/student/analytics')}
                className="min-h-[44px] rounded-[13px] sm:rounded-[11px]"
              >
                Analytics
              </Button>
            </div>
          </div>
        </div>

        {/* Rich Deep Emerald Action Block */}
        <div className="lg:col-span-5 rounded-[26px] sm:rounded-[24px] bg-primary text-white p-6 sm:p-8 flex flex-col justify-between min-h-[210px] sm:min-h-[230px] relative overflow-hidden primary-shadow">
          {/* Subtle architectural glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/[0.06]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 -bottom-14 w-36 h-36 rounded-full bg-gold/[0.14]"
          />

          <div className="relative z-10 min-w-0">
            <p className="text-[26px] sm:text-[28px] font-bold tracking-[-0.025em] leading-[1.12] text-white">
              {nextSurah ? nextSurah.name : `Surah ${seq.nextExpectedSurah}`}
            </p>
            <p className="text-[24px] sm:text-[26px] leading-[1.12] text-[#f0dfb4] mt-0.5">
              <span className="font-editorial">
                Surah {seq.nextExpectedSurah}, Ayah {seq.nextExpectedAyah}
              </span>
            </p>
            <p className="text-xs font-medium text-white/75 mt-2 tabular-nums">
              Juz {seq.nextExpectedJuz} · Page {seq.nextExpectedPage}
            </p>
          </div>

          <div className="relative z-10 mt-6">
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/student/read-quran?surah=${seq.nextExpectedSurah}&ayah=${seq.nextExpectedAyah}`,
                )
              }
              className="w-full min-h-[48px] px-5 rounded-[14px] bg-white text-primary text-sm font-bold inline-flex items-center justify-center gap-2.5 hover:bg-[#f7f5ef] active:scale-[0.985] transition-all cursor-pointer shadow-[0_4px_16px_-4px_rgba(8,46,34,0.35)]"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>Continue Quran Reading</span>
            </button>
          </div>
        </div>
      </section>

      {/* Symmetrical 2x2 Bento Stats on Mobile, 4-column Row on Desktop */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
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

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
        <Card padding="lg" className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="my-3">
            <ProgressRing
              value={seq.currentKhatmPercentage}
              size={180}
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
                className="group flex items-center gap-3 sm:gap-3.5 rounded-[14px] sm:rounded-[12px] bg-surface-inset border border-border/70 px-3.5 py-3 sm:py-2.5 hover:bg-surface-hover hover:border-border-strong hover:-translate-y-[1px] active:scale-[0.99] transition-all duration-150 cursor-pointer"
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

                <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                  <div className="w-16 sm:w-28">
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
