import type { HTMLAttributes } from 'react';

export type CardVariant = 'default' | 'tinted' | 'inset';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  interactive?: boolean;
}

const variantClasses: Record<CardVariant, string> = {
  default: 'bg-surface border border-border card-shadow',
  tinted: 'bg-surface-tinted border border-[#cfe0d8] card-shadow',
  inset: 'bg-surface-inset border border-border/80',
};

const paddingClasses: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3.5 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-4.5 sm:p-6',
};

export function Card({
  variant = 'default',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={[
        'rounded-[16px] sm:rounded-[18px]',
        variantClasses[variant],
        paddingClasses[padding],
        interactive ? 'card-shadow-hover cursor-pointer' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 mb-4 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={`text-[15px] font-semibold text-ink tracking-[-0.01em] ${className}`} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={`text-xs text-ink-muted mt-0.5 leading-relaxed ${className}`} {...props}>
      {children}
    </p>
  );
}
