import React, { useState, useEffect } from 'react';
import { UserProfile } from '@chatso/shared';
import { convex, api as convexApi } from '../convex.js';
import {
  X,
  Image as ImageIcon,
  FileText,
  Mic,
  Link2,
  Pin,
  Download,
  ExternalLink,
  Phone,
  Video,
  Search,
  Bookmark,
  Mail,
} from 'lucide-react';
import { VoiceNotePlayer } from './VoiceNotePlayer.js';

interface ContextDrawerProps {
  conversationId?: string;
  peer?: UserProfile;
  isSelfVault?: boolean;
  isOpen: boolean;
  initialTab?: 'media' | 'files' | 'voice' | 'links' | 'pinned';
  onClose: () => void;
  onJumpToMessage?: (messageId: string) => void;
  onStartCall?: (video: boolean) => void;
  onOpenSearch?: () => void;
  onOpenWallpaper?: () => void;
  onPreviewImage?: (url: string) => void;
}

const getStatusLabel = (status: UserProfile['status']) => {
  switch (status) {
    case 'ONLINE':
      return { text: 'Online', dot: 'bg-emerald-500', pill: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
    case 'LOW_BATTERY':
      return { text: 'Low Battery', dot: 'bg-amber-400', pill: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
    case 'DEEP_FOCUS':
      return { text: 'Deep Focus', dot: 'bg-purple-500', pill: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' };
    case 'BUSY':
      return { text: 'Busy', dot: 'bg-rose-500', pill: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
    default:
      return { text: 'Offline', dot: 'bg-slate-400', pill: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' };
  }
};

export const ContextDrawer: React.FC<ContextDrawerProps> = ({
  conversationId,
  peer,
  isSelfVault = false,
  isOpen,
  initialTab,
  onClose,
  onJumpToMessage,
  onStartCall,
  onOpenSearch,
  onOpenWallpaper,
  onPreviewImage,
}) => {
  const [activeTab, setActiveTab] = useState<'media' | 'files' | 'voice' | 'links' | 'pinned'>(
    initialTab || 'media'
  );
  const [contextData, setContextData] = useState<{
    media: any[];
    files: any[];
    voice: any[];
    links: any[];
    pinned: any[];
  }>({
    media: [],
    files: [],
    voice: [],
    links: [],
    pinned: [],
  });

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    if (!conversationId) {
      setContextData({ media: [], files: [], voice: [], links: [], pinned: [] });
      return;
    }

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.messages.getConversationContext, {
        conversationId: conversationId as any,
      });

      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (res) {
          setContextData(res);
        }
      });
    } catch (err) {
      console.warn('Context drawer watch query error:', err);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [conversationId, isOpen]);

  if (!isOpen) return null;

  const formatFileSize = (bytes?: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const statusMeta = peer ? getStatusLabel(peer.status) : null;
  const isPeerCallsMuted = Boolean(
    peer && (peer.status === 'LOW_BATTERY' || peer.status === 'DEEP_FOCUS' || peer.allowCalls === false)
  );

  return (
    <div className="fixed inset-y-0 right-0 w-80 md:w-96 dark:bg-[#09090b]/95 bg-white/95 backdrop-blur-xl border-l dark:border-white/10 border-slate-200 shadow-2xl z-40 flex flex-col transition-transform animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="h-16 px-4 border-b dark:border-white/10 border-slate-200 flex items-center justify-between shrink-0">
        <h3 className="text-sm font-semibold dark:text-white text-slate-900">
          {isSelfVault ? 'Personal Vault Info' : 'Contact Info'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Body (Profile Card + Sticky Tabs + Shared Media Content) */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {/* WhatsApp-Style Profile Details Card */}
        {peer && (
          <div className="px-5 py-5 border-b dark:border-white/10 border-slate-200 flex flex-col items-center text-center shrink-0">
            <div className="relative mb-3">
              {isSelfVault ? (
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center font-bold text-white text-2xl shadow-lg">
                  <Bookmark className="w-9 h-9 fill-current" />
                </div>
              ) : peer.avatarUrl ? (
                <button
                  type="button"
                  onClick={() => onPreviewImage?.(peer.avatarUrl!)}
                  title="View profile photo"
                  className="w-20 h-20 rounded-3xl overflow-hidden ring-2 dark:ring-white/15 ring-slate-200 hover:ring-indigo-500/60 transition-all shadow-lg cursor-pointer block"
                >
                  <img
                    src={peer.avatarUrl}
                    alt={peer.displayName}
                    className="w-full h-full object-cover"
                  />
                </button>
              ) : (
                <div className="w-20 h-20 rounded-3xl bg-indigo-600 flex items-center justify-center font-bold text-white text-2xl shadow-lg">
                  {peer.displayName.charAt(0).toUpperCase()}
                </div>
              )}

              {!isSelfVault && statusMeta && (
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 dark:border-[#09090b] border-white ${statusMeta.dot}`}
                />
              )}
            </div>

            <h4 className="text-base font-bold dark:text-white text-slate-900 leading-tight">
              {isSelfVault ? 'My Space (Personal Vault)' : peer.displayName}
            </h4>
            <p className="text-xs dark:text-slate-400 text-slate-500 mt-0.5">
              {isSelfVault ? 'Notes, ideas & cross-device vault' : `@${peer.username}`}
            </p>

            {!isSelfVault && statusMeta && (
              <span
                className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusMeta.pill}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                {statusMeta.text}
              </span>
            )}

            {/* Bio / Contact Detail Rows */}
            {(peer.bio || peer.phoneNumber || peer.email) && (
              <div className="w-full mt-4 space-y-2 text-left">
                {peer.bio && (
                  <div className="p-2.5 rounded-xl dark:bg-white/[0.03] bg-slate-50 border dark:border-white/[0.07] border-slate-200/80">
                    <div className="text-[10px] font-semibold uppercase tracking-wider dark:text-slate-500 text-slate-400 mb-0.5">
                      Quiet Intro
                    </div>
                    <p className="text-xs dark:text-slate-200 text-slate-700 leading-relaxed break-words">
                      {peer.bio}
                    </p>
                  </div>
                )}

                {!isSelfVault && (peer.phoneNumber || peer.email) && (
                  <div className="p-2.5 rounded-xl dark:bg-white/[0.03] bg-slate-50 border dark:border-white/[0.07] border-slate-200/80 space-y-1.5">
                    {peer.phoneNumber && (
                      <div className="flex items-center gap-2 text-xs dark:text-slate-300 text-slate-700">
                        <Phone className="w-3.5 h-3.5 dark:text-slate-400 text-slate-500 shrink-0" />
                        <span className="truncate font-mono text-[11px]">{peer.phoneNumber}</span>
                      </div>
                    )}
                    {peer.email && (
                      <div className="flex items-center gap-2 text-xs dark:text-slate-300 text-slate-700">
                        <Mail className="w-3.5 h-3.5 dark:text-slate-400 text-slate-500 shrink-0" />
                        <span className="truncate text-[11px]">{peer.email}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Compact Quick Action Bar */}
            <div
              className={`w-full mt-4 grid gap-2 ${
                isSelfVault ? 'grid-cols-2' : 'grid-cols-4'
              }`}
            >
              {!isSelfVault && (
                <>
                  <button
                    type="button"
                    disabled={isPeerCallsMuted || !onStartCall}
                    onClick={() => {
                      onClose();
                      onStartCall?.(false);
                    }}
                    title={isPeerCallsMuted ? 'Calls muted during quiet mode' : 'Voice Call'}
                    className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl dark:bg-white/[0.04] dark:hover:bg-white/[0.08] bg-slate-100/80 hover:bg-slate-200/70 border dark:border-white/10 border-slate-200/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Phone className="w-4 h-4 text-emerald-500" />
                    <span className="text-[10px] font-medium dark:text-slate-300 text-slate-700">Audio</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPeerCallsMuted || !onStartCall}
                    onClick={() => {
                      onClose();
                      onStartCall?.(true);
                    }}
                    title={isPeerCallsMuted ? 'Calls muted during quiet mode' : 'Video Call'}
                    className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl dark:bg-white/[0.04] dark:hover:bg-white/[0.08] bg-slate-100/80 hover:bg-slate-200/70 border dark:border-white/10 border-slate-200/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Video className="w-4 h-4 text-indigo-500" />
                    <span className="text-[10px] font-medium dark:text-slate-300 text-slate-700">Video</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSearch?.();
                }}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl dark:bg-white/[0.04] dark:hover:bg-white/[0.08] bg-slate-100/80 hover:bg-slate-200/70 border dark:border-white/10 border-slate-200/80 transition-colors"
              >
                <Search className="w-4 h-4 dark:text-slate-300 text-slate-700" />
                <span className="text-[10px] font-medium dark:text-slate-300 text-slate-700">Search</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWallpaper?.();
                }}
                className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl dark:bg-white/[0.04] dark:hover:bg-white/[0.08] bg-slate-100/80 hover:bg-slate-200/70 border dark:border-white/10 border-slate-200/80 transition-colors"
              >
                <ImageIcon className="w-4 h-4 text-purple-500" />
                <span className="text-[10px] font-medium dark:text-slate-300 text-slate-700">Wallpaper</span>
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="sticky top-0 z-10 flex items-center gap-1 p-2 border-b dark:border-white/5 border-slate-200 dark:bg-[#0e1320]/95 bg-slate-50/95 backdrop-blur-md overflow-x-auto text-xs shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === 'media'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'dark:text-slate-400 text-slate-600 dark:hover:text-slate-200 hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-200/60'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Media ({contextData.media.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('files')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === 'files'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'dark:text-slate-400 text-slate-600 dark:hover:text-slate-200 hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-200/60'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Files ({contextData.files.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('voice')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === 'voice'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'dark:text-slate-400 text-slate-600 dark:hover:text-slate-200 hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-200/60'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Voice ({contextData.voice.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('links')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === 'links'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'dark:text-slate-400 text-slate-600 dark:hover:text-slate-200 hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-200/60'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Links ({contextData.links.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pinned')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            activeTab === 'pinned'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'dark:text-slate-400 text-slate-600 dark:hover:text-slate-200 hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-200/60'
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
          <span>Pinned ({contextData.pinned.length})</span>
        </button>
      </div>

      {/* Content Area */}
      <div className="p-4 space-y-2 flex-1">
        {activeTab === 'media' && (
          contextData.media.length === 0 ? (
            <div className="text-center py-12 dark:text-slate-500 text-slate-400 text-xs">
              No media shared in this conversation yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {contextData.media.map((m) => (
                <a
                  key={m._id}
                  href={m.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="aspect-square rounded-xl overflow-hidden border dark:border-white/10 border-slate-200 hover:border-blue-400/50 transition-all group relative dark:bg-slate-900 bg-slate-100"
                >
                  <img
                    src={m.attachmentUrl}
                    alt={m.attachmentName || 'Media'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </a>
              ))}
            </div>
          )
        )}

        {activeTab === 'files' && (
          contextData.files.length === 0 ? (
            <div className="text-center py-12 dark:text-slate-500 text-slate-400 text-xs">
              No documents shared in this conversation yet.
            </div>
          ) : (
            <div className="space-y-2">
              {contextData.files.map((f) => (
                <a
                  key={f._id}
                  href={f.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  download={f.attachmentName || true}
                  className="flex items-center gap-3 p-2.5 rounded-xl dark:bg-slate-900/60 dark:hover:bg-slate-900 bg-slate-50 hover:bg-slate-100 border dark:border-white/10 border-slate-200 transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-500 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold dark:text-white text-slate-900 truncate">
                      {f.attachmentName || 'Shared File'}
                    </p>
                    <p className="text-[10px] dark:text-slate-400 text-slate-500 tabular-numbers">
                      {formatFileSize(f.attachmentSize)}
                    </p>
                  </div>
                  <Download className="w-4 h-4 dark:text-slate-400 text-slate-500 shrink-0" />
                </a>
              ))}
            </div>
          )
        )}

        {activeTab === 'voice' && (
          contextData.voice.length === 0 ? (
            <div className="text-center py-12 dark:text-slate-500 text-slate-400 text-xs">
              No voice notes recorded yet.
            </div>
          ) : (
            <div className="space-y-2">
              {contextData.voice.map((v) => (
                <div key={v._id} className="p-2 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/10 border-slate-200">
                  <VoiceNotePlayer
                    audioUrl={v.attachmentUrl}
                    duration={v.voiceDuration}
                  />
                  <div className="text-[10px] dark:text-slate-400 text-slate-500 mt-1 pl-1">
                    {new Date(v.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'links' && (
          contextData.links.length === 0 ? (
            <div className="text-center py-12 dark:text-slate-500 text-slate-400 text-xs">
              No links detected in messages.
            </div>
          ) : (
            <div className="space-y-2">
              {contextData.links.map((l, idx) => (
                <a
                  key={idx}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 p-2.5 rounded-xl dark:bg-slate-900/60 dark:hover:bg-slate-900 bg-slate-50 hover:bg-slate-100 border dark:border-white/10 border-slate-200 transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-500 flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-blue-600 dark:text-sky-400 truncate group-hover:underline">
                      {l.url}
                    </p>
                    <p className="text-[10px] dark:text-slate-500 text-slate-400">
                      {new Date(l.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <ExternalLink className="w-4 h-4 dark:text-slate-400 text-slate-500 shrink-0" />
                </a>
              ))}
            </div>
          )
        )}

        {activeTab === 'pinned' && (
          contextData.pinned.length === 0 ? (
            <div className="text-center py-12 dark:text-slate-500 text-slate-400 text-xs">
              No messages pinned in this chat.
            </div>
          ) : (
            <div className="space-y-2">
              {contextData.pinned.map((p) => (
                <div
                  key={p._id}
                  onClick={() => onJumpToMessage?.(p._id)}
                  className="p-3 rounded-xl dark:bg-slate-900/60 dark:hover:bg-slate-900 bg-slate-50 hover:bg-slate-100 border dark:border-white/10 border-slate-200 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-500 font-semibold mb-1">
                    <Pin className="w-3 h-3" />
                    <span>Pinned Message</span>
                  </div>
                  <p className="text-xs dark:text-slate-200 text-slate-800 line-clamp-3">{p.content}</p>
                  <span className="text-[10px] dark:text-slate-500 text-slate-400 mt-1 block">
                    {new Date(p.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )
        )}
      </div>
      </div>
    </div>
  );
};
