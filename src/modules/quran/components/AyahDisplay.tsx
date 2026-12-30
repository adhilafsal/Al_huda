import { Check, Pause, Play } from 'lucide-react';
import { BookmarkButton } from './BookmarkButton';
import { TranslationDisplay } from './TranslationDisplay';

export interface AyahDisplayProps {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  globalNumber: number;
  arabicText: string;
  translationText?: string;
  showTranslation: boolean;
  translationEdition: string;
  arabicFontSize: number;
  translationFontSize: number;
  juz: number;
  page: number;
  hizb: number;
  rubElHizb: number;
  sajda?: boolean;
  isBookmarked: boolean;
  isHighlighted?: boolean;
  isRangeSelected?: boolean;
  isAudioActive?: boolean;
  isAudioPlaying?: boolean;
  isNight?: boolean;
  borderClassName?: string;
  arabicTextClass?: string;
  translationTextClass?: string;
  mutedClass?: string;
  onToggleBookmark: () => void;
  onSelectForRange?: () => void;
  onToggleAudio?: () => void;
}

function toArabicIndicDigits(num: number): string {
  return String(num).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

export function AyahDisplay({
  surahNumber,
  surahName,
  ayahNumber,
  arabicText,
  translationText,
  showTranslation,
  translationEdition,
  arabicFontSize,
  translationFontSize,
  juz,
  page,
  hizb,
  rubElHizb,
  sajda,
  isBookmarked,
  isHighlighted = false,
  isRangeSelected = false,
  isAudioActive = false,
  isAudioPlaying = false,
  isNight = false,
  borderClassName = 'border-border/70',
  arabicTextClass = 'text-[#16201a]',
  translationTextClass = 'text-ink-secondary',
  mutedClass = 'text-ink-muted',
  onToggleBookmark,
  onSelectForRange,
  onToggleAudio,
}: AyahDisplayProps) {
  return (
    <article
      id={`ayah-${surahNumber}-${ayahNumber}`}
      className={[
        'py-6 px-4 sm:px-6 border-b last:border-b-0 transition-colors duration-200',
        borderClassName,
        isAudioActive
          ? isNight
            ? 'bg-[#2a2617]'
            : 'bg-gold-soft/45'
          : isHighlighted
            ? isNight
              ? 'bg-[#23332b]'
              : 'bg-primary-soft/55'
            : isRangeSelected
              ? isNight
                ? 'bg-[#1f2e27]'
                : 'bg-secondary-soft/65'
              : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Subtle Ayah Metadata + Action Controls */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={[
              'inline-flex items-center justify-center h-6.5 px-2.5 rounded-full text-[11px] font-semibold tabular-nums',
              isNight
                ? 'bg-[#25332c] text-[#95c9ab] border border-[#32463c]'
                : 'bg-primary-soft text-primary border border-[#ded8ca]',
            ].join(' ')}
          >
            {surahNumber}:{ayahNumber}
          </span>
          <span className={`text-[11px] tabular-nums ${mutedClass}`}>
            Juz {juz} · Page {page} · Hizb {hizb} (Q{rubElHizb})
          </span>
          {sajda && (
            <span
              className={[
                'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold',
                isNight
                  ? 'bg-[#3c3022] text-[#e5a66e]'
                  : 'bg-accent-amber-soft text-[#a66733]',
              ].join(' ')}
            >
              Sajda
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 print:hidden">
          {onToggleAudio && (
            <button
              type="button"
              onClick={onToggleAudio}
              title={isAudioPlaying ? 'Pause recitation' : `Listen to ${surahName} ${ayahNumber}`}
              aria-label={isAudioPlaying ? 'Pause ayah audio' : `Play ${surahName} ayah ${ayahNumber}`}
              className={[
                'inline-flex items-center justify-center w-8 h-8 rounded-[9px] transition-colors cursor-pointer',
                isAudioActive
                  ? 'bg-primary text-gold'
                  : isNight
                    ? 'text-[#c9b37d] hover:bg-[#2a3630] hover:text-[#f2dca2]'
                    : 'text-ink-muted hover:bg-gold-soft hover:text-primary',
              ].join(' ')}
            >
              {isAudioPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </button>
          )}
          {onSelectForRange && (
            <button
              type="button"
              onClick={onSelectForRange}
              title={isRangeSelected ? 'Selected in recitation range' : 'Mark in recitation range'}
              aria-label={`Select ${surahName} ayah ${ayahNumber} for recitation range`}
              className={[
                'inline-flex items-center gap-1 h-8 px-2.5 rounded-[9px] text-[11px] font-medium transition-colors cursor-pointer',
                isRangeSelected
                  ? 'bg-primary text-white'
                  : isNight
                    ? 'text-[#8ea095] hover:bg-[#2a3630] hover:text-[#edf2ee]'
                    : 'text-ink-muted hover:bg-surface-hover hover:text-ink',
              ].join(' ')}
            >
              {isRangeSelected && <Check className="w-3 h-3" />}
              <span className="hidden sm:inline">{isRangeSelected ? 'Selected' : 'Range'}</span>
            </button>
          )}
          <BookmarkButton
            isBookmarked={isBookmarked}
            onToggle={onToggleBookmark}
            label={`${surahName} ${ayahNumber}`}
            nightMode={isNight}
          />
        </div>
      </div>

      {/* Verbatim Arabic Uthmani Text — RTL */}
      <p
        dir="rtl"
        lang="ar"
        className={`font-quran text-right leading-[2.35] tracking-normal select-text ${arabicTextClass}`}
        style={{ fontSize: `${arabicFontSize}px` }}
      >
        <span>{arabicText}</span>
        <span
          aria-hidden="true"
          className={[
            'inline-flex items-center justify-center mr-2.5 align-middle font-arabic text-[0.68em] w-[1.85em] h-[1.85em] rounded-full border',
            isNight
              ? 'border-[#4a6b59] text-[#9ed2b4] bg-[#213028]'
              : 'border-[#c4d8cb] text-primary bg-primary-soft/60',
          ].join(' ')}
        >
          {toArabicIndicDigits(ayahNumber)}
        </span>
      </p>

      {/* Licensed English Translation */}
      {showTranslation && translationText && (
        <TranslationDisplay
          text={translationText}
          editionIdentifier={translationEdition}
          fontSize={translationFontSize}
          textClassName={translationTextClass}
          mutedClassName={mutedClass}
        />
      )}
    </article>
  );
}
