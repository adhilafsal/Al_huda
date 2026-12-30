import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, Button } from '../../../components/ui';
import { READING_THEMES, READING_WIDTH_CLASSES } from '../constants';
import type {
  AyahMeta,
  QuranEditionDataset,
  ReaderPreferences,
  SurahMeta,
} from '../types';
import {
  DISPLAY_BISMILLAH,
  shouldShowSurahBismillahHeader,
  splitAyahBismillah,
} from '../utils';
import { AyahDisplay } from './AyahDisplay';

export interface QuranReaderProps {
  ayahs: AyahMeta[];
  uthmani: QuranEditionDataset;
  translation: QuranEditionDataset | null;
  surahMap: Map<number, SurahMeta>;
  preferences: ReaderPreferences;
  bookmarkedKeys: Set<string>;
  highlightedKey: string | null;
  selectedRangeGlobalStart: number | null;
  selectedRangeGlobalEnd: number | null;
  audioActiveGlobal?: number | null;
  isAudioPlaying?: boolean;
  canPrev: boolean;
  canNext: boolean;
  prevLabel: string;
  nextLabel: string;
  onPrev: () => void;
  onNext: () => void;
  onToggleBookmark: (surahNumber: number, ayahNumber: number, surahName: string) => void;
  onSelectAyahForRange: (globalAyah: number) => void;
  onToggleAudio?: (meta: AyahMeta) => void;
}

export function QuranReader({
  ayahs,
  uthmani,
  translation,
  surahMap,
  preferences,
  bookmarkedKeys,
  highlightedKey,
  selectedRangeGlobalStart,
  selectedRangeGlobalEnd,
  audioActiveGlobal = null,
  isAudioPlaying = false,
  canPrev,
  canNext,
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
  onToggleBookmark,
  onSelectAyahForRange,
  onToggleAudio,
}: QuranReaderProps) {
  const theme = READING_THEMES[preferences.theme];
  const isNight = preferences.theme === 'night';
  const widthClass = READING_WIDTH_CLASSES[preferences.width];

  const getArabicAyahText = (surahNum: number, ayahNum: number): string => {
    const surah = uthmani.surahs[surahNum - 1];
    return surah?.ayahs[ayahNum - 1]?.t ?? '';
  };

  const getTranslationAyahText = (surahNum: number, ayahNum: number): string | undefined => {
    if (!translation) return undefined;
    const surah = translation.surahs[surahNum - 1];
    return surah?.ayahs[ayahNum - 1]?.t;
  };

  return (
    <div className={`mx-auto w-full ${widthClass} space-y-5`}>
      <section
        className={`rounded-[20px] border card-shadow overflow-hidden transition-colors duration-200 ${theme.containerClass}`}
      >
        {ayahs.map((meta, idx) => {
          const surah = surahMap.get(meta.surahNumber);
          const isFirstAyahOfSurah = meta.ayahNumber === 1;
          const prevMeta = idx > 0 ? ayahs[idx - 1] : null;
          const showSurahHeader =
            isFirstAyahOfSurah || !prevMeta || prevMeta.surahNumber !== meta.surahNumber;

          const rawArabic = getArabicAyahText(meta.surahNumber, meta.ayahNumber);
          const { bismillah, text: cleanArabic } = splitAyahBismillah(
            meta.surahNumber,
            meta.ayahNumber,
            rawArabic,
          );
          const translationText = getTranslationAyahText(meta.surahNumber, meta.ayahNumber);

          const key = `${meta.surahNumber}:${meta.ayahNumber}`;
          const inRange =
            selectedRangeGlobalStart !== null &&
            selectedRangeGlobalEnd !== null &&
            meta.globalNumber >= selectedRangeGlobalStart &&
            meta.globalNumber <= selectedRangeGlobalEnd;

          return (
            <div key={meta.globalNumber}>
              {showSurahHeader && surah && (
                <div
                  className={[
                    'px-6 py-6 text-center border-b',
                    theme.borderClass,
                    isNight ? 'bg-[#202b25]' : 'bg-surface-tinted/75',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Badge variant={isNight ? 'neutral' : 'sage'}>Surah {surah.number}</Badge>
                    <Badge variant={surah.revelationType === 'Meccan' ? 'emerald' : 'blue'}>
                      {surah.revelationType}
                    </Badge>
                    <Badge variant="neutral">{surah.ayahCount} Ayahs</Badge>
                  </div>

                  <h2
                    dir="rtl"
                    lang="ar"
                    className={`font-arabic text-3xl sm:text-4xl font-bold leading-relaxed ${
                      isNight ? 'text-[#a6d5b8]' : 'text-primary'
                    }`}
                  >
                    {surah.arabicName}
                  </h2>
                  <p
                    className={`text-sm font-semibold mt-0.5 ${
                      isNight ? 'text-[#edf2ee]' : 'text-ink'
                    }`}
                  >
                    {surah.name}{' '}
                    <span className={`font-normal ${theme.mutedClass}`}>
                      — {surah.englishTranslation}
                    </span>
                  </p>

                  {isFirstAyahOfSurah && shouldShowSurahBismillahHeader(surah.number) && (
                    <p
                      dir="rtl"
                      lang="ar"
                      className={`font-quran text-2xl sm:text-[28px] mt-4 leading-loose ${theme.arabicTextClass}`}
                    >
                      {bismillah ?? DISPLAY_BISMILLAH}
                    </p>
                  )}
                </div>
              )}

              <AyahDisplay
                surahNumber={meta.surahNumber}
                surahName={surah?.name ?? `Surah ${meta.surahNumber}`}
                ayahNumber={meta.ayahNumber}
                globalNumber={meta.globalNumber}
                arabicText={cleanArabic}
                translationText={translationText}
                showTranslation={preferences.showTranslation}
                translationEdition={preferences.translationEdition}
                arabicFontSize={preferences.arabicFontSize}
                translationFontSize={preferences.translationFontSize}
                juz={meta.juz}
                page={meta.page}
                hizb={meta.hizb}
                rubElHizb={meta.rubElHizb}
                sajda={meta.sajda}
                isBookmarked={bookmarkedKeys.has(key)}
                isHighlighted={highlightedKey === key}
                isRangeSelected={inRange}
                isAudioActive={audioActiveGlobal === meta.globalNumber}
                isAudioPlaying={audioActiveGlobal === meta.globalNumber && isAudioPlaying}
                isNight={isNight}
                borderClassName={theme.ayahBgClass}
                arabicTextClass={theme.arabicTextClass}
                translationTextClass={theme.translationTextClass}
                mutedClass={theme.mutedClass}
                onToggleBookmark={() =>
                  onToggleBookmark(
                    meta.surahNumber,
                    meta.ayahNumber,
                    surah?.name ?? `Surah ${meta.surahNumber}`,
                  )
                }
                onSelectForRange={() => onSelectAyahForRange(meta.globalNumber)}
                onToggleAudio={onToggleAudio ? () => onToggleAudio(meta) : undefined}
              />
            </div>
          );
        })}
      </section>

      {/* Bottom Prev / Next Pagination */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <Button
          variant="outline"
          disabled={!canPrev}
          onClick={onPrev}
          leftIcon={<ChevronLeft className="w-4 h-4" />}
        >
          {prevLabel}
        </Button>
        <Button
          variant="primary"
          disabled={!canNext}
          onClick={onNext}
          rightIcon={<ChevronRight className="w-4 h-4" />}
        >
          {nextLabel}
        </Button>
      </div>
    </div>
  );
}
