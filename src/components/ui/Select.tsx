import { Check, ChevronDown, Search } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type SelectHTMLAttributes,
} from 'react';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

export function Select({
  label,
  hint,
  error,
  options,
  placeholder,
  className = '',
  id,
  name,
  value,
  defaultValue,
  onChange,
  disabled = false,
  required = false,
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(
    defaultValue !== undefined ? String(defaultValue) : '',
  );
  const currentValue = isControlled ? String(value ?? '') : internalValue;

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const showSearch = options.length > 10;

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === currentValue),
    [options, currentValue],
  );

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, searchQuery]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearchQuery('');
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setSearchQuery('');
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Focus search box or scroll active option into view on open
  useEffect(() => {
    if (!open) return;
    const idx = filteredOptions.findIndex((o) => String(o.value) === currentValue);
    setActiveIndex(idx >= 0 ? idx : 0);
    if (showSearch) {
      window.setTimeout(() => searchRef.current?.focus(), 20);
    }
  }, [open, showSearch]);

  useEffect(() => {
    if (!open || activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.children[activeIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const commitValue = (opt: SelectOption) => {
    if (opt.disabled) return;
    const nextVal = String(opt.value);
    if (!isControlled) {
      setInternalValue(nextVal);
    }
    if (onChange) {
      const synthetic = {
        target: { value: nextVal, name: name ?? '' },
        currentTarget: { value: nextVal, name: name ?? '' },
      } as unknown as ChangeEvent<HTMLSelectElement>;
      onChange(synthetic);
    }
    setOpen(false);
    setSearchQuery('');
  };

  const handleKeyDown = (event: ReactKeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => {
        for (let i = prev + 1; i < filteredOptions.length; i += 1) {
          if (!filteredOptions[i].disabled) return i;
        }
        return prev;
      });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => {
        for (let i = prev - 1; i >= 0; i -= 1) {
          if (!filteredOptions[i].disabled) return i;
        }
        return prev;
      });
    } else if (event.key === 'Enter' && activeIndex >= 0 && filteredOptions[activeIndex]) {
      event.preventDefault();
      commitValue(filteredOptions[activeIndex]);
    }
  };

  return (
    <div ref={containerRef} className="flex flex-col gap-1.5 w-full">
      {label && (
        <label
          htmlFor={selectId}
          className="text-xs font-medium text-ink-secondary flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-accent-danger">*</span>}
        </label>
      )}

      <div className="relative">
        {/* Keeps form name/required semantics */}
        <input type="hidden" name={name} value={currentValue} required={required} />

        <button
          id={selectId}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-invalid={Boolean(error)}
          disabled={disabled}
          onClick={() => {
            if (!disabled) setOpen((prev) => !prev);
          }}
          onKeyDown={handleKeyDown}
          className={[
            'w-full min-h-[42px] h-10.5 rounded-[10px] border bg-surface pl-3.5 pr-9 text-sm text-left',
            'flex items-center transition-all duration-150 cursor-pointer',
            'focus:outline-none focus:border-gold focus:ring-3 focus:ring-gold/18',
            'disabled:bg-surface-inset disabled:text-ink-muted disabled:cursor-not-allowed',
            error
              ? 'border-accent-danger focus:border-accent-danger focus:ring-accent-danger/15'
              : open
                ? 'border-gold ring-3 ring-gold/18'
                : 'border-border-strong hover:border-primary/45',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span
            className={[
              'truncate',
              selectedOption ? 'text-ink font-medium' : 'text-ink-muted/80',
            ].join(' ')}
          >
            {selectedOption?.label ?? placeholder ?? 'Select an option'}
          </span>
        </button>

        <ChevronDown
          className={[
            'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted transition-transform duration-150',
            open ? 'rotate-180 text-primary' : '',
          ].join(' ')}
          aria-hidden="true"
        />

        {open && (
          <div
            role="listbox"
            className="absolute left-0 right-0 z-50 mt-1.5 rounded-[14px] bg-surface border border-border dropdown-shadow overflow-hidden animate-dropdown-enter"
          >
            {showSearch && (
              <div className="p-2 border-b border-border/70 bg-surface-inset/50">
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 pointer-events-none" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setActiveIndex(0);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Search…"
                    className="w-full h-8 rounded-[8px] border border-border bg-surface pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
            )}

            <div ref={listRef} className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-ink-muted">
                  No matching options
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = String(opt.value) === currentValue;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => commitValue(opt)}
                      className={[
                        'w-full min-h-[38px] px-3 py-2 rounded-[9px] text-sm text-left flex items-center justify-between gap-2 transition-colors',
                        opt.disabled
                          ? 'text-ink-muted/45 cursor-not-allowed'
                          : isSelected
                            ? 'bg-gold-soft text-primary font-semibold cursor-pointer'
                            : isActive
                              ? 'bg-surface-hover text-ink cursor-pointer'
                              : 'text-ink-secondary hover:bg-surface-hover hover:text-ink cursor-pointer',
                      ].join(' ')}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {error ? (
        <p className="text-xs text-accent-danger">{error}</p>
      ) : (
        hint && <p className="text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
}
