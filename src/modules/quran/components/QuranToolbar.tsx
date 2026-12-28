import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ClipboardPlus,
  List,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, Card, Input } from '../../../components/ui';
import type { NavigationMode } from '../types';

export interface QuranToolbarProps {
  mode: NavigationMode;
  onModeChange: (mode: NavigationMode) => void;
  currentLabel: string;
  pageNumber: number;
  totalPages: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onJumpToPage: (page: number) => void;
  onQuickJump: (query: string) => boolean;
  onToggleIndex: () => void;
  onToggleBookmarks: () => void;
  onTogglePreferences: () => void;
  onRecordRecitation: () => void;
  bookmarksCount: number;
  rangeSelectionLabel?: string;
}

export function QuranToolbar({
  mode,
  onModeChange,
  currentLabel,
  pageNumber,
  totalPages,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onJumpToPage,
  onQuickJump,
  onToggleIndex,
  onToggleBookmarks,
  onTogglePreferences,
  onRecordRecitation,
  bookmarksCount,
  rangeSelectionLabel,
}: QuranToolbarProps) {
  const [jumpQuery, setJumpQuery] = useState('');
  const [jumpError, setJumpError] = useState('');

  const handleJump = (e: FormEvent) => {
    e.preventDefault();
    if (!jumpQuery.trim()) return;
    const ok = onQuickJump(jumpQuery);
    if (!ok) {
      setJumpError('Use Surah # (1–114) or Ayah (e.g. 2:255)');
    } else {
      setJumpError('');
      setJumpQuery('');
    }
  };

  return (
    <Card padding="sm" className="sm:px-4 sm:py-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Mode switcher: Surah / Juz / Page */}
        <div className="inline-flex items-center rounded-[11px] bg-surface-inset p-1 border border-border/80">
          {(['surah', 'juz', 'page'] as NavigationMode[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onModeChange(item)}
              className={[
                'px-3 py-1.5 rounded-[8px] text-xs font-semibold capitalize transition-colors cursor-pointer',
                mode === item
                  ? 'bg-primary text-white shadow-[0_1px_3px_rgba(209,99,55,0.28)]'
                  : 'text-ink-secondary hover:text-ink',
              ].join(' ')}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Utility buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<List className="w-3.5 h-3.5" />}
            onClick={onToggleIndex}
          >
            Index
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Bookmark className="w-3.5 h-3.5" />}
            onClick={onToggleBookmarks}
          >
            Saved ({bookmarksCount})
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
            onClick={onTogglePreferences}
          >
            Display
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<ClipboardPlus className="w-3.5 h-3.5" />}
            onClick={onRecordRecitation}
          >
            {rangeSelectionLabel ? `Record (${rangeSelectionLabel})` : 'Record this recitation'}
          </Button>
        </div>
      </div>

      {/* Navigation controls + quick jump */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2.5 border-t border-border/70">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!canPrev}
            onClick={onPrev}
            aria-label="Previous section"
            leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
          >
            Prev
          </Button>

          <span className="text-xs font-semibold text-ink px-2 text-center min-w-[140px]">
            {currentLabel}
          </span>

          <Button
            variant="outline"
            size="sm"
            disabled={!canNext}
            onClick={onNext}
            aria-label="Next section"
            rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
          >
            Next
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'page' && (
            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageNumber}
                onChange={(e) => {
                  const p = Number(e.target.value);
                  if (p >= 1 && p <= totalPages) onJumpToPage(p);
                }}
                aria-label="Go to Mushaf page number"
                className="w-16 h-8 rounded-[8px] border border-border-strong bg-surface px-2 text-xs text-center text-ink tabular-nums"
              />
              <span>/ {totalPages}</span>
            </div>
          )}

          <form onSubmit={handleJump} className="flex items-center gap-1.5">
            <div className="w-44 sm:w-48">
              <Input
                placeholder="Jump: 2:255 or 36"
                value={jumpQuery}
                onChange={(e) => {
                  setJumpQuery(e.target.value);
                  if (jumpError) setJumpError('');
                }}
                leftIcon={<Search className="w-3.5 h-3.5" />}
                className="h-8 text-xs"
              />
            </div>
            <Button type="submit" variant="outline" size="sm">
              Go
            </Button>
          </form>
        </div>
      </div>

      {jumpError && <p className="text-[11px] text-accent-danger">{jumpError}</p>}
    </Card>
  );
}
