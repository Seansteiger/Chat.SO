import React, { useEffect, useRef } from 'react';
import { Bookmark, Copy, Edit2, Pin, Plus, Reply, Trash2 } from 'lucide-react';
import { Emoji } from './Emoji.js';

interface MessageActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  messagePreview: string;
  senderLabel?: string;
  reactions: string[];
  onReact: (emoji: string) => void;
  onOpenMoreEmojis: () => void;
  onReply: () => void;
  onCopy?: () => void;
  onBookmark?: () => void;
  onPin?: () => void;
  isPinned?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}

export const MessageActionSheet: React.FC<MessageActionSheetProps> = ({
  isOpen,
  onClose,
  messagePreview,
  senderLabel,
  reactions,
  onReact,
  onOpenMoreEmojis,
  onReply,
  onCopy,
  onBookmark,
  onPin,
  isPinned = false,
  onEdit,
  onDelete,
}) => {
  const openedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    openedAtRef.current = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    // Guard against immediate synthetic click when finger lifts after long-press
    if (Date.now() - openedAtRef.current < 260) return;
    onClose();
  };

  const suppressContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Message actions"
      onClick={handleBackdropClick}
      onContextMenu={suppressContextMenu}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onContextMenu={suppressContextMenu}
        className="w-full max-w-xs space-y-2.5 animate-in zoom-in-95 fade-in duration-150"
      >
        {/* 1. Glassy Reaction Pill */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-2.5 py-2 rounded-full bg-slate-900/90 dark:bg-[#121215]/95 backdrop-blur-2xl border border-white/15 shadow-2xl">
          {reactions.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                onReact(emoji);
                onClose();
              }}
              aria-label={`React with ${emoji}`}
              className="w-9 h-9 rounded-full hover:bg-white/15 active:scale-90 hover:scale-115 transition-all duration-150 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Emoji emoji={emoji} size={24} animated={true} className="w-6 h-6 pointer-events-none drop-shadow-sm" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMoreEmojis();
            }}
            aria-label="More reactions"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 active:scale-90 text-slate-200 hover:text-white transition-all duration-150 flex items-center justify-center shrink-0 cursor-pointer ml-auto"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* 2. Message Preview Card */}
        <div className="px-4 py-3 rounded-2xl dark:bg-[#18181b]/90 bg-white/95 backdrop-blur-2xl border dark:border-white/10 border-slate-200/90 shadow-lg">
          {senderLabel && (
            <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 mb-0.5 truncate">
              {senderLabel}
            </p>
          )}
          <p className="text-xs dark:text-slate-200 text-slate-700 line-clamp-2 break-words leading-relaxed">
            {messagePreview}
          </p>
        </div>

        {/* 3. Action List Card */}
        <div className="rounded-2xl dark:bg-[#18181b]/95 bg-white/95 backdrop-blur-2xl border dark:border-white/10 border-slate-200/90 shadow-2xl overflow-hidden divide-y dark:divide-white/[0.06] divide-slate-200/70">
          <button
            type="button"
            onClick={() => {
              onClose();
              onReply();
            }}
            className="w-full py-3 px-4 flex items-center justify-between text-sm font-medium dark:text-slate-100 text-slate-800 dark:hover:bg-white/5 hover:bg-slate-100/80 active:bg-slate-200/70 dark:active:bg-white/10 transition-colors cursor-pointer"
          >
            <span>Reply</span>
            <Reply className="w-4 h-4 dark:text-slate-400 text-slate-500" />
          </button>

          {onCopy && (
            <button
              type="button"
              onClick={() => {
                onCopy();
                onClose();
              }}
              className="w-full py-3 px-4 flex items-center justify-between text-sm font-medium dark:text-slate-100 text-slate-800 dark:hover:bg-white/5 hover:bg-slate-100/80 active:bg-slate-200/70 dark:active:bg-white/10 transition-colors cursor-pointer"
            >
              <span>Copy Text</span>
              <Copy className="w-4 h-4 dark:text-slate-400 text-slate-500" />
            </button>
          )}

          {onBookmark && (
            <button
              type="button"
              onClick={() => {
                onBookmark();
                onClose();
              }}
              className="w-full py-3 px-4 flex items-center justify-between text-sm font-medium dark:text-slate-100 text-slate-800 dark:hover:bg-white/5 hover:bg-slate-100/80 active:bg-slate-200/70 dark:active:bg-white/10 transition-colors cursor-pointer"
            >
              <span>Save to Vault</span>
              <Bookmark className="w-4 h-4 dark:text-slate-400 text-slate-500" />
            </button>
          )}

          {onPin && (
            <button
              type="button"
              onClick={() => {
                onPin();
                onClose();
              }}
              className="w-full py-3 px-4 flex items-center justify-between text-sm font-medium dark:text-slate-100 text-slate-800 dark:hover:bg-white/5 hover:bg-slate-100/80 active:bg-slate-200/70 dark:active:bg-white/10 transition-colors cursor-pointer"
            >
              <span>{isPinned ? 'Unpin' : 'Pin'}</span>
              <Pin className="w-4 h-4 dark:text-slate-400 text-slate-500" />
            </button>
          )}

          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit();
              }}
              className="w-full py-3 px-4 flex items-center justify-between text-sm font-medium dark:text-slate-100 text-slate-800 dark:hover:bg-white/5 hover:bg-slate-100/80 active:bg-slate-200/70 dark:active:bg-white/10 transition-colors cursor-pointer"
            >
              <span>Edit Message</span>
              <Edit2 className="w-4 h-4 dark:text-slate-400 text-slate-500" />
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="w-full py-3 px-4 flex items-center justify-between text-sm font-medium text-rose-500 dark:hover:bg-rose-500/10 hover:bg-rose-50 active:bg-rose-100 dark:active:bg-rose-500/15 transition-colors cursor-pointer"
            >
              <span>Delete Message</span>
              <Trash2 className="w-4 h-4 text-rose-500" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
