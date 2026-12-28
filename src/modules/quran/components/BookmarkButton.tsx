import { Bookmark } from 'lucide-react';

export interface BookmarkButtonProps {
  isBookmarked: boolean;
  onToggle: () => void;
  label?: string;
  nightMode?: boolean;
}

export function BookmarkButton({
  isBookmarked,
  onToggle,
  label = 'Bookmark ayah',
  nightMode = false,
}: BookmarkButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isBookmarked ? `Remove bookmark for ${label}` : `Bookmark ${label}`}
      aria-pressed={isBookmarked}
      title={isBookmarked ? 'Remove bookmark' : 'Bookmark this ayah'}
      className={[
        'inline-flex items-center justify-center w-8 h-8 rounded-[9px] transition-colors cursor-pointer shrink-0',
        isBookmarked
          ? nightMode
            ? 'bg-[#3c3022] text-[#e5a66e] border border-[#5e472d]'
            : 'bg-accent-amber-soft text-accent-amber border border-[#eedbc9]'
          : nightMode
            ? 'text-[#8ea095] hover:bg-[#2a3630] hover:text-[#edf2ee]'
            : 'text-ink-muted hover:bg-surface-hover hover:text-ink',
      ].join(' ')}
    >
      <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
    </button>
  );
}
