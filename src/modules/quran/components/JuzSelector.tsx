import type { BoundaryMeta, SurahMeta } from '../types';

export interface JuzSelectorProps {
  juzs: BoundaryMeta[];
  surahs: SurahMeta[];
  activeJuzNumber: number;
  onSelect: (juzNumber: number) => void;
}

export function JuzSelector({ juzs, surahs, activeJuzNumber, onSelect }: JuzSelectorProps) {
  const getSurahName = (num: number) => surahs.find((s) => s.number === num)?.name ?? `Surah ${num}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
      {juzs.map((juz) => {
        const isActive = juz.number === activeJuzNumber;
        return (
          <button
            key={juz.number}
            type="button"
            onClick={() => onSelect(juz.number)}
            className={[
              'flex items-center gap-3 rounded-[12px] p-3 text-left transition-colors border cursor-pointer',
              isActive
                ? 'bg-primary-soft border-[#c3dccb]'
                : 'bg-surface border-border/80 hover:bg-surface-hover hover:border-border-strong',
            ].join(' ')}
          >
            <span
              className={[
                'w-9 h-9 rounded-[10px] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums',
                isActive ? 'bg-primary text-white' : 'bg-surface-inset text-ink-secondary',
              ].join(' ')}
            >
              {juz.number}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink">Juz {juz.number}</div>
              <div className="text-[10.5px] text-ink-muted truncate mt-0.5">
                {getSurahName(juz.startSurah)} {juz.startAyah} → {getSurahName(juz.endSurah)}{' '}
                {juz.endAyah}
              </div>
              <div className="text-[10px] text-ink-muted/80 tabular-nums">{juz.ayahCount} ayahs</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
