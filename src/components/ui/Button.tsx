import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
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
    'bg-secondary-soft text-primary hover:bg-primary-soft active:bg-[#e1ded6] border border-[#dcd7cb]',
  gold:
    'bg-gold text-[#141817] hover:bg-gold-hover active:bg-[#9c7728] border border-transparent shadow-[0_2px_10px_-2px_rgba(198,154,59,0.48)] font-semibold',
  outline:
    'bg-surface text-ink hover:bg-surface-hover hover:border-[#beb7a8] active:bg-canvas-subtle border border-border-strong shadow-[0_1px_2px_rgba(18,21,20,0.04)]',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink active:bg-canvas-subtle border border-transparent',
  danger:
    'bg-accent-danger-soft text-accent-danger hover:bg-[#f5dbd8] active:bg-[#efcac6] border border-[#ecc9c5]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-[34px] h-8.5 px-3 text-xs font-medium gap-1.5 rounded-[9px]',
  md: 'min-h-[40px] h-10 px-4 text-sm font-medium gap-2 rounded-[10px]',
  lg: 'min-h-[44px] h-11 px-5 text-sm font-semibold gap-2.5 rounded-[12px]',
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
        'inline-flex items-center justify-center whitespace-nowrap cursor-pointer select-none',
        'transition-all duration-150 ease-out active:scale-[0.985]',
        'hover:-translate-y-[0.5px] active:translate-y-0',
        'disabled:opacity-55 disabled:cursor-not-allowed disabled:shadow-none disabled:hover:translate-y-0 disabled:active:scale-100',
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
