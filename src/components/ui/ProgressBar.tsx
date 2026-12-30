export type ProgressTone = 'auto' | 'emerald' | 'sage' | 'gold' | 'blue' | 'amber' | 'violet';

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  label?: string;
  className?: string;
}

const sizeClasses = {
  xs: 'h-1.5',
  sm: 'h-2',
  md: 'h-2.5',
};

function resolveBarColor(tone: ProgressTone, pct: number): string {
  if (tone === 'auto') {
    if (pct >= 40) return 'bg-primary';
    if (pct >= 20) return 'bg-secondary';
    return 'bg-gold';
  }
  const map: Record<Exclude<ProgressTone, 'auto'>, string> = {
    emerald: 'bg-primary',
    sage: 'bg-secondary',
    gold: 'bg-gold',
    blue: 'bg-accent-blue',
    amber: 'bg-accent-amber',
    violet: 'bg-accent-violet',
  };
  return map[tone];
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'emerald',
  size = 'sm',
  showLabel = false,
  label,
  className = '',
}: ProgressBarProps) {
  const safeMax = max <= 0 ? 100 : max;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  return (
    <div className={`w-full ${className}`}>
      {(showLabel || label) && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-ink-secondary font-medium">{label}</span>
          {showLabel && <span className="text-ink-muted tabular-nums font-medium">{pct}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className={`w-full rounded-full bg-[#e6e0d4] overflow-hidden ${sizeClasses[size]}`}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${resolveBarColor(tone, pct)}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
