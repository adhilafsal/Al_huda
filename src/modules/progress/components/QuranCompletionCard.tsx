import { Award, CheckCircle2 } from 'lucide-react';
import { Badge, Card, ProgressBar, ProgressRing } from '../../../components/ui';
import { TOTAL_AYAHS } from '../../quran/constants';
import type { StudentProgressSnapshot } from '../types/progress';

export interface QuranCompletionCardProps {
  snapshot: StudentProgressSnapshot;
  compact?: boolean;
}

export function QuranCompletionCard({ snapshot, compact = false }: QuranCompletionCardProps) {
  return (
    <Card padding="lg" className="flex flex-col items-center justify-center gap-5">
      <div className="w-full flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">
            Quran Completion #{snapshot.currentCycleNumber}
          </h3>
          <p className="text-xs text-ink-muted">
            {snapshot.completedCyclesCount === 0
              ? 'Your active completion cycle (6,236 verified ayahs)'
              : `${snapshot.completedCyclesCount} complete reading${snapshot.completedCyclesCount === 1 ? '' : 's'} achieved`}
          </p>
        </div>
        <Badge variant={snapshot.completedCyclesCount > 0 ? 'emerald' : 'sage'}>
          {snapshot.completedCyclesCount > 0 ? (
            <>
              <Award className="w-3 h-3" />
              <span>{snapshot.completedCyclesCount} Complete</span>
            </>
          ) : (
            <span>In Progress</span>
          )}
        </Badge>
      </div>

      <ProgressRing
        value={snapshot.activeCyclePercent}
        size={compact ? 168 : 188}
        strokeWidth={11}
        label={`Cycle ${snapshot.currentCycleNumber}`}
        sublabel={`${snapshot.activeCycleUniqueAyahs.toLocaleString()} / ${TOTAL_AYAHS.toLocaleString()}`}
      />

      <div className="w-full space-y-2.5">
        <ProgressBar value={snapshot.activeCyclePercent} tone="emerald" size="xs" />

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70 text-center">
          <div>
            <div className="text-base font-bold text-ink tabular-nums">
              {snapshot.activeCycleUniqueAyahs.toLocaleString()}
            </div>
            <div className="text-[10.5px] text-ink-muted">Covered</div>
          </div>
          <div>
            <div className="text-base font-bold text-primary tabular-nums">
              {snapshot.remainingAyahs.toLocaleString()}
            </div>
            <div className="text-[10.5px] text-ink-muted">Remaining</div>
          </div>
          <div>
            <div className="text-base font-bold text-ink tabular-nums">
              {snapshot.completedCyclesCount}
            </div>
            <div className="text-[10.5px] text-ink-muted">Completed</div>
          </div>
        </div>

        {snapshot.repeatedAyahsInActiveCycle > 0 && (
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-ink-muted pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
            <span>
              {snapshot.repeatedAyahsInActiveCycle.toLocaleString()} repeated ayahs retained in
              session history without inflating cycle coverage
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}
