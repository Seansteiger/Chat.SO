import React, { useEffect, useRef } from 'react';
import { Reply } from 'lucide-react';

interface SwipeableMessageProps {
  onSwipeReply: () => void;
  onLongPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}

const MOVE_THRESHOLD_PX = 8;
const MAX_SWIPE_OFFSET = 68;
const REPLY_TRIGGER_OFFSET = 46;
const LONG_PRESS_DELAY_MS = 420;

export const SwipeableMessage: React.FC<SwipeableMessageProps> = ({
  onSwipeReply,
  onLongPress,
  disabled = false,
  children,
  className = '',
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const axisRef = useRef<'x' | 'y' | null>(null);
  const triggeredHapticRef = useRef(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredAtRef = useRef<number>(0);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearLongPressTimer();
  }, []);

  const resetSwipeVisuals = (animate: boolean) => {
    const contentEl = contentRef.current;
    const indicatorEl = indicatorRef.current;

    if (contentEl) {
      contentEl.style.transition = animate
        ? 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)'
        : '';
      contentEl.style.transform = 'translate3d(0, 0, 0)';
    }

    if (indicatorEl) {
      indicatorEl.style.transition = animate
        ? 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms ease'
        : '';
      indicatorEl.style.opacity = '0';
      indicatorEl.style.transform = 'translate3d(0, -50%, 0) scale(0.5)';
      indicatorEl.dataset.ready = 'false';
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      clearLongPressTimer();
      return;
    }

    const touch = e.touches[0];
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    axisRef.current = null;
    triggeredHapticRef.current = false;
    longPressFiredAtRef.current = 0;

    if (contentRef.current) {
      contentRef.current.style.transition = '';
    }
    if (indicatorRef.current) {
      indicatorRef.current.style.transition = '';
    }

    clearLongPressTimer();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressFiredAtRef.current = Date.now();
      navigator.vibrate?.(25);
      onLongPress();
    }, LONG_PRESS_DELAY_MS);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - startXRef.current;
    const dy = touch.clientY - startYRef.current;

    if (Math.abs(dx) > MOVE_THRESHOLD_PX || Math.abs(dy) > MOVE_THRESHOLD_PX) {
      clearLongPressTimer();
    }

    if (axisRef.current === null && (Math.abs(dx) > MOVE_THRESHOLD_PX || Math.abs(dy) > MOVE_THRESHOLD_PX)) {
      if (Math.abs(dy) > Math.abs(dx)) {
        axisRef.current = 'y';
      } else if (dx > 0) {
        axisRef.current = 'x';
      } else {
        axisRef.current = 'y';
      }
    }

    if (axisRef.current === 'x' && !disabled) {
      const offset = Math.min(MAX_SWIPE_OFFSET, Math.max(0, dx * 0.65));

      if (contentRef.current) {
        contentRef.current.style.transform = `translate3d(${offset}px, 0, 0)`;
      }

      if (indicatorRef.current) {
        const progress = Math.min(1, offset / REPLY_TRIGGER_OFFSET);
        const scale = 0.5 + progress * 0.5;
        const opacity = Math.min(1, offset / 18);
        indicatorRef.current.style.opacity = String(opacity);
        indicatorRef.current.style.transform = `translate3d(0, -50%, 0) scale(${scale})`;
        indicatorRef.current.dataset.ready = offset >= REPLY_TRIGGER_OFFSET ? 'true' : 'false';
      }

      if (offset >= REPLY_TRIGGER_OFFSET && !triggeredHapticRef.current) {
        triggeredHapticRef.current = true;
        navigator.vibrate?.(15);
      }
    }
  };

  const handleTouchEnd = () => {
    clearLongPressTimer();
    const wasHorizontal = axisRef.current === 'x';
    const shouldReply = wasHorizontal && !disabled && triggeredHapticRef.current;

    axisRef.current = null;
    triggeredHapticRef.current = false;

    if (wasHorizontal) {
      resetSwipeVisuals(true);
      if (shouldReply) {
        onSwipeReply();
      }
    }
  };

  const handleTouchCancel = () => {
    clearLongPressTimer();
    const wasHorizontal = axisRef.current === 'x';
    axisRef.current = null;
    triggeredHapticRef.current = false;

    if (wasHorizontal) {
      resetSwipeVisuals(true);
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    clearLongPressTimer();
    // Avoid double-opening when mobile browsers emit contextmenu right after touch long-press
    if (Date.now() - longPressFiredAtRef.current < 1000) {
      return;
    }
    onLongPress();
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      onContextMenu={handleContextMenu}
      className="relative w-full touch-pan-y select-none"
    >
      {/* Left Swipe-to-Reply Indicator */}
      <div
        ref={indicatorRef}
        aria-hidden="true"
        data-ready="false"
        style={{
          opacity: 0,
          transform: 'translate3d(0, -50%, 0) scale(0.5)',
        }}
        className="pointer-events-none absolute left-1.5 top-1/2 w-8 h-8 rounded-full flex items-center justify-center border transition-colors duration-150 bg-slate-900/80 dark:bg-white/15 text-slate-200 border-white/15 shadow-sm data-[ready=true]:bg-indigo-600 data-[ready=true]:text-white data-[ready=true]:border-indigo-400 data-[ready=true]:shadow-md data-[ready=true]:shadow-indigo-500/30"
      >
        <Reply className="w-4 h-4" />
      </div>

      {/* Translated Message Content */}
      <div ref={contentRef} className={className}>
        {children}
      </div>
    </div>
  );
};
