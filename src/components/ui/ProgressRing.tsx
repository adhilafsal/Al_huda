export interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  className?: string;
}

/**
 * Circular radial progress ring inspired directly by the QuranZen "Your Progress" hero card.
 */
export function ProgressRing({
  value,
  max = 100,
  size = 188,
  strokeWidth = 11,
  label = 'Complete',
  sublabel,
  className = '',
}: ProgressRingProps) {
  const safeMax = max <= 0 ? 100 : max;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  // Show a gentle visible cap when pct is small (>0) so progress feels encouraging
  const visualPct = pct > 0 ? Math.max(pct, 2) : 0;
  const offset = circumference - (visualPct / 100) * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        role="img"
        aria-label={`${pct}% ${label}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e5ebe6"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-[36px] leading-none font-bold tracking-[-0.03em] text-ink tabular-nums">
          {pct}%
        </span>
        <span className="text-xs font-medium text-ink-muted mt-1.5">{label}</span>
        {sublabel && <span className="text-[11px] text-ink-muted/80 mt-0.5">{sublabel}</span>}
      </div>
    </div>
  );
}
