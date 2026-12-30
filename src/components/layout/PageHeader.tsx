import type { ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, actions, className = '' }: PageHeaderProps) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-5 sm:mb-6 ${className}`}
    >
      <div className="min-w-0">
        <h1 className="text-[26px] sm:text-[28px] font-bold tracking-[-0.025em] text-ink leading-tight">
          {title}
        </h1>
        {subtitle && <p className="text-xs sm:text-sm text-ink-muted mt-1 leading-relaxed">{subtitle}</p>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">{actions}</div>
      )}
    </div>
  );
}
