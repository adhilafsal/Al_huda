import type { ReactNode } from 'react';
import { ProgressBar } from './ProgressBar';

export type StatTone = 'emerald' | 'sage' | 'gold' | 'blue' | 'amber' | 'violet';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  tone?: StatTone;
  featured?: boolean;
  progress?: number;
  subtitle?: string;
  className?: string;
}

const iconCircleStyles: Record<StatTone, string> = {
  emerald: 'bg-[#e7f3ee] text-[#186045]',
  sage: 'bg-[#eae7df] text-[#141817]',
  gold: 'bg-gold-soft text-[#9a7526]',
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
          'group rounded-[22px] sm:rounded-[18px] bg-surface-tinted border border-[#e3dccb] border-t-2 border-t-gold card-shadow card-shadow-hover p-4 sm:p-4.5',
          'flex flex-col justify-between min-h-[108px]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div
          className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconCircleStyles[tone]}`}
        >
          {icon}
        </div>
        <div className="mt-3 min-w-0">
          <div className="text-[20px] sm:text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink tabular-nums">
            {value}
          </div>
          <div className="text-xs font-medium text-ink-secondary mt-0.5 truncate">{label}</div>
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
        'group rounded-[20px] sm:rounded-[18px] bg-surface border border-border card-shadow card-shadow-hover p-4 sm:p-4.5',
        'flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-3.5 min-h-[108px]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconCircleStyles[tone]}`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[19px] sm:text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink tabular-nums">
          {value}
        </div>
        <div className="text-[11.5px] sm:text-xs font-medium text-ink-muted leading-snug mt-0.5">
          {label}
        </div>
        {subtitle && (
          <div className="text-[10.5px] sm:text-[11px] text-ink-muted/85 mt-0.5 truncate">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
