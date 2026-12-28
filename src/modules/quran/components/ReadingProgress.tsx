import { CheckCircle2, Eye, Layers } from 'lucide-react';
import { Card } from '../../../components/ui';
import type { DashboardStats } from '../../../types';
import type { LastOpenedPosition } from '../types';

export interface ReadingProgressProps {
  stats: DashboardStats | null;
  lastOpened: LastOpenedPosition | null;
  bookmarksCount: number;
}

/**
 * Clearly separates Reader Navigation Position (browsing only)
 * from Recorded Recitation Sessions (automatically counted unique coverage).
 */
export function ReadingProgress({ stats, lastOpened, bookmarksCount }: ReadingProgressProps) {
  return (
    <Card padding="md" className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
      <div className="flex items-start gap-3 rounded-[12px] bg-surface-inset border border-border/60 p-3">
        <span className="w-8 h-8 rounded-full bg-accent-blue-soft text-accent-blue flex items-center justify-center shrink-0">
          <Eye className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-ink-secondary">Reader Position</div>
          <div className="text-xs font-bold text-ink mt-0.5 tabular-nums">
            {lastOpened
              ? `Surah ${lastOpened.surahNumber}:${lastOpened.ayahNumber} · p.${lastOpened.page}`
              : 'Not opened yet'}
          </div>
          <div className="text-[10.5px] text-ink-muted mt-0.5">
            {bookmarksCount} saved bookmarks · browsing only
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-[12px] bg-surface-inset border border-border/60 p-3">
        <span className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-ink-secondary">Recorded Coverage</div>
          <div className="text-xs font-bold text-ink mt-0.5 tabular-nums">
            {stats ? `${stats.ayahsRead.toLocaleString()} unique ayahs (${stats.overallPercent}%)` : '—'}
          </div>
          <div className="text-[10.5px] text-ink-muted mt-0.5">
            Automatically counted on submit
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-[12px] bg-surface-inset border border-border/60 p-3">
        <span className="w-8 h-8 rounded-full bg-secondary-soft text-primary flex items-center justify-center shrink-0">
          <Layers className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-ink-secondary">Duplicate Protection</div>
          <div className="text-xs font-bold text-ink mt-0.5">Unique Ayahs Only</div>
          <div className="text-[10.5px] text-ink-muted mt-0.5">
            Repeated reading saved without double-count
          </div>
        </div>
      </div>
    </Card>
  );
}
