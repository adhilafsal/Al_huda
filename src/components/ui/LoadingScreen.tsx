import { RotateCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface LoadingScreenProps {
  /** Primary short status line shown under the progress bar. */
  label?: string;
  /** Covers the entire viewport (auth checks, initial app boot). */
  fullScreen?: boolean;
  /** Optional override for slow-network threshold in ms. */
  slowAfterMs?: number;
}

/**
 * Standard centered Huda loading screen with slow-network & offline recovery.
 * Designed to feel calm and minimal on Obsidian & Burnished Gold.
 */
export function LoadingScreen({
  label = 'Loading…',
  fullScreen = false,
  slowAfterMs = 5000,
}: LoadingScreenProps) {
  const [isSlow, setIsSlow] = useState(false);
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), slowAfterMs);
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [slowAfterMs]);

  const showRecovery = isOffline || isSlow;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!isOffline}
      className={[
        'w-full flex flex-col items-center justify-center px-6 text-center select-none',
        fullScreen ? 'min-h-[100dvh] bg-canvas' : 'min-h-[65dvh]',
      ].join(' ')}
    >
      <div className="flex flex-col items-center w-full max-w-[260px]">
        {/* Official Huda mark (transparent PNG on light canvas) */}
        <img
          src="/images/huda-logo-dark.png"
          alt="Huda"
          className="h-10 sm:h-11 w-auto object-contain mb-5 opacity-95"
        />

        {/* Slim indeterminate Obsidian & Burnished Gold progress bar */}
        <div className="relative h-[3px] w-44 rounded-full bg-[#141817]/10 overflow-hidden mb-3.5">
          {isOffline ? (
            <div className="h-full w-full bg-[#b45309]/40" />
          ) : (
            <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-[#141817] via-[#c69a3b] to-[#141817] animate-loading-bar" />
          )}
        </div>

        {/* Status label */}
        <p className="text-[13px] font-medium text-ink-secondary tracking-[-0.01em] flex items-center gap-1.5">
          {isOffline && <WifiOff className="w-3.5 h-3.5 text-[#a36319] shrink-0" />}
          <span>{isOffline ? 'You appear to be offline' : label}</span>
        </p>

        {/* Slow network / offline guidance & one-click retry */}
        {showRecovery && (
          <div className="mt-4 flex flex-col items-center gap-2.5 animate-page-enter">
            <p className="text-[11.5px] leading-relaxed text-ink-muted">
              {isOffline
                ? 'Please check your internet connection and try again.'
                : 'Connection is taking longer than usual.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[10px] border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-[#c69a3b] hover:bg-surface-tinted transition-colors cursor-pointer shadow-xs"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
