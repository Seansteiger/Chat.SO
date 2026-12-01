import React, { useState, useRef, useEffect, useMemo } from 'react';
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
import { Search, X, Smile, Sticker, Clock } from 'lucide-react';

interface EmojiPickerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: StickerItem) => void;
  title?: string;
}

interface StickerTileProps {
  sticker: StickerItem;
  onSelect: (sticker: StickerItem) => void;
}

const StickerTile: React.FC<StickerTileProps> = ({ sticker, onSelect }) => {
  const [srcStage, setSrcStage] = useState<'primary' | 'fallback' | 'emoji'>('primary');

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
      className="w-16 h-16 rounded-xl hover:bg-white/10 hover:scale-110 active:scale-95 transition-transform duration-150 flex items-center justify-center p-1 cursor-pointer mx-auto"
    >
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={sticker.label}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => {
            setSrcStage((prev) =>
              prev === 'primary' && sticker.fallbackUrl ? 'fallback' : 'emoji'
            );
          }}
          className="w-full h-full object-contain pointer-events-none drop-shadow-sm"
        />
      ) : (
        <span className="text-4xl leading-none select-none">{sticker.emoji}</span>
      )}
    </button>
  );
};

export const EmojiPickerDrawer: React.FC<EmojiPickerDrawerProps> = ({
  isOpen,
  onClose,
  onSelectEmoji,
  onSelectSticker,
  title = 'Reactions & Emojis',
}) => {
  const [mode, setMode] = useState<'emoji' | 'stickers'>('emoji');
  const [activeTab, setActiveTab] = useState('reactions');
  const [searchQuery, setSearchQuery] = useState('');
  const [recentStickers, setRecentStickers] = useState<StickerItem[]>(() => getRecentStickers());
  const [activePackId, setActivePackId] = useState<string>(() =>
    getRecentStickers().length > 0 ? 'recent' : DEFAULT_STICKER_PACKS[0].id
  );
  const drawerRef = useRef<HTMLDivElement>(null);

  const effectiveMode = onSelectSticker ? mode : 'emoji';

  // Sync recent stickers whenever the drawer opens
  useEffect(() => {
    if (!isOpen) return;
    const latestRecents = getRecentStickers();
    setRecentStickers(latestRecents);
    if (activePackId === 'recent' && latestRecents.length === 0) {
      setActivePackId(DEFAULT_STICKER_PACKS[0].id);
    }
  }, [isOpen]);

  // Close on Escape or click outside
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const allAvailableEmojis = useMemo(() => Object.keys(EMOJI_HEX_MAP), []);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredEmojis = useMemo(() => {
    if (!normalizedQuery) {
      return (
        EMOJI_PICKER_CATEGORIES.find((c) => c.id === activeTab)?.emojis || allAvailableEmojis
      );
    }
    return allAvailableEmojis.filter((emoji) => {
      if (emoji.toLowerCase().includes(normalizedQuery)) return true;
      const keywords = EMOJI_KEYWORDS[emoji];
      return keywords ? keywords.toLowerCase().includes(normalizedQuery) : false;
    });
  }, [normalizedQuery, activeTab, allAvailableEmojis]);

  const activePack = useMemo(() => {
    if (activePackId === 'recent' && recentStickers.length > 0) {
      return { id: 'recent', name: 'Recently Used', stickers: recentStickers };
    }
    return (
      DEFAULT_STICKER_PACKS.find((p) => p.id === activePackId) || DEFAULT_STICKER_PACKS[0]
    );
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

  if (!isOpen) return null;

  const handleStickerClick = (sticker: StickerItem) => {
    if (!onSelectSticker) return;
    setRecentStickers(addRecentSticker(sticker));
    onSelectSticker(sticker);
    onClose();
  };

  return (
    <div
      ref={drawerRef}
      className="absolute bottom-full mb-3 left-2 sm:left-4 z-50 w-76 sm:w-84 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-slate-900/95 dark:bg-[#0f172a]/95 backdrop-blur-2xl border border-white/20 shadow-[0_20px_60px_rgba(0,0,0,0.6)] ring-1 ring-white/10 p-3.5 animate-in fade-in zoom-in-95 duration-150 text-white select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10">
        {onSelectSticker ? (
          <div
            role="tablist"
            aria-label="Picker mode"
            className="inline-flex items-center p-0.5 rounded-xl bg-black/40 border border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'emoji'}
              onClick={() => {
                setMode('emoji');
                setSearchQuery('');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[10px] text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                effectiveMode === 'emoji'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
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
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[10px] text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                effectiveMode === 'stickers'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sticker className="w-3.5 h-3.5" />
              <span>Stickers</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <Smile className="w-4 h-4 text-sky-400" />
            <span className="text-xs font-semibold tracking-wide text-slate-200">{title}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close picker"
          className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors active:scale-95 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Search Input */}
      <div className="relative mb-2.5">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={effectiveMode === 'stickers' ? 'Search stickers...' : 'Filter emojis...'}
          className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {effectiveMode === 'emoji' ? (
        <>
          {/* Category Tabs */}
          {!normalizedQuery && (
            <div className="flex items-center gap-1 pb-2 mb-2 border-b border-white/10 overflow-x-auto no-scrollbar">
              {EMOJI_PICKER_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 active:scale-[0.98] cursor-pointer ${
                    activeTab === cat.id
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {/* Emoji Grid */}
          {filteredEmojis.length > 0 ? (
            <div className="grid grid-cols-7 sm:grid-cols-8 gap-1.5 max-h-52 overflow-y-auto pr-1 custom-scrollbar">
              {filteredEmojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onSelectEmoji(emoji)}
                  title={EMOJI_KEYWORDS[emoji] ? `${emoji} ${EMOJI_KEYWORDS[emoji].split(' ')[0]}` : emoji}
                  className="w-8 h-8 rounded-lg hover:bg-white/15 active:scale-90 hover:scale-125 transition-transform duration-150 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Emoji
                    emoji={emoji}
                    size={26}
                    animated={true}
                    className="w-6 h-6 pointer-events-none drop-shadow-sm"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              No matching emojis
            </div>
          )}
        </>
      ) : (
        <>
          {/* Telegram-style Pack Strip */}
          {!normalizedQuery && (
            <div className="flex items-center gap-1.5 pb-2 mb-2 border-b border-white/10 overflow-x-auto no-scrollbar">
              {recentStickers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActivePackId('recent')}
                  title="Recently Used"
                  aria-label="Recently Used Stickers"
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150 active:scale-95 cursor-pointer ${
                    activePackId === 'recent'
                      ? 'bg-sky-500/20 ring-2 ring-sky-400 text-sky-300'
                      : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <Clock className="w-4 h-4" />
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
                    className={`w-9 h-9 rounded-xl p-1 flex items-center justify-center shrink-0 transition-all duration-150 active:scale-95 cursor-pointer ${
                      isActive
                        ? 'bg-sky-500/20 ring-2 ring-sky-400'
                        : 'bg-white/5 hover:bg-white/10 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={pack.iconUrl}
                      alt={pack.name}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Pack Header */}
          <div className="flex items-center justify-between px-0.5 mb-2">
            <span className="text-[11px] font-semibold text-slate-300 tracking-wide">
              {normalizedQuery ? 'Search Results' : activePack.name}
            </span>
            <span className="text-[10px] text-slate-500 tabular-nums">
              {filteredStickers.length}
            </span>
          </div>

          {/* 4-Column Animated WebP Sticker Grid */}
          {filteredStickers.length > 0 ? (
            <div className="grid grid-cols-4 gap-1.5 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
              {filteredStickers.map((sticker) => (
                <StickerTile
                  key={sticker.id}
                  sticker={sticker}
                  onSelect={handleStickerClick}
                />
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              No matching stickers
            </div>
          )}
        </>
      )}
    </div>
  );
};
