import { Award, Flame, Sparkles, Trophy, X } from 'lucide-react';
import { useEffect, type CSSProperties } from 'react';
import { Button } from '../../../components/ui';
import type { StudentDailyTargetSummary } from '../utils/dailyTargetEngine';

interface ConfettiPiece {
  left: string;
  color: string;
  width: number;
  height: number;
  radius: string;
  delay: string;
  duration: string;
  driftX: string;
  spin: string;
}

const CONFETTI_COLORS = [
  '#c59a3f', // Tharteel gold
  '#f0d28a', // Light gold
  '#0e4a38', // Deep emerald
  '#2d6f5a', // Sage emerald
  '#7fb5a1', // Soft mint
  '#fbf8f2', // Warm ivory
];

const CONFETTI_PIECES: readonly ConfettiPiece[] = Array.from({ length: 44 }, (_, i) => {
  const seed = (i * 37 + 13) % 100;
  const isDot = i % 5 === 0;
  const isRibbon = i % 3 === 0;
  const drift = ((i % 2 === 0 ? 1 : -1) * (18 + (seed % 55))).toFixed(0);
  const spin = ((i % 2 === 0 ? 1 : -1) * (360 + (seed % 360))).toFixed(0);
  return {
    left: `${(i * 2.27 + (seed % 4) * 0.4) % 98}%`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    width: isDot ? 7 : isRibbon ? 6 : 8,
    height: isDot ? 7 : isRibbon ? 15 : 10,
    radius: isDot ? '9999px' : '2px',
    delay: `${((i % 11) * 0.09).toFixed(2)}s`,
    duration: `${(2.2 + (seed % 14) * 0.1).toFixed(2)}s`,
    driftX: `${drift}px`,
    spin: `${spin}deg`,
  };
});

export interface DailyTargetAchievedModalProps {
  open: boolean;
  summary: StudentDailyTargetSummary | null;
  onClose: () => void;
  onViewDashboard: () => void;
}

export function DailyTargetAchievedModal({
  open,
  summary,
  onClose,
  onViewDashboard,
}: DailyTargetAchievedModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || !summary) return null;

  const { today } = summary;
  const isExceeded = today.status === 'target_exceeded';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-target-achieved-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0e2a21]/45 backdrop-blur-[2px] animate-backdrop-enter overflow-hidden"
      onClick={onClose}
    >
      {/* Pure-CSS Tharteel Emerald, Gold & Ivory Confetti Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        {CONFETTI_PIECES.map((piece, idx) => (
          <span
            key={idx}
            className="animate-confetti-piece absolute -top-5 block opacity-0"
            style={
              {
                left: piece.left,
                width: `${piece.width}px`,
                height: `${piece.height}px`,
                borderRadius: piece.radius,
                backgroundColor: piece.color,
                '--delay': piece.delay,
                '--duration': piece.duration,
                '--drift-x': piece.driftX,
                '--spin': piece.spin,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div
        className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[22px] bg-surface border border-border dropdown-shadow animate-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Tharteel emerald & gold celebration strip */}
        <div className="relative bg-[#0e3b2e] px-6 pt-7 pb-6 text-center text-white border-b-2 border-[#c59a3f]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close celebration popup"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <Sparkles className="absolute top-5 left-6 w-4 h-4 text-[#f0d28a] opacity-85" />
          <Sparkles className="absolute bottom-5 right-7 w-4 h-4 text-[#f0d28a] opacity-85" />

          <div className="w-16 h-16 rounded-full bg-[#164b3b] border-2 border-[#c59a3f] flex items-center justify-center mx-auto shadow-lg animate-trophy-pop">
            {isExceeded ? (
              <Trophy className="w-8 h-8 text-[#f0d28a]" />
            ) : (
              <Award className="w-8 h-8 text-[#f0d28a]" />
            )}
          </div>

          <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#f0d28a] mt-3">
            Tharteel Daily Target
          </p>
          <h2
            id="daily-target-achieved-title"
            className="text-xl font-bold tracking-[-0.02em] text-white mt-1"
          >
            {isExceeded ? 'MashaAllah! Target Exceeded!' : 'MashaAllah! Target Achieved!'}
          </h2>
          <p className="text-xs text-white/80 mt-1.5 leading-relaxed">
            {isExceeded
              ? `You read ${today.juzReadToday} Juz against your ${summary.dailyTarget}-Juz goal today. May Allah accept your recitation.`
              : `You completed your daily goal of ${summary.dailyTarget} Juz on ${today.date}. Keep this consistency to finish a full Khatm every ${summary.daysPerKhatm} days!`}
          </p>
        </div>

        {/* Metrics Summary */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-[12px] bg-surface-inset border border-border/70 px-2.5 py-3">
              <div className="text-base font-bold text-primary tabular-nums">
                {today.juzReadToday}/{summary.dailyTarget}
              </div>
              <div className="text-[10.5px] text-ink-muted mt-0.5">Juz Today</div>
            </div>

            <div className="rounded-[12px] bg-surface-inset border border-border/70 px-2.5 py-3">
              <div className="text-base font-bold text-ink tabular-nums">
                {today.achievementPercent}%
              </div>
              <div className="text-[10.5px] text-ink-muted mt-0.5">Achievement</div>
            </div>

            <div className="rounded-[12px] bg-surface-inset border border-border/70 px-2.5 py-3">
              <div className="text-base font-bold text-ink tabular-nums inline-flex items-center justify-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#c59a3f]" />
                <span>{summary.targetStreakDays}</span>
              </div>
              <div className="text-[10.5px] text-ink-muted mt-0.5">
                Day{summary.targetStreakDays === 1 ? '' : 's'} Streak
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Button variant="primary" fullWidth onClick={onClose}>
              Alhamdulillah, Continue
            </Button>
            <Button
              variant="outline"
              fullWidth
              onClick={() => {
                onClose();
                onViewDashboard();
              }}
            >
              View Dashboard
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
