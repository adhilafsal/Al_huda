import type { ReactNode } from 'react';
import { ProgressBar } from './ProgressBar';

export type StatTone = 'emerald' | 'sage' | 'blue' | 'amber' | 'violet';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  tone?: StatTone;
  /** Soft sage-tinted featured card layout (matches the "6% Complete" hero stat card) */
  featured?: boolean;
  /** Optional 0-100 progress bar displayed along the bottom of featured cards */
  progress?: number;
  subtitle?: string;
  className?: string;
}

const iconCircleStyles: Record<StatTone, string> = {
  emerald: 'bg-primary-soft text-primary',
  sage: 'bg-[#dfece3] text-primary',
  blue: 'bg-accent-blue-soft text-accent-blue',
  amber: 'bg-accent-amber-soft text-accent-amber',
  violet: 'bg-accent-violet-soft text-accent-violet',
};

export function StatCard({
  label,
  value,
  icon,
  tone = 'emerald',
  featured = false,
  progress,
  subtitle,
  className = '',
}: StatCardProps) {
  if (featured) {
    return (
      <div
        className={[
          'rounded-[18px] bg-surface-tinted border border-[#dbe7de] card-shadow p-4.5',
          'flex flex-col justify-between min-h-[112px]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div
          className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 ${iconCircleStyles[tone]}`}
        >
          {icon}
        </div>
        <div className="mt-3">
          <div className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink tabular-nums">
            {value}
          </div>
          <div className="text-xs font-medium text-ink-secondary mt-0.5">{label}</div>
          {typeof progress === 'number' && (
            <div className="mt-2.5">
              <ProgressBar value={progress} tone="emerald" size="xs" />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={[
        'rounded-[18px] bg-surface border border-border card-shadow p-4.5',
        'flex items-center gap-3.5 min-h-[112px] card-shadow-hover',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 ${iconCircleStyles[tone]}`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink tabular-nums">
          {value}
        </div>
        <div className="text-xs font-medium text-ink-muted whitespace-nowrap mt-0.5">{label}</div>
        {subtitle && <div className="text-[11px] text-ink-muted/80 mt-0.5">{subtitle}</div>}
      </div>
    </div>
  );
}
