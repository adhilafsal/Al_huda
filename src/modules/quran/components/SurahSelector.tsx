import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Input } from '../../../components/ui';
import type { SurahMeta } from '../types';

export interface SurahSelectorProps {
  surahs: SurahMeta[];
  activeSurahNumber: number;
  onSelect: (surahNumber: number) => void;
}

export function SurahSelector({ surahs, activeSurahNumber, onSelect }: SurahSelectorProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.englishTranslation.toLowerCase().includes(q) ||
        s.arabicName.includes(query.trim()) ||
        String(s.number).includes(q),
    );
  }, [surahs, query]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="mb-3">
        <Input
          placeholder="Search surah name or number…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="w-4 h-4" />}
        />
      </div>

      <div className="overflow-y-auto space-y-1.5 pr-1 max-h-[60vh]">
        {filtered.map((surah) => {
          const isActive = surah.number === activeSurahNumber;
          return (
            <button
              key={surah.number}
              type="button"
              onClick={() => onSelect(surah.number)}
              className={[
                'w-full flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors cursor-pointer border',
                isActive
                  ? 'bg-primary-soft border-[#c3dccb]'
                  : 'bg-surface border-border/70 hover:bg-surface-hover hover:border-border-strong',
              ].join(' ')}
            >
              <span
                className={[
                  'w-8 h-8 rounded-[9px] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums',
                  isActive ? 'bg-primary text-white' : 'bg-surface-inset text-ink-secondary',
                ].join(' ')}
              >
                {surah.number}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-[13px] font-semibold text-ink truncate">
                    {surah.name}
                  </span>
                  <span className="font-arabic text-base text-primary shrink-0">
                    {surah.arabicName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] text-ink-muted mt-0.5">
                  <span>{surah.ayahCount} ayahs</span>
                  <span>•</span>
                  <span>p.{surah.pageStart}</span>
                  <span>•</span>
                  <Badge variant={surah.revelationType === 'Meccan' ? 'sage' : 'blue'} className="px-1.5 py-0 text-[9.5px] leading-4">
                    {surah.revelationType}
                  </Badge>
                </div>
              </div>
            </button>
          );
        })}

        {filtered.length === 0 && (
          <p className="text-xs text-ink-muted text-center py-8">No surahs matched “{query}”.</p>
        )}
      </div>
    </div>
  );
}
