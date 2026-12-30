import type { SelectHTMLAttributes } from 'react';
import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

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
  required,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5 w-full">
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
        <select
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          className={[
            'w-full min-h-[42px] h-10.5 appearance-none rounded-[10px] border bg-surface pl-3.5 pr-9 text-sm text-ink',
            'transition-all duration-150 cursor-pointer',
            'focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/14',
            'disabled:bg-surface-inset disabled:text-ink-muted disabled:cursor-not-allowed',
            error
              ? 'border-accent-danger focus:border-accent-danger focus:ring-accent-danger/15'
              : 'border-border-strong hover:border-primary/45',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
          aria-hidden="true"
        />
      </div>
      {error ? (
        <p className="text-xs text-accent-danger">{error}</p>
      ) : (
        hint && <p className="text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
}
