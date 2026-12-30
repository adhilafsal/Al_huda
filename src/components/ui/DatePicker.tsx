import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseIsoDate(raw: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const dt = new Date(year, month, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month || dt.getDate() !== day) return null;
  return dt;
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatReadableDate(iso: string): string {
  const dt = parseIsoDate(iso);
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export interface DatePickerFieldProps {
  id: string;
  name?: string;
  value: string;
  onChangeValue: (isoDate: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  hasError?: boolean;
  className?: string;
}

export function DatePickerField({
  id,
  name,
  value,
  onChangeValue,
  min,
  max,
  disabled = false,
  required = false,
  placeholder = 'Select date',
  hasError = false,
  className = '',
}: DatePickerFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const todayIso = useMemo(() => getTodayIso(), []);

  const [viewYear, setViewYear] = useState<number>(
    () => selectedDate?.getFullYear() ?? new Date().getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState<number>(
    () => selectedDate?.getMonth() ?? new Date().getMonth(),
  );

  // Sync calendar view whenever opened or value changes externally
  useEffect(() => {
    if (open && selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [open, selectedDate]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const cells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const list: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i -= 1) {
      const d = prevMonthDays - i;
      const pm = viewMonth === 0 ? 11 : viewMonth - 1;
      const py = viewMonth === 0 ? viewYear - 1 : viewYear;
      list.push({ iso: toIsoDate(py, pm, d), day: d, inMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      list.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d, inMonth: true });
    }

    const remaining = list.length % 7 === 0 ? 0 : 7 - (list.length % 7);
    const targetLen = list.length + remaining < 42 ? list.length + remaining : 42;
    let nextDay = 1;
    while (list.length < targetLen) {
      const nm = viewMonth === 11 ? 0 : viewMonth + 1;
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
      list.push({ iso: toIsoDate(ny, nm, nextDay), day: nextDay, inMonth: false });
      nextDay += 1;
    }

    return list;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isDisabledDay = (iso: string): boolean => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  const handleSelect = (iso: string) => {
    if (isDisabledDay(iso)) return;
    onChangeValue(iso);
    setOpen(false);
  };

  const displayLabel = formatReadableDate(value);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Hidden input keeps native form submission / required semantics intact */}
      <input type="hidden" name={name} value={value} required={required} />

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={hasError}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          'w-full min-h-[42px] h-10.5 rounded-[10px] border bg-surface px-3.5 text-sm text-left',
          'flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer',
          'focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/14',
          'disabled:bg-surface-inset disabled:text-ink-muted disabled:cursor-not-allowed',
          hasError
            ? 'border-accent-danger focus:border-accent-danger focus:ring-accent-danger/15'
            : open
              ? 'border-primary ring-3 ring-primary/14'
              : 'border-border-strong hover:border-primary/45',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span className={displayLabel ? 'text-ink font-medium tabular-nums' : 'text-ink-muted/80'}>
          {displayLabel || placeholder}
        </span>
        <Calendar className="w-4 h-4 text-ink-muted shrink-0" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className="absolute left-0 z-50 mt-2 w-[288px] max-w-[calc(100vw-2rem)] rounded-[18px] bg-surface border border-border dropdown-shadow p-4 animate-dropdown-enter"
        >
          {/* Calendar Header */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="text-sm font-bold text-ink tracking-[-0.01em]">
              {MONTHS[viewMonth]} {viewYear}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="h-7 flex items-center justify-center text-[11px] font-semibold text-ink-muted uppercase"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const isSelected = value === cell.iso;
              const isToday = todayIso === cell.iso;
              const dayDisabled = isDisabledDay(cell.iso);

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={dayDisabled}
                  onClick={() => handleSelect(cell.iso)}
                  className={[
                    'h-9 w-9 mx-auto rounded-full text-xs tabular-nums flex items-center justify-center transition-all duration-150',
                    dayDisabled
                      ? 'text-ink-muted/35 cursor-not-allowed'
                      : isSelected
                        ? 'bg-primary text-white font-bold shadow-[0_2px_8px_-2px_rgba(14,74,56,0.45)] cursor-pointer'
                        : isToday
                          ? 'bg-gold-soft text-primary font-bold ring-1 ring-gold cursor-pointer hover:bg-primary-soft'
                          : cell.inMonth
                            ? 'text-ink font-medium hover:bg-surface-hover cursor-pointer'
                            : 'text-ink-muted/50 hover:bg-surface-inset cursor-pointer',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-border/70">
            {!required && value ? (
              <button
                type="button"
                onClick={() => {
                  onChangeValue('');
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-xs font-medium text-ink-muted hover:text-accent-danger hover:bg-accent-danger-soft/60 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              disabled={isDisabledDay(todayIso)}
              onClick={() => handleSelect(todayIso)}
              className="px-3 py-1.5 rounded-[8px] text-xs font-semibold text-primary bg-primary-soft hover:bg-[#d6e7df] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
