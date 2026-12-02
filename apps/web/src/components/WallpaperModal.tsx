import React, { useState, useEffect, useRef } from 'react';
import { MAX_FILE_SIZE_BYTES } from '@chatso/shared';
import {
  X,
  Upload,
  Check,
  AlertCircle,
  Image as ImageIcon,
  SunMedium,
  Droplets,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useWallpaper, WallpaperConfig } from '../hooks/useWallpaper.js';
import { ChatWallpaperLayer } from './ChatWallpaperLayer.js';
import { uploadFileDirectly } from '../services/uploader.js';

export interface WallpaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatKey?: string;
  chatName?: string;
}

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  isOpen,
  onClose,
  chatKey,
  chatName,
}) => {
  const {
    globalWallpaper,
    getChatWallpaper,
    hasChatOverride,
    setGlobalWallpaper,
    setChatWallpaper,
    presets,
  } = useWallpaper();

  const [scope, setScope] = useState<'chat' | 'global'>(chatKey ? 'chat' : 'global');
  const [draft, setDraft] = useState<WallpaperConfig | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const initialScope = chatKey ? 'chat' : 'global';
    setScope(initialScope);
    const initialConfig =
      initialScope === 'chat' && chatKey ? getChatWallpaper(chatKey) : globalWallpaper;
    setDraft(initialConfig ? { ...initialConfig } : null);
    setErrorMessage(null);
    setSuccessMessage(null);
  }, [isOpen, chatKey]);

  if (!isOpen) return null;

  const handleScopeSwitch = (nextScope: 'chat' | 'global') => {
    if (nextScope === scope) return;
    setScope(nextScope);
    const nextConfig =
      nextScope === 'chat' && chatKey ? getChatWallpaper(chatKey) : globalWallpaper;
    setDraft(nextConfig ? { ...nextConfig } : null);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (PNG, JPG, WebP, GIF).');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMessage('Image exceeds the 50MB size limit.');
      return;
    }

    setIsUploading(true);
    setErrorMessage(null);

    try {
      const res = await uploadFileDirectly(file);
      setDraft({
        type: 'custom',
        value: res.publicUrl,
        dimming: 25,
        blur: 0,
      });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to upload wallpaper image.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSelectPreset = (presetId: string) => {
    setErrorMessage(null);
    setDraft((prev) => ({
      type: 'preset',
      value: presetId,
      dimming: prev?.type === 'preset' ? prev.dimming : 0,
      blur: prev?.type === 'preset' ? prev.blur : 0,
    }));
  };

  const handleSelectDefault = () => {
    setErrorMessage(null);
    setDraft(null);
  };

  const handleApply = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      if (scope === 'chat' && chatKey) {
        await setChatWallpaper(chatKey, draft);
        setSuccessMessage(
          draft ? `Updated wallpaper for ${chatName || 'this chat'}!` : 'Cleared chat wallpaper!'
        );
      } else {
        await setGlobalWallpaper(draft);
        setSuccessMessage('Updated global chat wallpaper!');
      }
      setTimeout(() => {
        onClose();
      }, 550);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save wallpaper.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveOverride = async () => {
    if (!chatKey) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await setChatWallpaper(chatKey, null);
      setDraft(globalWallpaper ? { ...globalWallpaper } : null);
      setSuccessMessage('Reverted to global wallpaper!');
      setTimeout(() => {
        onClose();
      }, 550);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to reset chat wallpaper.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefault = async () => {
    if (scope === 'global') {
      setIsSaving(true);
      setErrorMessage(null);
      try {
        await setGlobalWallpaper(null);
        setDraft(null);
        setSuccessMessage('Reset global wallpaper to default theme!');
        setTimeout(() => {
          onClose();
        }, 550);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to reset wallpaper.');
      } finally {
        setIsSaving(false);
      }
    } else {
      setDraft(null);
      setErrorMessage(null);
    }
  };

  const isEditingChatWithOverride = scope === 'chat' && Boolean(chatKey) && hasChatOverride(chatKey);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md overflow-y-auto overflow-x-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div className="min-h-full w-full flex flex-col items-center justify-start p-4 py-8 sm:py-12">
        <div className="w-full max-w-lg my-auto rounded-2xl p-6 dark:glass-panel bg-white text-slate-900 dark:text-white border dark:border-white/10 border-slate-200 shadow-2xl relative space-y-5 transition-colors">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close wallpaper settings"
            className="absolute top-4 right-4 p-2 rounded-xl dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="pr-8">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-indigo-500" />
              <h2 className="text-lg font-bold dark:text-white text-slate-900">
                {chatKey ? 'Chat Wallpaper' : 'Global Chat Wallpaper'}
              </h2>
            </div>
            <p className="text-xs dark:text-slate-400 text-slate-500 mt-0.5">
              {chatKey && scope === 'chat'
                ? `Customize the canvas for ${chatName || 'this conversation'}`
                : 'Applies across all chats without a custom override'}
            </p>
          </div>

          {/* Scope Toggle */}
          {chatKey && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl dark:bg-slate-900/70 bg-slate-100 border dark:border-white/10 border-slate-200">
              <button
                type="button"
                onClick={() => handleScopeSwitch('chat')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all truncate ${
                  scope === 'chat'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'dark:text-slate-400 text-slate-600 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                This Chat{chatName ? ` (${chatName})` : ''}
              </button>
              <button
                type="button"
                onClick={() => handleScopeSwitch('global')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                  scope === 'global'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'dark:text-slate-400 text-slate-600 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All Chats (Global)
              </button>
            </div>
          )}

          {/* Feedback Alerts */}
          {errorMessage && (
            <div className="p-3 rounded-xl dark:bg-red-500/10 bg-red-50 border dark:border-red-500/20 border-red-200 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-xl dark:bg-emerald-500/10 bg-emerald-50 border dark:border-emerald-500/20 border-emerald-200 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Live Mini Chat Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium dark:text-slate-300 text-slate-700">
                Live Preview
              </span>
              {draft?.type === 'custom' && (
                <span className="text-[10px] font-medium text-indigo-500 dark:text-indigo-400">
                  Custom Photo
                </span>
              )}
            </div>
            <div className="h-40 rounded-2xl relative overflow-hidden border dark:border-white/10 border-slate-200 dark:bg-zinc-950 bg-slate-100 shadow-inner">
              <ChatWallpaperLayer wallpaper={draft} />
              <div className="relative z-10 h-full flex flex-col justify-center gap-2.5 p-3.5">
                <div className="max-w-[78%] self-start rounded-2xl rounded-bl-sm px-3 py-2 text-xs bg-white/95 dark:bg-zinc-900/90 text-slate-900 dark:text-zinc-100 shadow-sm border border-black/5 dark:border-white/10">
                  <p className="leading-snug">Quiet space, zero noise. How does this look?</p>
                  <span className="block text-[9px] text-slate-400 dark:text-zinc-400 mt-0.5 text-right tabular-numbers">
                    10:42
                  </span>
                </div>
                <div className="max-w-[78%] self-end rounded-2xl rounded-br-sm px-3 py-2 text-xs bg-indigo-600 text-white shadow-sm">
                  <p className="leading-snug">Super crisp and easy on the eyes.</p>
                  <span className="block text-[9px] text-indigo-100/80 mt-0.5 text-right tabular-numbers">
                    10:43 ✓✓
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Custom Image Upload */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleUploadClick}
              disabled={isUploading || isSaving}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed dark:border-white/20 border-slate-300 dark:bg-slate-900/40 bg-slate-50 hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-indigo-500/5 text-xs font-semibold dark:text-slate-200 text-slate-700 transition-all disabled:opacity-60"
            >
              {isUploading ? (
                <>
                  <div className="w-4 h-4 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
                  <span>Uploading photo...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-indigo-500" />
                  <span>Upload Custom Photo (max 50MB)</span>
                </>
              )}
            </button>
          </div>

          {/* Curated Presets Grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium dark:text-slate-300 text-slate-700">
                Curated Wallpapers
              </label>
              <span className="text-[10px] dark:text-slate-400 text-slate-500">
                Instant &amp; zero latency
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 max-h-52 overflow-y-auto p-0.5 pr-1">
              {/* Default Theme Tile */}
              <button
                type="button"
                onClick={handleSelectDefault}
                className={`group relative h-20 rounded-xl overflow-hidden border text-left transition-all ${
                  draft === null
                    ? 'ring-2 ring-indigo-500 border-indigo-500 shadow-sm'
                    : 'dark:border-white/10 border-slate-200 hover:border-indigo-400/60'
                }`}
              >
                <div className="absolute inset-0 dark:bg-zinc-900 bg-slate-100 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 dark:text-zinc-500 text-slate-400" />
                </div>
                {draft === null && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/75 via-black/40 to-transparent">
                  <span className="block text-[10px] font-medium text-white truncate">
                    Default Theme
                  </span>
                </div>
              </button>

              {presets.map((preset) => {
                const isSelected = draft?.type === 'preset' && draft.value === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`group relative h-20 rounded-xl overflow-hidden border text-left transition-all ${
                      isSelected
                        ? 'ring-2 ring-indigo-500 border-indigo-500 shadow-sm'
                        : 'dark:border-white/10 border-slate-200 hover:border-indigo-400/60'
                    }`}
                  >
                    <div className="absolute inset-0" style={preset.previewStyle} />
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/75 via-black/40 to-transparent">
                      <span className="block text-[10px] font-medium text-white truncate">
                        {preset.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Readability Controls */}
          {draft && (
            <div className="p-3.5 rounded-xl dark:bg-slate-900/50 bg-slate-50 border dark:border-white/10 border-slate-200 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 font-medium dark:text-slate-300 text-slate-700">
                    <SunMedium className="w-3.5 h-3.5 text-amber-500" />
                    Dimming
                  </span>
                  <span className="text-[11px] font-mono tabular-numbers dark:text-slate-400 text-slate-500">
                    {draft.dimming}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={1}
                  value={draft.dimming}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, dimming: Number(e.target.value) } : prev
                    )
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 font-medium dark:text-slate-300 text-slate-700">
                    <Droplets className="w-3.5 h-3.5 text-sky-500" />
                    Background Blur
                  </span>
                  <span className="text-[11px] font-mono tabular-numbers dark:text-slate-400 text-slate-500">
                    {draft.blur}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={draft.blur}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, blur: Number(e.target.value) } : prev
                    )
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-3 pt-1">
            {isEditingChatWithOverride ? (
              <button
                type="button"
                onClick={handleRemoveOverride}
                disabled={isSaving || isUploading}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border dark:border-white/10 border-slate-200 dark:bg-slate-900/50 bg-slate-100 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold dark:text-slate-300 text-slate-700 transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Use Global Default</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetDefault}
                disabled={isSaving || isUploading || (scope === 'global' && !globalWallpaper && !draft) || (scope === 'chat' && !draft)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border dark:border-white/10 border-slate-200 dark:bg-slate-900/50 bg-slate-100 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold dark:text-slate-300 text-slate-700 transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleApply}
              disabled={isSaving || isUploading}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>{scope === 'chat' && chatKey ? 'Apply to This Chat' : 'Apply to All Chats'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
