import type { ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'emerald' | 'sage' | 'blue' | 'amber' | 'violet' | 'danger';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-inset text-ink-secondary border border-border',
  emerald: 'bg-primary-soft text-primary border border-[#cde3d4]',
  sage: 'bg-secondary-soft text-[#3b6e52] border border-[#d6e6db]',
  blue: 'bg-accent-blue-soft text-accent-blue border border-[#d3e2ec]',
  amber: 'bg-accent-amber-soft text-[#a66733] border border-[#eedbc9]',
  violet: 'bg-accent-violet-soft text-accent-violet border border-[#dfd8ec]',
  danger: 'bg-accent-danger-soft text-accent-danger border border-[#ecc9c5]',
};

export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 whitespace-nowrap',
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

/**
 * Rounded square surah index pill matching the QuranZen "Recent Progress" list rows.
 */
export function SurahNumberBadge({ number, status, className = '' }: SurahNumberBadgeProps) {
  const style =
    status === 'completed'
      ? 'bg-primary text-white shadow-[0_1px_2px_rgba(62,138,99,0.28)]'
      : status === 'in_progress'
        ? 'bg-[#d9e7dc] text-[#2f6649]'
        : 'bg-[#e6ebe6] text-ink-secondary';

  return (
    <span
      className={[
        'inline-flex items-center justify-center w-8 h-8 rounded-[9px] text-xs font-bold tabular-nums shrink-0',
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
