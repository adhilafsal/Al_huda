import { CheckCircle2, Clock } from 'lucide-react';
import { Badge, Card, CardDescription, CardHeader, CardTitle, ProgressBar } from '../../../components/ui';
import { TOTAL_AYAHS } from '../../quran/constants';
import type { CompletionCycle } from '../types/progress';

export interface CompletionHistoryProps {
  cycles: CompletionCycle[];
  onInspectCycle?: (cycle: CompletionCycle) => void;
}

export function CompletionHistory({ cycles, onInspectCycle }: CompletionHistoryProps) {
  return (
    <Card padding="lg" className="space-y-3.5">
      <CardHeader className="mb-1">
        <div>
          <CardTitle>Completion History</CardTitle>
          <CardDescription>
            Every completed 6,236-ayah cycle is preserved separately from your active cycle
          </CardDescription>
        </div>
      </CardHeader>

      <div className="space-y-2.5">
        {cycles.map((cycle) => {
          const isDone = cycle.status === 'completed';
          return (
            <div
              key={cycle.completionNumber}
              onClick={onInspectCycle ? () => onInspectCycle(cycle) : undefined}
              className={[
                'rounded-[13px] border p-3.5 transition-colors space-y-2',
                isDone
                  ? 'bg-primary-soft/50 border-[#cde3d4]'
                  : 'bg-surface-inset border-border/70',
                onInspectCycle ? 'cursor-pointer hover:border-border-strong' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={[
                      'w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0',
                      isDone ? 'bg-primary text-white' : 'bg-[#d9e7dc] text-primary',
                    ].join(' ')}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </span>
                  <div>
                    <div className="text-xs sm:text-[13px] font-bold text-ink">
                      Quran Completion {cycle.completionNumber}
                    </div>
                    <div className="text-[11px] text-ink-muted tabular-nums">
                      {cycle.totalAyahsCovered.toLocaleString()} / {TOTAL_AYAHS.toLocaleString()}{' '}
                      unique ayahs
                      {cycle.startedDate ? ` · Started ${cycle.startedDate}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={isDone ? 'emerald' : 'sage'}>
                    {isDone ? 'Completed' : `${cycle.percentage}% In Progress`}
                  </Badge>
                </div>
              </div>

              <ProgressBar value={cycle.percentage} tone={isDone ? 'emerald' : 'sage'} size="xs" />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-ink-muted tabular-nums">
                <span>
                  {cycle.sourceRecordIds.length}{' '}
                  {cycle.sourceRecordIds.length === 1 ? 'contributing record' : 'contributing records'}
                </span>
                {isDone && cycle.completedAt && (
                  <span>Completed {new Date(cycle.completedAt).toLocaleDateString()}</span>
                )}
                {!isDone && <span>{cycle.remainingAyahs.toLocaleString()} ayahs remaining</span>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
