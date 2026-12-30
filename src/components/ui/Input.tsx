import type { InputHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export function Input({
  label,
  hint,
  error,
  leftIcon,
  rightIcon,
  className = '',
  id,
  required,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-medium text-ink-secondary flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-accent-danger">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="absolute left-3 text-ink-muted pointer-events-none flex items-center">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={[
            'w-full min-h-[42px] h-10.5 rounded-[10px] border bg-surface text-sm text-ink placeholder:text-ink-muted/80',
            'transition-all duration-150',
            'focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/14',
            'disabled:bg-surface-inset disabled:text-ink-muted disabled:cursor-not-allowed',
            error
              ? 'border-accent-danger focus:border-accent-danger focus:ring-accent-danger/15'
              : 'border-border-strong hover:border-primary/45',
            leftIcon ? 'pl-9' : 'pl-3.5',
            rightIcon ? 'pr-9' : 'pr-3.5',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {rightIcon && (
          <span className="absolute right-3 text-ink-muted flex items-center">{rightIcon}</span>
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
