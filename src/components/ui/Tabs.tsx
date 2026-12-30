import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface TabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: number | string;
  to?: string;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange?: (id: string) => void;
  className?: string;
}

export function Tabs({ items, activeId, onChange, className = '' }: TabsProps) {
  return (
    <div
      role="tablist"
      className={[
        'bg-surface border border-border card-shadow rounded-[18px] sm:rounded-[15px] p-1.5',
        'flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        const sharedClass = [
          'inline-flex items-center justify-center gap-2 min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 py-1.5 rounded-[12px] sm:rounded-[10px] text-xs sm:text-[13px] font-medium whitespace-nowrap transition-all duration-150 cursor-pointer shrink-0 flex-1 sm:flex-initial',
          isActive
            ? 'bg-primary text-white shadow-[0_2px_8px_-2px_rgba(20,24,23,0.34)]'
            : 'text-ink-secondary hover:bg-surface-hover hover:text-ink',
        ].join(' ');

        const content = (
          <>
            {item.icon && <span className="inline-flex shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={[
                  'inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-semibold tabular-nums',
                  isActive ? 'bg-white/20 text-white' : 'bg-canvas-subtle text-ink-secondary',
                ].join(' ')}
              >
                {item.badge}
              </span>
            )}
          </>
        );

        if (item.to) {
          return (
            <Link
              key={item.id}
              to={item.to}
              role="tab"
              aria-selected={isActive}
              className={sharedClass}
            >
              {content}
            </Link>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(item.id)}
            className={sharedClass}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
