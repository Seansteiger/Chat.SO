import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getEmojiCdnFallback, getNotoAnimatedFallbackUrl } from '../constants/emojiSets.js';

export interface TelegramStickerMessageProps {
  src: string;
  fallbackSrc?: string | null;
  emoji?: string;
  label?: string;
  packName?: string;
  className?: string;
  onClick?: () => void;
}

export const TelegramStickerMessage: React.FC<TelegramStickerMessageProps> = ({
  src,
  fallbackSrc,
  emoji,
  label,
  packName,
  className = '',
  onClick,
}) => {
  const candidateUrls = useMemo(() => {
    const urls: string[] = [];
    const pushUnique = (u?: string | null) => {
      if (u && !urls.includes(u)) urls.push(u);
    };

    pushUnique(src);
    pushUnique(fallbackSrc);
    if (emoji) {
      pushUnique(getNotoAnimatedFallbackUrl(emoji));
      pushUnique(getEmojiCdnFallback(emoji, 'apple'));
    }
    return urls;
  }, [src, fallbackSrc, emoji]);

  const [attemptIndex, setAttemptIndex] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [showRing, setShowRing] = useState(false);
  const ringTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setAttemptIndex(0);
  }, [src, fallbackSrc, emoji]);

  useEffect(() => {
    return () => {
      if (ringTimerRef.current !== null) {
        window.clearTimeout(ringTimerRef.current);
      }
    };
  }, []);

  const handleTap = () => {
    setBurstKey((k) => k + 1);
    setShowRing(true);
    if (ringTimerRef.current !== null) {
      window.clearTimeout(ringTimerRef.current);
    }
    ringTimerRef.current = window.setTimeout(() => {
      setShowRing(false);
      ringTimerRef.current = null;
    }, 540);
    onClick?.();
  };

  const activeSrc = attemptIndex < candidateUrls.length ? candidateUrls[attemptIndex] : null;
  const tooltipText = [label, packName].filter(Boolean).join(' • ') || undefined;

  return (
    <div
      className={`group/sticker relative inline-flex items-center justify-center telemoji-sticker-enter select-none ${className}`}
    >
      <button
        type="button"
        onClick={handleTap}
        title={tooltipText}
        aria-label={label ? `${label} sticker` : 'Animated sticker'}
        className="relative w-36 h-36 sm:w-[156px] sm:h-[156px] flex items-center justify-center rounded-2xl bg-transparent border-0 p-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
      >
        {showRing && (
          <span
            key={`ring-${burstKey}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-full border-2 border-sky-400/70 telemoji-burst-ring"
          />
        )}

        <span
          key={burstKey > 0 ? `sticker-bounce-${burstKey}` : 'sticker-idle'}
          className={`w-full h-full flex items-center justify-center transition-transform duration-150 group-hover/sticker:scale-[1.04] active:scale-95 ${
            burstKey > 0 ? 'telemoji-bounce-active' : ''
          }`}
        >
          {activeSrc ? (
            <img
              src={activeSrc}
              alt={label || emoji || 'Animated sticker'}
              draggable={false}
              loading="eager"
              decoding="async"
              onError={() => setAttemptIndex((idx) => idx + 1)}
              className="w-full h-full object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.28)] pointer-events-none"
            />
          ) : (
            <span
              className="text-[88px] sm:text-[96px] leading-none drop-shadow-[0_8px_16px_rgba(0,0,0,0.25)]"
              role="img"
              aria-label={label || 'Sticker'}
            >
              {emoji || '🎭'}
            </span>
          )}
        </span>

        {tooltipText && (
          <span className="pointer-events-none opacity-0 group-hover/sticker:opacity-100 transition-opacity duration-150 absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-950/80 border border-white/10 text-[10px] font-medium text-slate-200 whitespace-nowrap shadow-md backdrop-blur-md">
            {tooltipText}
          </span>
        )}
      </button>
    </div>
  );
};
