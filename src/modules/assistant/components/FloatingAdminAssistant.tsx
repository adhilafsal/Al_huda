import { Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { speakMonuGreeting, stopMonuSpeech } from '../utils/monuVoice';
import { AdminAssistantPanel } from './AdminAssistantPanel';

const FAB_SIZE = 48;
const EDGE_MARGIN = 12;
const DRAG_THRESHOLD = 6;
const STORAGE_KEY = 'huda_monu_fab_pos';

interface Position {
  x: number;
  y: number;
}

function getDefaultPosition(): Position {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  const rightInset = window.innerWidth >= 640 ? 24 : 16;
  return {
    x: window.innerWidth - FAB_SIZE - rightInset,
    y: window.innerHeight - FAB_SIZE - 20,
  };
}

function clampPosition(pos: Position): Position {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - FAB_SIZE - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - FAB_SIZE - EDGE_MARGIN);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(EDGE_MARGIN, pos.y), maxY),
  };
}

function loadSavedPosition(): Position {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Position>;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPosition({ x: parsed.x, y: parsed.y });
      }
    }
  } catch {
    // Ignore storage errors
  }
  return clampPosition(getDefaultPosition());
}

/**
 * Movable icon-only floating launcher for the Admin Assistant.
 * Hidden on /admin/assistant so it never duplicates the full workspace.
 */
export function FloatingAdminAssistant() {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<Position>(() => loadSavedPosition());
  const [isDragging, setIsDragging] = useState(false);
  const location = useLocation();

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  // Keep button inside viewport when window resizes
  useEffect(() => {
    const onResize = () => {
      setPosition((prev) => clampPosition(prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (location.pathname === '/admin/assistant') {
    return null;
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
      drag.moved = true;
    }

    if (drag.moved) {
      setPosition(clampPosition({ x: drag.originX + dx, y: drag.originY + dy }));
    }
  };

  const finishPointer = (e: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const didMove = drag.moved;
    dragRef.current = null;
    setIsDragging(false);

    if (didMove) {
      const finalPos = clampPosition({
        x: drag.originX + (e.clientX - drag.startX),
        y: drag.originY + (e.clientY - drag.startY),
      });
      setPosition(finalPos);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(finalPos));
      } catch {
        // Ignore storage errors
      }
      return;
    }

    if (!cancelled) {
      const next = !open;
      setOpen(next);
      if (next) {
        speakMonuGreeting();
      } else {
        stopMonuSpeech();
      }
    }
  };

  // Position chat dialog cleanly adjacent to the movable button
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const panelWidth = Math.min(400, vw - 24);
  const panelHeight = Math.min(540, vh - 96);
  const centerX = position.x + FAB_SIZE / 2;
  const centerY = position.y + FAB_SIZE / 2;

  const panelLeft =
    centerX >= vw / 2
      ? Math.max(EDGE_MARGIN, Math.min(position.x + FAB_SIZE - panelWidth, vw - panelWidth - EDGE_MARGIN))
      : Math.max(EDGE_MARGIN, Math.min(position.x, vw - panelWidth - EDGE_MARGIN));

  const panelTop =
    centerY >= vh / 2
      ? Math.max(EDGE_MARGIN, position.y - panelHeight - 12)
      : Math.min(vh - panelHeight - EDGE_MARGIN, position.y + FAB_SIZE + 12);

  const panelStyle: CSSProperties = {
    left: `${panelLeft}px`,
    top: `${panelTop}px`,
    width: `${panelWidth}px`,
    height: `${panelHeight}px`,
  };

  return (
    <>
      {open && (
        <div
          style={panelStyle}
          className="fixed z-40 rounded-[22px] overflow-hidden border border-border dropdown-shadow animate-modal-enter"
          role="dialog"
          aria-label="Assistant"
        >
          <AdminAssistantPanel compact onNavigate={() => setOpen(false)} />
        </div>
      )}

      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const next = !open;
            setOpen(next);
            if (next) {
              speakMonuGreeting();
            } else {
              stopMonuSpeech();
            }
          }
        }}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        aria-label={open ? 'Close assistant' : 'Open assistant (drag to move)'}
        title={open ? 'Close (drag to move)' : 'Drag to move or tap to open'}
        className={[
          'fixed z-40 w-12 h-12 rounded-full bg-[#111413] text-[#e8ca7a] border border-[#c69a3b]/70',
          'shadow-[0_10px_28px_-6px_rgba(17,20,19,0.52)] hover:bg-[#1f2422] flex items-center justify-center',
          'touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c69a3b]/60 focus-visible:ring-offset-2',
          isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab active:scale-95 transition-[transform,background-color]',
        ].join(' ')}
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <Sparkles className="w-5 h-5" />
        )}
      </button>
    </>
  );
}
