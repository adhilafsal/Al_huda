import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  isLoading?: boolean;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white hover:bg-primary-hover active:bg-primary-active border border-transparent primary-shadow',
  secondary:
    'bg-secondary-soft text-primary hover:bg-primary-soft active:bg-[#d9eadd] border border-[#dce8e0]',
  outline:
    'bg-surface text-ink hover:bg-surface-hover active:bg-canvas-subtle border border-border-strong shadow-[0_1px_2px_rgba(28,38,32,0.03)]',
  ghost: 'bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink border border-transparent',
  danger:
    'bg-accent-danger-soft text-accent-danger hover:bg-[#f5dbd8] border border-[#ecc9c5]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs font-medium gap-1.5 rounded-[9px]',
  md: 'h-9.5 px-4 text-sm font-medium gap-2 rounded-[10px]',
  lg: 'h-11 px-5 text-sm font-semibold gap-2.5 rounded-[12px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  isLoading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={[
        'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 cursor-pointer',
        'disabled:opacity-55 disabled:cursor-not-allowed disabled:shadow-none',
        variantStyles[variant],
        sizeStyles[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
    </button>
  );
}
