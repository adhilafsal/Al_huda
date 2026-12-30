import type { ReactNode } from 'react';

export type BadgeVariant =
  | 'neutral'
  | 'emerald'
  | 'sage'
  | 'gold'
  | 'blue'
  | 'amber'
  | 'violet'
  | 'danger';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-inset text-ink-secondary border border-border',
  emerald: 'bg-primary-soft text-primary border border-[#c6ded3]',
  sage: 'bg-secondary-soft text-secondary border border-[#cee0d8]',
  gold: 'bg-gold-soft text-[#8a661b] border border-gold-border',
  blue: 'bg-accent-blue-soft text-accent-blue border border-[#cfe0eb]',
  amber: 'bg-accent-amber-soft text-[#966120] border border-[#ebd7b7]',
  violet: 'bg-accent-violet-soft text-accent-violet border border-[#dad3eb]',
  danger: 'bg-accent-danger-soft text-accent-danger border border-[#ecc9c5]',
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 whitespace-nowrap transition-colors duration-150',
        variantClasses[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}

export interface SurahNumberBadgeProps {
  number: number;
  status: 'not_started' | 'in_progress' | 'completed';
  className?: string;
}

export function SurahNumberBadge({ number, status, className = '' }: SurahNumberBadgeProps) {
  const style =
    status === 'completed'
      ? 'bg-primary text-white shadow-[0_1px_3px_rgba(14,74,56,0.3)]'
      : status === 'in_progress'
        ? 'bg-gold-soft text-[#8a661b] border border-gold-border'
        : 'bg-canvas-subtle text-ink-secondary';

  return (
    <span
      className={[
        'inline-flex items-center justify-center w-8 h-8 rounded-[9px] text-xs font-bold tabular-nums shrink-0 transition-transform duration-150',
        style,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {number}
    </span>
  );
}
