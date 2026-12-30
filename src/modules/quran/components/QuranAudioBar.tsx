import {
  Check,
  ChevronDown,
  ChevronUp,
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface QuranReciterOption {
  id: string;
  label: string;
  shortLabel: string;
  style: 'Murattal' | 'Mujawwad';
  bitrate: 64 | 128 | 192;
}

export const QURAN_RECITERS: QuranReciterOption[] = [
  {
    id: 'ar.alafasy',
    label: 'Mishary Rashid Alafasy',
    shortLabel: 'Alafasy',
    style: 'Murattal',
    bitrate: 128,
  },
  {
    id: 'ar.husary',
    label: 'Mahmoud Khalil Al-Husary',
    shortLabel: 'Al-Husary',
    style: 'Murattal',
    bitrate: 128,
  },
  {
    id: 'ar.abdurrahmaansudais',
    label: 'Abdur-Rahman Al-Sudais',
    shortLabel: 'Al-Sudais',
    style: 'Murattal',
    bitrate: 192,
  },
  {
    id: 'ar.abdulbasitmurattal',
    label: 'Abdul Basit Abdus Samad',
    shortLabel: 'Abdul Basit',
    style: 'Murattal',
    bitrate: 192,
  },
  {
    id: 'ar.minshawi',
    label: 'Muhammad Siddiq Al-Minshawi',
    shortLabel: 'Al-Minshawi',
    style: 'Murattal',
    bitrate: 128,
  },
  {
    id: 'ar.mahermuaiqly',
    label: 'Maher Al-Muaiqly',
    shortLabel: 'Al-Muaiqly',
    style: 'Murattal',
    bitrate: 128,
  },
  {
    id: 'ar.shaatree',
    label: 'Abu Bakr Al-Shatri',
    shortLabel: 'Al-Shatri',
    style: 'Murattal',
    bitrate: 128,
  },
  {
    id: 'ar.husarymujawwad',
    label: 'Mahmoud Al-Husary (Mujawwad)',
    shortLabel: 'Husary Mujawwad',
    style: 'Mujawwad',
    bitrate: 128,
  },
];

export const RECITER_STORAGE_KEY = 'rqt_v1_quran_reciter';

export function getReciterById(reciterId: string): QuranReciterOption {
  return QURAN_RECITERS.find((r) => r.id === reciterId) ?? QURAN_RECITERS[0];
}

export function getSavedReciterId(): string {
  try {
    const saved = window.localStorage.getItem(RECITER_STORAGE_KEY);
    if (saved && QURAN_RECITERS.some((r) => r.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors (private browsing / restricted storage)
  }
  return QURAN_RECITERS[0].id;
}

export function saveReciterId(reciterId: string): void {
  try {
    window.localStorage.setItem(RECITER_STORAGE_KEY, reciterId);
  } catch {
    // Ignore storage errors
  }
}

export function buildAyahAudioUrl(reciterId: string, globalAyahNumber: number): string {
  const reciter = getReciterById(reciterId);
  return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.id}/${globalAyahNumber}.mp3`;
}

export interface QuranReciterPickerProps {
  reciterId: string;
  onReciterChange: (nextReciterId: string) => void;
  className?: string;
}

export function QuranReciterPicker({
  reciterId,
  onReciterChange,
  className = '',
}: QuranReciterPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const active = getReciterById(reciterId);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Choose Qirath reciter"
        className={[
          'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[10px] border text-xs font-semibold transition-all cursor-pointer shadow-xs',
          open
            ? 'bg-primary text-white border-primary'
            : 'bg-surface border-border-strong text-ink hover:border-[#c69a3b] hover:bg-surface-tinted',
        ].join(' ')}
      >
        <Headphones
          className={`w-3.5 h-3.5 shrink-0 ${open ? 'text-[#e6c97f]' : 'text-[#9e7825]'}`}
        />
        <span className="max-w-[125px] truncate">{active.shortLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180 text-[#e6c97f]' : 'text-ink-muted'}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Qirath reciters"
          className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 z-50 w-64 rounded-[12px] bg-surface border border-border-strong shadow-[0_12px_30px_-8px_rgba(20,24,23,0.18)] p-1.5 max-h-[340px] overflow-y-auto no-scrollbar"
        >
          <div className="px-2.5 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
            Reciter
          </div>
          {QURAN_RECITERS.map((r) => {
            const isSelected = r.id === active.id;
            return (
              <button
                key={r.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onReciterChange(r.id);
                  setOpen(false);
                }}
                className={[
                  'w-full px-2.5 py-2 rounded-[8px] flex items-center justify-between gap-2 text-left text-[13px] transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-primary text-white font-semibold'
                    : 'text-ink font-medium hover:bg-surface-hover',
                ].join(' ')}
              >
                <span className="truncate">{r.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#e6c97f] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface QuranAudioBarProps {
  reciterId: string;
  onReciterChange: (nextReciterId: string) => void;
  currentLabel: string;
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  progressPercent: number;
  autoAdvance: boolean;
  onToggleAutoAdvance: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function QuranAudioBar({
  reciterId,
  onReciterChange,
  currentLabel,
  isPlaying,
  isLoading,
  error,
  progressPercent,
  autoAdvance,
  onToggleAutoAdvance,
  onTogglePlay,
  onPrev,
  onNext,
  onClose,
}: QuranAudioBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = getReciterById(reciterId);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-1.5rem)] max-w-2xl rounded-[18px] bg-[#141817] text-white border border-[#c69a3b]/55 shadow-[0_14px_38px_-10px_rgba(10,12,12,0.58)] print:hidden">
      {/* Slim gold progress line */}
      <div className="h-1 w-full bg-white/10 rounded-t-[17px] overflow-hidden">
        <div
          className="h-full bg-[#c69a3b] transition-[width] duration-150"
          style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%` }}
        />
      </div>

      <div className="px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
        {/* Track Info + Upward Qirath Switcher */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="w-9 h-9 rounded-full bg-[#c69a3b]/20 text-[#e6c97f] flex items-center justify-center shrink-0">
            <Volume2 className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold truncate">{currentLabel}</div>
            {error ? (
              <div className="text-[10.5px] text-[#f29e95] truncate">{error}</div>
            ) : (
              <div ref={menuRef} className="relative inline-block max-w-full">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={menuOpen}
                  aria-label="Switch Qirath reciter"
                  className="inline-flex items-center gap-1 text-[11px] text-[#e6c97f] hover:text-[#f6dfa2] transition-colors cursor-pointer max-w-full"
                >
                  <span className="truncate">{active.label}</span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${menuOpen ? '' : 'rotate-180'}`}
                  />
                </button>

                {menuOpen && (
                  <div
                    role="listbox"
                    aria-label="Switch Qirath reciter"
                    className="absolute bottom-full left-0 mb-3 z-50 w-64 rounded-[12px] bg-[#1a1f1e] border border-white/15 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.6)] p-1.5 max-h-[340px] overflow-y-auto no-scrollbar"
                  >
                    <div className="px-2.5 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-white/45">
                      Reciter
                    </div>
                    {QURAN_RECITERS.map((r) => {
                      const isSelected = r.id === active.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onReciterChange(r.id);
                            setMenuOpen(false);
                          }}
                          className={[
                            'w-full px-2.5 py-2 rounded-[8px] flex items-center justify-between gap-2 text-left text-[13px] transition-colors cursor-pointer',
                            isSelected
                              ? 'bg-[#c69a3b]/20 text-[#f5dd9d] font-semibold'
                              : 'text-white/85 font-medium hover:bg-white/10 hover:text-white',
                          ].join(' ')}
                        >
                          <span className="truncate">{r.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#e6c97f] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous ayah"
            className="w-8 h-8 rounded-full text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
            className="w-10 h-10 rounded-full bg-[#c69a3b] text-[#141817] hover:bg-[#d8ad4d] flex items-center justify-center transition-all cursor-pointer shadow-sm"
          >
            {isLoading ? (
              <span className="w-4 h-4 rounded-full border-2 border-[#141817]/30 border-t-[#141817] animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4.5 h-4.5 fill-current" />
            ) : (
              <Play className="w-4.5 h-4.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next ayah"
            className="w-8 h-8 rounded-full text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleAutoAdvance}
            title={autoAdvance ? 'Auto-play next ayah ON' : 'Auto-play next ayah OFF'}
            className={[
              'hidden sm:inline-flex items-center px-2 h-7 rounded-full text-[10px] font-bold uppercase tracking-wide border transition-colors cursor-pointer ml-1',
              autoAdvance
                ? 'bg-[#c69a3b]/20 border-[#c69a3b]/60 text-[#f1d997]'
                : 'border-white/20 text-white/55 hover:text-white',
            ].join(' ')}
          >
            Auto
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio player"
            className="w-8 h-8 rounded-full text-white/60 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer ml-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
