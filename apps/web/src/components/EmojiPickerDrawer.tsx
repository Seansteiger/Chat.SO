import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  EMOJI_PICKER_CATEGORIES,
  EMOJI_HEX_MAP,
  EMOJI_KEYWORDS,
} from '../constants/emojiSets.js';
import {
  DEFAULT_STICKER_PACKS,
  getRecentStickers,
  addRecentSticker,
  StickerItem,
} from '../constants/stickerPacks.js';
import { Emoji } from './Emoji.js';
import {
  Search,
  X,
  Smile,
  Sticker,
  Clock,
  Sparkles,
  Hand,
  Heart,
  PawPrint,
  Pizza,
  ChevronDown,
  Delete,
} from 'lucide-react';

const RECENT_EMOJIS_KEY = 'chatso_recent_emojis_v1';
const MAX_RECENT_EMOJIS = 16;

const failedStickerUrlCache = new Set<string>();

function getRecentEmojis(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_EMOJIS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0).slice(0, MAX_RECENT_EMOJIS);
  } catch {
    return [];
  }
}

function addRecentEmoji(emoji: string): string[] {
  const existing = getRecentEmojis().filter((item) => item !== emoji);
  const next = [emoji, ...existing].slice(0, MAX_RECENT_EMOJIS);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  recent: Clock,
  reactions: Sparkles,
  smileys: Smile,
  gestures: Hand,
  hearts: Heart,
  animals: PawPrint,
  fun_food: Pizza,
};

export interface EmojiPickerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: StickerItem) => void;
  onBackspace?: () => void;
  title?: string;
  variant?: 'docked' | 'popover';
}

interface StickerTileProps {
  sticker: StickerItem;
  onSelect: (sticker: StickerItem) => void;
}

const StickerTile: React.FC<StickerTileProps> = React.memo(({ sticker, onSelect }) => {
  const [srcStage, setSrcStage] = useState<'primary' | 'fallback' | 'emoji'>(() => {
    if (!failedStickerUrlCache.has(sticker.url)) return 'primary';
    if (sticker.fallbackUrl && !failedStickerUrlCache.has(sticker.fallbackUrl)) return 'fallback';
    return 'emoji';
  });

  const imgSrc =
    srcStage === 'primary'
      ? sticker.url
      : srcStage === 'fallback' && sticker.fallbackUrl
        ? sticker.fallbackUrl
        : null;

  return (
    <button
      type="button"
      onClick={() => onSelect(sticker)}
      title={sticker.label}
      aria-label={sticker.label}
      className="w-16 h-16 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 hover:scale-105 active:scale-95 transition-transform duration-200 ease-out flex items-center justify-center p-1 cursor-pointer mx-auto"
    >
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={sticker.label}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => {
            failedStickerUrlCache.add(imgSrc);
            setSrcStage((prev) =>
              prev === 'primary' && sticker.fallbackUrl && !failedStickerUrlCache.has(sticker.fallbackUrl)
                ? 'fallback'
                : 'emoji'
            );
          }}
          className="w-full h-full object-contain pointer-events-none"
        />
      ) : (
        <span className="text-4xl leading-none select-none">{sticker.emoji}</span>
      )}
    </button>
  );
});

export const EmojiPickerDrawer: React.FC<EmojiPickerDrawerProps> = ({
  isOpen,
  onClose,
  onSelectEmoji,
  onSelectSticker,
  onBackspace,
  title = 'Reactions & Emojis',
  variant = 'popover',
}) => {
  const [mode, setMode] = useState<'emoji' | 'stickers'>('emoji');
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => getRecentEmojis());
  const [activeCategory, setActiveCategory] = useState<string>(() =>
    getRecentEmojis().length > 0 ? 'recent' : EMOJI_PICKER_CATEGORIES[0].id
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [recentStickers, setRecentStickers] = useState<StickerItem[]>(() => getRecentStickers());
  const [activePackId, setActivePackId] = useState<string>(() =>
    getRecentStickers().length > 0 ? 'recent' : DEFAULT_STICKER_PACKS[0].id
  );

  const emojiScrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const isProgrammaticScrollRef = useRef(false);
  const scrollResetTimerRef = useRef<number | null>(null);

  const effectiveMode = onSelectSticker ? mode : 'emoji';

  // Sync recents whenever the drawer opens
  useEffect(() => {
    if (!isOpen) return;
    const latestRecentEmojis = getRecentEmojis();
    const latestRecentStickers = getRecentStickers();
    setRecentEmojis(latestRecentEmojis);
    setRecentStickers(latestRecentStickers);
    if (latestRecentEmojis.length === 0 && activeCategory === 'recent') {
      setActiveCategory(EMOJI_PICKER_CATEGORIES[0].id);
    }
    if (activePackId === 'recent' && latestRecentStickers.length === 0) {
      setActivePackId(DEFAULT_STICKER_PACKS[0].id);
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (scrollResetTimerRef.current !== null) {
        window.clearTimeout(scrollResetTimerRef.current);
      }
    };
  }, []);

  const allAvailableEmojis = useMemo(() => Object.keys(EMOJI_HEX_MAP), []);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const emojiSections = useMemo(() => {
    const base = EMOJI_PICKER_CATEGORIES.map((cat) => ({
      id: cat.id,
      name: cat.name,
      emojis: cat.emojis,
    }));
    if (recentEmojis.length > 0) {
      return [{ id: 'recent', name: 'Recent', emojis: recentEmojis }, ...base];
    }
    return base;
  }, [recentEmojis]);

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return allAvailableEmojis.filter((emoji) => {
      if (emoji.toLowerCase().includes(normalizedQuery)) return true;
      const keywords = EMOJI_KEYWORDS[emoji];
      return keywords ? keywords.toLowerCase().includes(normalizedQuery) : false;
    });
  }, [normalizedQuery, allAvailableEmojis]);

  const activePack = useMemo(() => {
    if (activePackId === 'recent' && recentStickers.length > 0) {
      return { id: 'recent', name: 'Recently Used', stickers: recentStickers };
    }
    return DEFAULT_STICKER_PACKS.find((p) => p.id === activePackId) || DEFAULT_STICKER_PACKS[0];
  }, [activePackId, recentStickers]);

  const filteredStickers = useMemo(() => {
    if (!normalizedQuery) return activePack.stickers;
    return DEFAULT_STICKER_PACKS.flatMap((pack) => {
      const packNameMatches = pack.name.toLowerCase().includes(normalizedQuery);
      return pack.stickers.filter(
        (sticker) =>
          packNameMatches ||
          sticker.label.toLowerCase().includes(normalizedQuery) ||
          sticker.keywords.toLowerCase().includes(normalizedQuery) ||
          sticker.emoji.includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, activePack]);

  const handleCategoryClick = useCallback((catId: string) => {
    setActiveCategory(catId);
    const container = emojiScrollRef.current;
    const sectionEl = sectionRefs.current[catId];
    if (!container || !sectionEl) return;

    isProgrammaticScrollRef.current = true;
    if (scrollResetTimerRef.current !== null) {
      window.clearTimeout(scrollResetTimerRef.current);
    }
    scrollResetTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
      scrollResetTimerRef.current = null;
    }, 450);

    const targetTop =
      sectionEl.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, []);

  const handleGridScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current || normalizedQuery) return;
    const container = emojiScrollRef.current;
    if (!container) return;

    const containerTop = container.getBoundingClientRect().top;
    let currentId = emojiSections[0]?.id || EMOJI_PICKER_CATEGORIES[0].id;

    for (const sec of emojiSections) {
      const el = sectionRefs.current[sec.id];
      if (!el) continue;
      const relativeTop = el.getBoundingClientRect().top - containerTop;
      if (relativeTop <= 36) {
        currentId = sec.id;
      } else {
        break;
      }
    }

    setActiveCategory((prev) => (prev === currentId ? prev : currentId));
  }, [emojiSections, normalizedQuery]);

  const handleEmojiPick = useCallback(
    (emoji: string) => {
      setRecentEmojis(addRecentEmoji(emoji));
      onSelectEmoji(emoji);
    },
    [onSelectEmoji]
  );

  const handleStickerClick = useCallback(
    (sticker: StickerItem) => {
      if (!onSelectSticker) return;
      setRecentStickers(addRecentSticker(sticker));
      onSelectSticker(sticker);
      onClose();
    },
    [onSelectSticker, onClose]
  );

  if (!isOpen) return null;

  const isDocked = variant === 'docked';

  const trayContent = (
    <>
      {/* Optional compact title header for reaction popovers without sticker tabs */}
      {!isDocked && !onSelectSticker && (
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-200/80 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-1.5">
            <Smile className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
            <span className="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200">
              {title}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top WhatsApp Category Icon Bar (Emoji mode & not searching) */}
      {effectiveMode === 'emoji' && !normalizedQuery && (
        <div
          role="tablist"
          aria-label="Emoji categories"
          className="flex items-center justify-around px-2 border-b border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0d1017]/80 shrink-0"
        >
          {emojiSections.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id] || Smile;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                title={cat.name}
                aria-label={cat.name}
                onClick={() => handleCategoryClick(cat.id)}
                className={`relative flex-1 h-9 flex items-center justify-center transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                {isActive && (
                  <span className="absolute bottom-0 inset-x-2 h-[2px] rounded-t-full bg-indigo-600 dark:bg-indigo-400" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Stickers Pack Tabs (Stickers mode & not searching) */}
      {effectiveMode === 'stickers' && !normalizedQuery && (
        <div className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0d1017]/80 overflow-x-auto no-scrollbar shrink-0">
          {recentStickers.length > 0 && (
            <button
              type="button"
              onClick={() => setActivePackId('recent')}
              title="Recently Used"
              aria-label="Recently Used Stickers"
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium shrink-0 transition-colors duration-150 active:scale-95 cursor-pointer ${
                activePackId === 'recent'
                  ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 ring-1 ring-indigo-500/40'
                  : 'bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-black/10 dark:hover:bg-white/10'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Recent</span>
            </button>
          )}

          {DEFAULT_STICKER_PACKS.map((pack) => {
            const isActive = activePack.id === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setActivePackId(pack.id)}
                title={pack.name}
                aria-label={pack.name}
                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium shrink-0 transition-colors duration-150 active:scale-95 cursor-pointer ${
                  isActive
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 ring-1 ring-indigo-500/40'
                    : 'bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <img
                  src={pack.iconUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="w-4 h-4 object-contain pointer-events-none"
                />
                <span className="whitespace-nowrap">{pack.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Compact Search Input */}
      <div className="px-3 py-2 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={effectiveMode === 'stickers' ? 'Search stickers...' : 'Search emojis...'}
            className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200/90 dark:border-white/10 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {effectiveMode === 'emoji' ? (
        <div
          ref={emojiScrollRef}
          onScroll={handleGridScroll}
          className="relative flex-1 overflow-y-auto px-3 pb-2 space-y-3 overscroll-contain custom-scrollbar"
        >
          {normalizedQuery ? (
            searchResults.length > 0 ? (
              <section>
                <div className="flex items-center justify-between py-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Search Results
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {searchResults.length}
                  </span>
                </div>
                <div
                  className={`grid ${
                    isDocked ? 'grid-cols-7 sm:grid-cols-8 md:grid-cols-9' : 'grid-cols-7 sm:grid-cols-8'
                  } gap-1`}
                >
                  {searchResults.map((emoji) => (
                    <button
                      key={`search-${emoji}`}
                      type="button"
                      onClick={() => handleEmojiPick(emoji)}
                      title={
                        EMOJI_KEYWORDS[emoji]
                          ? `${emoji} ${EMOJI_KEYWORDS[emoji].split(' ')[0]}`
                          : emoji
                      }
                      aria-label={emoji}
                      className="h-10 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-transform duration-200 ease-out cursor-pointer telemoji-drawer-tile"
                    >
                      <Emoji
                        emoji={emoji}
                        size={28}
                        animated={true}
                        inDrawer={true}
                        loading="lazy"
                        className="w-7 h-7 pointer-events-none telemoji-drawer-item"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching emojis
              </div>
            )
          ) : (
            emojiSections.map((section) => (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                data-category-id={section.id}
                style={{ contentVisibility: 'auto', containIntrinsicSize: '180px' }}
              >
                <h3 className="sticky top-0 z-10 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-[#f4f5f7]/95 dark:bg-[#11151c]/95">
                  {section.name}
                </h3>
                <div
                  className={`grid ${
                    isDocked ? 'grid-cols-7 sm:grid-cols-8 md:grid-cols-9' : 'grid-cols-7 sm:grid-cols-8'
                  } gap-1`}
                >
                  {section.emojis.map((emoji) => (
                    <button
                      key={`${section.id}-${emoji}`}
                      type="button"
                      onClick={() => handleEmojiPick(emoji)}
                      title={
                        EMOJI_KEYWORDS[emoji]
                          ? `${emoji} ${EMOJI_KEYWORDS[emoji].split(' ')[0]}`
                          : emoji
                      }
                      aria-label={emoji}
                      className="h-10 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-transform duration-200 ease-out cursor-pointer telemoji-drawer-tile"
                    >
                      <Emoji
                        emoji={emoji}
                        size={28}
                        animated={true}
                        inDrawer={true}
                        loading="lazy"
                        className="w-7 h-7 pointer-events-none telemoji-drawer-item"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-3 pb-2 overscroll-contain custom-scrollbar">
          <div className="flex items-center justify-between py-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {normalizedQuery ? 'Search Results' : activePack.name}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
              {filteredStickers.length}
            </span>
          </div>

          {filteredStickers.length > 0 ? (
            <div
              className="grid grid-cols-4 gap-1.5"
              style={{ contentVisibility: 'auto', containIntrinsicSize: '180px' }}
            >
              {filteredStickers.map((sticker) => (
                <StickerTile
                  key={sticker.id}
                  sticker={sticker}
                  onSelect={handleStickerClick}
                />
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching stickers
            </div>
          )}
        </div>
      )}

      {/* WhatsApp Bottom Control Bar */}
      {(isDocked || onSelectSticker || onBackspace) && (
        <div className="h-11 px-3 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-white/80 dark:bg-[#0d1017] shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            title="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors active:scale-95 cursor-pointer"
          >
            {isDocked ? <ChevronDown className="w-4 h-4" /> : <X className="w-4 h-4" />}
          </button>

          {onSelectSticker ? (
            <div
              role="tablist"
              aria-label="Picker mode"
              className="inline-flex items-center p-0.5 rounded-full bg-slate-200/80 dark:bg-white/10"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'emoji'}
                onClick={() => {
                  setMode('emoji');
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  effectiveMode === 'emoji'
                    ? 'bg-white dark:bg-indigo-500 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Smile className="w-3.5 h-3.5" />
                <span>Emoji</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'stickers'}
                onClick={() => {
                  setMode('stickers');
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  effectiveMode === 'stickers'
                    ? 'bg-white dark:bg-indigo-500 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sticker className="w-3.5 h-3.5" />
                <span>Stickers</span>
              </button>
            </div>
          ) : (
            <div className="w-8" aria-hidden="true" />
          )}

          {onBackspace ? (
            <button
              type="button"
              onClick={onBackspace}
              aria-label="Backspace"
              title="Backspace"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors active:scale-90 cursor-pointer"
            >
              <Delete className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-8" aria-hidden="true" />
          )}
        </div>
      )}
    </>
  );

  if (isDocked) {
    return (
      <div className="w-full h-[310px] sm:h-[330px] flex flex-col bg-[#f4f5f7] dark:bg-[#11151c] border-t border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-slate-100 select-none animate-in slide-in-from-bottom-3 duration-200">
        {trayContent}
      </div>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/30"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="fixed inset-x-3 bottom-4 sm:bottom-6 z-50 max-w-sm mx-auto h-[360px] rounded-2xl bg-[#f4f5f7] dark:bg-[#11151c] border border-slate-200/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 select-none animate-in fade-in zoom-in-95 duration-150"
      >
        {trayContent}
      </div>
    </>
  );
};
