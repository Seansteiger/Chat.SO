import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmojiSetId,
  EMOJI_SETS,
  getEmojiUrl,
  getEmojiCdnFallback,
  getTelegramAnimatedEmojiUrl,
  getNotoAnimatedFallbackUrl,
} from '../constants/emojiSets.js';
import { useEmojiSet } from '../hooks/useEmojiSet.js';

interface EmojiProps {
  emoji: string;
  setId?: EmojiSetId;
  className?: string;
  fallbackClassName?: string;
  size?: number;
  animated?: boolean;
  interactive?: boolean;
}

type ParticleTheme = 'hearts' | 'fire' | 'confetti' | 'laugh' | 'default';

interface ParticleSpec {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  scale: number;
  delay: number;
  color: string;
  shape: 'dot' | 'rect' | 'drop' | 'spark' | 'heart';
}

const HEART_EMOJIS = new Set(['❤️', '❤️‍🔥', '💖', '💘', '💓', '💜', '💙', '🤍', '🖤', '🫶', '🥰', '😍', '😘']);
const FIRE_EMOJIS = new Set(['🔥', '💥', '⚡', '💯', '🚀']);
const CONFETTI_EMOJIS = new Set(['🎉', '🥳', '🎈', '🏆', '👑', '🌟', '🤩', '🙌', '👏', '🎂', '🥂']);
const LAUGH_TEAR_EMOJIS = new Set(['😂', '🤣', '😭', '😢', '🥺']);

const THEME_PALETTES: Record<ParticleTheme, string[]> = {
  hearts: ['#f43f5e', '#ec4899', '#fb7185', '#fda4af'],
  fire: ['#f97316', '#f59e0b', '#ef4444', '#fde047'],
  confetti: ['#38bdf8', '#f43f5e', '#facc15', '#34d399', '#a855f7'],
  laugh: ['#38bdf8', '#60a5fa', '#facc15', '#93c5fd'],
  default: ['#38bdf8', '#818cf8', '#34d399', '#facc15'],
};

function getParticleTheme(emoji: string): ParticleTheme {
  if (HEART_EMOJIS.has(emoji)) return 'hearts';
  if (FIRE_EMOJIS.has(emoji)) return 'fire';
  if (CONFETTI_EMOJIS.has(emoji)) return 'confetti';
  if (LAUGH_TEAR_EMOJIS.has(emoji)) return 'laugh';
  return 'default';
}

function createBurstParticles(emoji: string, radius: number): ParticleSpec[] {
  const theme = getParticleTheme(emoji);
  const palette = THEME_PALETTES[theme];
  const count = 9;
  const particles: ParticleSpec[] = [];

  for (let i = 0; i < count; i++) {
    const baseAngle = (Math.PI * 2 * i) / count;
    const angle = baseAngle + (Math.random() - 0.5) * 0.42;
    const dist = radius * (0.75 + Math.random() * 0.55);
    const shape: ParticleSpec['shape'] =
      theme === 'hearts'
        ? 'heart'
        : theme === 'fire'
          ? 'spark'
          : theme === 'confetti'
            ? i % 2 === 0
              ? 'rect'
              : 'dot'
            : theme === 'laugh'
              ? i % 2 === 0
                ? 'drop'
                : 'dot'
              : 'dot';

    particles.push({
      id: i,
      tx: Math.round(Math.cos(angle) * dist),
      ty: Math.round(Math.sin(angle) * dist),
      rot: Math.round((Math.random() - 0.5) * 140),
      scale: Number((0.8 + Math.random() * 0.55).toFixed(2)),
      delay: Math.round(Math.random() * 60),
      color: palette[i % palette.length],
      shape,
    });
  }

  return particles;
}

function renderParticleShape(p: ParticleSpec) {
  if (p.shape === 'heart') {
    return (
      <span
        className="block w-2.5 h-2.5 rotate-45 relative"
        style={{ backgroundColor: p.color, borderRadius: '2px' }}
      >
        <span
          className="block w-2.5 h-2.5 rounded-full absolute -top-1 left-0"
          style={{ backgroundColor: p.color }}
        />
        <span
          className="block w-2.5 h-2.5 rounded-full absolute top-0 -left-1"
          style={{ backgroundColor: p.color }}
        />
      </span>
    );
  }
  if (p.shape === 'spark') {
    return (
      <span
        className="block w-1.5 h-3.5 rounded-full"
        style={{ backgroundColor: p.color, boxShadow: `0 0 6px ${p.color}` }}
      />
    );
  }
  if (p.shape === 'rect') {
    return (
      <span
        className="block w-2.5 h-1.5 rounded-[1px]"
        style={{ backgroundColor: p.color }}
      />
    );
  }
  if (p.shape === 'drop') {
    return (
      <span
        className="block w-2 h-2.5 rounded-full rounded-tr-none -rotate-45"
        style={{ backgroundColor: p.color }}
      />
    );
  }
  return <span className="block w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />;
}

export const Emoji: React.FC<EmojiProps> = ({
  emoji,
  setId,
  className = 'w-5 h-5 inline-block select-none pointer-events-none shrink-0',
  fallbackClassName = 'text-base inline-block select-none leading-none shrink-0',
  size = 20,
  animated = false,
  interactive = false,
}) => {
  const { currentSet } = useEmojiSet();
  const setDefinition = setId ? EMOJI_SETS[setId] || currentSet : currentSet;
  const useTelegramAnimated = animated && (setDefinition.id === 'telegram' || setId === 'telegram');

  const candidateUrls = useMemo(() => {
    const urls: string[] = [];
    const pushUnique = (u: string | null) => {
      if (u && !urls.includes(u)) urls.push(u);
    };

    if (useTelegramAnimated) {
      pushUnique(getTelegramAnimatedEmojiUrl(emoji));
      pushUnique(getNotoAnimatedFallbackUrl(emoji));
      pushUnique(getEmojiUrl(emoji, 'apple'));
      pushUnique(getEmojiCdnFallback(emoji, 'apple'));
    } else {
      pushUnique(getEmojiUrl(emoji, setDefinition.cdnSource));
      pushUnique(getEmojiCdnFallback(emoji, setDefinition.cdnSource));
    }

    return urls;
  }, [emoji, setDefinition.cdnSource, useTelegramAnimated]);

  const [attemptIndex, setAttemptIndex] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [particles, setParticles] = useState<ParticleSpec[]>([]);
  const burstTimerRef = useRef<number | null>(null);

  // Reset image resolution stage if emoji, set, or animation mode changes
  useEffect(() => {
    setAttemptIndex(0);
  }, [emoji, setDefinition.id, useTelegramAnimated]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const triggerInteractiveBurst = () => {
    if (!interactive) return;
    const radius = Math.max(32, Math.round(size * 0.72));
    setBurstKey((k) => k + 1);
    setParticles(createBurstParticles(emoji, radius));
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    burstTimerRef.current = window.setTimeout(() => {
      setParticles([]);
      burstTimerRef.current = null;
    }, 720);
  };

  const activeSrc = attemptIndex < candidateUrls.length ? candidateUrls[attemptIndex] : null;

  const emojiVisual = activeSrc ? (
    <img
      src={activeSrc}
      alt={emoji}
      width={size}
      height={size}
      loading="eager"
      decoding="async"
      draggable={false}
      onError={() => {
        setAttemptIndex((idx) => idx + 1);
      }}
      className={`${className} object-contain`}
    />
  ) : (
    <span className={fallbackClassName}>{emoji}</span>
  );

  if (!interactive) {
    return emojiVisual;
  }

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={`React or pop ${emoji}`}
      onClick={(e) => {
        e.stopPropagation();
        triggerInteractiveBurst();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerInteractiveBurst();
        }
      }}
      className="relative inline-flex items-center justify-center pointer-events-auto cursor-pointer select-none focus:outline-none"
    >
      <span
        key={burstKey > 0 ? `bounce-${burstKey}` : 'idle'}
        className={`inline-flex items-center justify-center transition-transform duration-150 active:scale-90 hover:scale-110 ${
          burstKey > 0 ? 'telemoji-bounce-active' : ''
        }`}
      >
        {emojiVisual}
      </span>

      {particles.length > 0 && (
        <span
          key={`particles-${burstKey}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible z-20"
        >
          {particles.map((p) => (
            <span
              key={p.id}
              className="telemoji-particle"
              style={
                {
                  '--tx': `${p.tx}px`,
                  '--ty': `${p.ty}px`,
                  '--rot': `${p.rot}deg`,
                  '--pscale': p.scale,
                  animationDelay: `${p.delay}ms`,
                } as React.CSSProperties
              }
            >
              {renderParticleShape(p)}
            </span>
          ))}
        </span>
      )}
    </span>
  );
};
