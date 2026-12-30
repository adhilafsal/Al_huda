import { Award, Calendar, Flame, Plus, Target, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ProgressBar,
} from '../../../components/ui';
import type { BadgeVariant } from '../../../components/ui/Badge';
import {
  DAILY_TARGET_STATUS_LABELS,
  type DailyTargetStatus,
  type StudentDailyTargetSummary,
} from '../utils/dailyTargetEngine';

const STATUS_BADGE_VARIANT: Record<DailyTargetStatus, BadgeVariant> = {
  not_started: 'neutral',
  in_progress: 'amber',
  target_achieved: 'emerald',
  target_exceeded: 'violet',
};

const PROGRESS_TONE: Record<DailyTargetStatus, 'emerald' | 'amber' | 'violet'> = {
  not_started: 'amber',
  in_progress: 'amber',
  target_achieved: 'emerald',
  target_exceeded: 'violet',
};

export interface DailyTargetSectionProps {
  summary: StudentDailyTargetSummary;
}

export function DailyTargetSection({ summary }: DailyTargetSectionProps) {
  const navigate = useNavigate();
  const [showAllHistory, setShowAllHistory] = useState(false);

  const { today } = summary;
  const displayedHistory = showAllHistory ? summary.history : summary.history.slice(0, 7);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[19px] font-bold tracking-[-0.02em] text-ink">
            Today&apos;s Quran Reading
          </h2>
        </div>
        <Badge variant={STATUS_BADGE_VARIANT[today.status]}>
          {DAILY_TARGET_STATUS_LABELS[today.status]}
        </Badge>
      </div>

      <Card padding="lg" variant={today.status === 'target_achieved' || today.status === 'target_exceeded' ? 'tinted' : 'default'} className="space-y-5">
        {/* Core Daily Target Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-[12px] bg-surface-inset border border-border/70 px-3.5 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
              <Target className="w-3.5 h-3.5 text-primary" />
              <span>Target</span>
            </div>
            <div className="text-lg font-bold text-ink mt-1 tabular-nums">
              {summary.dailyTarget} Juz
            </div>
          </div>

          <div className="rounded-[12px] bg-surface-inset border border-border/70 px-3.5 py-3">
            <div className="text-[11px] font-medium text-ink-muted">Progress</div>
            <div className="text-lg font-bold text-primary mt-1 tabular-nums">
              {today.juzReadToday} / {summary.dailyTarget} Juz
            </div>
          </div>

          <div className="rounded-[12px] bg-surface-inset border border-border/70 px-3.5 py-3">
            <div className="text-[11px] font-medium text-ink-muted">Remaining</div>
            <div className="text-lg font-bold text-ink mt-1 tabular-nums">
              {today.remainingJuz} Juz
            </div>
          </div>

          <div className="rounded-[12px] bg-surface-inset border border-border/70 px-3.5 py-3">
            <div className="text-[11px] font-medium text-ink-muted">Today&apos;s Ayahs</div>
            <div className="text-lg font-bold text-ink mt-1 tabular-nums">
              {today.totalAyahsRecited.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Daily Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium tabular-nums">
            <span className="text-ink-secondary">
              {today.status === 'target_exceeded'
                ? `MashaAllah! Exceeded target by ${(today.juzReadToday - summary.dailyTarget).toFixed(2)} Juz`
                : today.status === 'target_achieved'
                  ? 'Daily target achieved!'
                  : `${today.completedJuzs} full Juz completed today`}
            </span>
            <span className="font-bold text-ink">{today.achievementPercent}%</span>
          </div>
          <ProgressBar
            value={today.progressBarPercent}
            tone={PROGRESS_TONE[today.status]}
            size="md"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
            <span>
              {today.firstPosition && today.lastPosition
                ? `Today's range: Surah ${today.firstPosition.surah}:${today.firstPosition.ayah} → ${today.lastPosition.surah}:${today.lastPosition.ayah} (${today.sessionCount} session${today.sessionCount === 1 ? '' : 's'})`
                : 'No recitation submitted yet today.'}
            </span>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => navigate('/student/log')}
            >
              Log Reading
            </Button>
          </div>
        </div>

        {/* Campaign & Cumulative Juz Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border/70">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-ink tabular-nums">
                {summary.totalJuzCompleted}
              </div>
              <div className="text-[10.5px] text-ink-muted truncate">Total Juz Completed</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-accent-blue-soft text-accent-blue flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-ink tabular-nums">
                {summary.currentKhatmCompletedJuzs} / 30
              </div>
              <div className="text-[10.5px] text-ink-muted truncate">
                Khatm #{summary.currentKhatmNumber} Juz
                {summary.currentKhatmPartialJuz
                  ? ` (+${summary.currentKhatmPartialJuz.percentage}%)`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-accent-amber-soft text-[#915626] flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-ink tabular-nums">
                {summary.targetStreakDays} day{summary.targetStreakDays === 1 ? '' : 's'}
              </div>
              <div className="text-[10.5px] text-ink-muted truncate">Target Streak</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-accent-violet-soft text-accent-violet flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-ink tabular-nums">
                {summary.campaignAchievementPercent}%
              </div>
              <div className="text-[10.5px] text-ink-muted truncate">
                Days Hit ({summary.daysTargetAchieved}/{summary.daysWithReading})
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Daily Reading History */}
      <Card padding="lg" className="space-y-3">
        <CardHeader className="mb-0">
          <CardTitle className="text-base">Daily Reading History</CardTitle>
          {summary.history.length > 7 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowAllHistory((prev) => !prev)}
            >
              {showAllHistory ? 'Show Recent 7' : `Show All (${summary.history.length})`}
            </Button>
          )}
        </CardHeader>

        {displayedHistory.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            Your daily reading history will appear here after your first recitation submission.
          </p>
        ) : (
          <>
            {/* Mobile card list (no horizontal table scrolling) */}
            <div className="sm:hidden space-y-2.5">
              {displayedHistory.map((day) => (
                <div
                  key={day.date}
                  className="rounded-[14px] bg-surface-inset border border-border/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink tabular-nums">{day.date}</span>
                    <Badge variant={STATUS_BADGE_VARIANT[day.status]}>
                      {DAILY_TARGET_STATUS_LABELS[day.status]}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span>
                      <span className="font-bold text-primary">{day.juzReadToday}</span>
                      <span className="text-ink-muted"> / {day.dailyTarget} Juz</span>
                    </span>
                    <span className="text-ink-muted">
                      {day.totalAyahsRecited.toLocaleString()} ayahs
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
                    <span>{day.completedJuzs} full Juz completed</span>
                    <span>
                      {day.firstPosition && day.lastPosition
                        ? `${day.firstPosition.surah}:${day.firstPosition.ayah} → ${day.lastPosition.surah}:${day.lastPosition.ayah}`
                        : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Date</th>
                    <th className="py-2 pr-3 font-semibold">Juz Read</th>
                    <th className="py-2 pr-3 font-semibold">Full Juz Completed</th>
                    <th className="py-2 pr-3 font-semibold">Ayahs</th>
                    <th className="py-2 pr-3 font-semibold">Range</th>
                    <th className="py-2 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {displayedHistory.map((day) => (
                    <tr key={day.date}>
                      <td className="py-2.5 pr-3 font-semibold text-ink tabular-nums whitespace-nowrap">
                        {day.date}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-primary">{day.juzReadToday}</span>
                        <span className="text-ink-muted"> / {day.dailyTarget}</span>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{day.completedJuzs}</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        {day.totalAyahsRecited.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 text-ink-muted tabular-nums whitespace-nowrap">
                        {day.firstPosition && day.lastPosition
                          ? `${day.firstPosition.surah}:${day.firstPosition.ayah} → ${day.lastPosition.surah}:${day.lastPosition.ayah}`
                          : '—'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <Badge variant={STATUS_BADGE_VARIANT[day.status]}>
                          {DAILY_TARGET_STATUS_LABELS[day.status]}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </section>
  );
}
