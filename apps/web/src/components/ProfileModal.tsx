import React, { useState, useRef, useEffect } from 'react';
import { UserStatus, MAX_FILE_SIZE_BYTES } from '@chatso/shared';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../hooks/useTheme.js';
import { uploadFileDirectly } from '../services/uploader.js';
import { convex, api as convexApi } from '../convex.js';
import {
  X,
  Camera,
  LogOut,
  Check,
  AlertCircle,
  Phone,
  Shield,
  Laptop,
  Smartphone,
  Trash2,
  EyeOff,
  Keyboard,
  PhoneOff,
  Smile,
  Bell,
  Crop,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';
import { useEmojiSet } from '../hooks/useEmojiSet.js';
import { Emoji } from './Emoji.js';
import { NotificationService } from '../services/notifications.js';
import { AvatarEditorModal } from './AvatarEditorModal.js';
import { WallpaperModal } from './WallpaperModal.js';
import { useWallpaper } from '../hooks/useWallpaper.js';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose }) => {
  const { user, updateProfile, logout } = useAuth();
  const { theme, setTheme, themesList, themeMeta } = useTheme();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [status, setStatus] = useState<UserStatus>((user?.status as UserStatus) || 'ONLINE');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl || null);

  // Privacy toggles
  const [sendReadReceipts, setSendReadReceipts] = useState(user?.sendReadReceipts !== false);
  const [sendTypingIndicators, setSendTypingIndicators] = useState(user?.sendTypingIndicators !== false);
  const [allowCalls, setAllowCalls] = useState(user?.allowCalls !== false);

  // Active sessions
  const [activeSessions, setActiveSessions] = useState<any[]>([]);

  // Emoji preferences
  const { setId, currentSet, changeSet, availableSets } = useEmojiSet();

  // Global wallpaper preferences
  const { globalWallpaper, getPresetById } = useWallpaper();
  const [isWallpaperModalOpen, setIsWallpaperModalOpen] = useState(false);

  // Avatar editor modal state
  const [editorImageSrc, setEditorImageSrc] = useState<string | null>(null);
  const [isAvatarEditorOpen, setIsAvatarEditorOpen] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const revokePendingObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  // Sync all form fields whenever modal opens or user profile updates
  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(user.displayName || '');
      setPhoneNumber(user.phoneNumber || '');
      setBio(user.bio || '');
      setStatus((user.status as UserStatus) || 'ONLINE');
      setAvatarUrl(user.avatarUrl || null);
      setSendReadReceipts(user.sendReadReceipts !== false);
      setSendTypingIndicators(user.sendTypingIndicators !== false);
      setAllowCalls(user.allowCalls !== false);
      setErrorMessage(null);
      setSuccessMessage(null);
    }
    if (!isOpen) {
      setIsAvatarEditorOpen(false);
      setEditorImageSrc(null);
      setIsWallpaperModalOpen(false);
      revokePendingObjectUrl();
    }
  }, [isOpen, user]);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      revokePendingObjectUrl();
    };
  }, []);

  // Watch active sessions
  useEffect(() => {
    if (!isOpen || !user?.id) return;
    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.users.listActiveSessions, {
        userId: user.id as any,
      });
      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (Array.isArray(res)) setActiveSessions(res);
      });
    } catch (err) {
      console.warn('Sessions watch error:', err);
    }
    return () => {
      if (unsub) unsub();
    };
  }, [isOpen, user?.id]);

  if (!isOpen) return null;

  const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (PNG, JPG, WebP, etc.).');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMessage('Avatar image exceeds 50MB limit.');
      return;
    }

    setErrorMessage(null);
    revokePendingObjectUrl();
    const objUrl = URL.createObjectURL(file);
    objectUrlRef.current = objUrl;
    setEditorImageSrc(objUrl);
    setIsAvatarEditorOpen(true);
  };

  const handleCloseAvatarEditor = () => {
    setIsAvatarEditorOpen(false);
    setEditorImageSrc(null);
    revokePendingObjectUrl();
  };

  const handleAvatarEditorSave = async (croppedFile: File) => {
    setIsUploading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await uploadFileDirectly(croppedFile);
      setAvatarUrl(res.publicUrl);
      await updateProfile({ avatarUrl: res.publicUrl });
      handleCloseAvatarEditor();
      setSuccessMessage('Profile picture updated!');
    } catch (err: any) {
      setErrorMessage(err.message || 'Avatar upload failed');
      throw err;
    } finally {
      setIsUploading(false);
    }
  };

  const handleEditCurrentAvatar = () => {
    if (!avatarUrl) return;
    setErrorMessage(null);
    revokePendingObjectUrl();
    setEditorImageSrc(avatarUrl);
    setIsAvatarEditorOpen(true);
  };

  const handleRemoveAvatar = async () => {
    if (!avatarUrl || isUploading) return;
    setIsUploading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      setAvatarUrl(null);
      await updateProfile({ avatarUrl: null });
      setSuccessMessage('Profile picture removed.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to remove profile picture');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await (convex as any).mutation(convexApi.users.revokeSession, {
        sessionId: sessionId as any,
      });
    } catch (err) {
      console.error('Failed to revoke session:', err);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await updateProfile({
        displayName: displayName.trim(),
        avatarUrl,
        status,
        phoneNumber: phoneNumber.trim() || null,
        bio: bio.trim(),
        sendReadReceipts,
        sendTypingIndicators,
        allowCalls,
      } as any);
      setSuccessMessage('Profile and privacy preferences updated!');
      setTimeout(() => {
        onClose();
      }, 800);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update profile');
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md overflow-y-auto overflow-x-hidden">
      <div className="min-h-full w-full flex flex-col items-center justify-start p-4 py-8 sm:py-12">
        <div className="w-full max-w-lg my-auto rounded-2xl p-6 dark:glass-panel bg-white text-slate-900 dark:text-white border dark:border-white/10 border-slate-200 shadow-2xl relative space-y-5 transition-colors">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div>
            <h2 className="text-lg font-bold dark:text-white text-slate-900">Profile & Quiet Settings</h2>
            <p className="text-xs dark:text-slate-400 text-slate-500">Configure your introvert boundaries and active devices</p>
          </div>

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

          <form onSubmit={handleSave} className="space-y-4">
            {/* Visual Appearance & Theme Selection (All 10 Visual Themes) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium dark:text-slate-300 text-slate-700">
                  Visual Theme ({themeMeta.number}. {themeMeta.name})
                </label>
                <span className="text-[10px] text-indigo-500 font-semibold font-mono">
                  {themeMeta.isDark ? 'Dark Mode' : 'Light Mode'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {themesList.map((t) => {
                  const isActive = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-semibold transition-all text-left ${
                        isActive
                          ? 'ring-2 ring-indigo-500 border-indigo-500 bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 shadow-sm'
                          : 'dark:bg-slate-900/40 bg-slate-100 dark:border-white/10 border-slate-200 dark:text-slate-400 text-slate-600 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs ring-1 ring-black/10"
                        style={{ background: t.previewAccent }}
                      />
                      <span className="truncate text-[11px] font-medium">
                        {t.number}. {t.name.replace(/^\d+\.\s*/, '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Global Chat Wallpaper Card */}
            {(() => {
              const preset =
                globalWallpaper?.type === 'preset' ? getPresetById(globalWallpaper.value) : null;
              const presetAny = preset as any;
              const presetBg =
                presetAny?.background ||
                presetAny?.gradient ||
                presetAny?.css ||
                presetAny?.preview ||
                null;
              const isCustom = globalWallpaper?.type === 'custom' && Boolean(globalWallpaper.value);
              const isDefaultTheme =
                !globalWallpaper ||
                (globalWallpaper.type === 'preset' &&
                  (globalWallpaper.value === 'default' || !presetBg));
              const wallpaperLabel = isCustom
                ? 'Custom Photo'
                : isDefaultTheme
                  ? 'Default Theme'
                  : presetAny?.name || presetAny?.label || 'Preset Wallpaper';

              return (
                <div className="p-3.5 rounded-xl dark:bg-slate-900/70 bg-slate-50 border dark:border-white/10 border-slate-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border dark:border-white/15 border-slate-300 shadow-xs bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
                      {isCustom ? (
                        <img
                          src={globalWallpaper.value}
                          alt="Chat wallpaper preview"
                          className="w-full h-full object-cover"
                          style={{
                            filter: globalWallpaper.blur
                              ? `blur(${Math.min(4, globalWallpaper.blur * 0.25)}px)`
                              : undefined,
                          }}
                        />
                      ) : presetBg ? (
                        <div className="w-full h-full" style={{ background: presetBg }} />
                      ) : (
                        <Sparkles className="w-4 h-4 text-indigo-500" />
                      )}
                      {globalWallpaper && globalWallpaper.dimming > 0 && !isDefaultTheme && (
                        <div
                          className="absolute inset-0 bg-black pointer-events-none"
                          style={{ opacity: Math.min(0.75, globalWallpaper.dimming / 100) }}
                        />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold dark:text-white text-slate-900">
                        <ImageIcon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span>Chat Wallpaper</span>
                      </div>
                      <p className="text-[11px] dark:text-slate-400 text-slate-500 truncate">
                        {wallpaperLabel}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsWallpaperModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors shadow-xs shrink-0"
                  >
                    Customize
                  </button>
                </div>
              );
            })()}

            {/* Mobile-Friendly Profile Picture Section */}
            <div className="flex flex-col items-center justify-center mb-2">
              <div className="relative">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Avatar"
                    className="w-20 h-20 rounded-2xl object-cover border-2 dark:border-white/20 border-slate-300 shadow-lg"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-2xl text-white shadow-lg">
                    {displayName?.charAt(0).toUpperCase() || 'U'}
                  </div>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarFileSelect}
                  accept="image/*"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  title="Change profile photo"
                  aria-label="Change profile photo"
                  className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-lg border-2 border-white dark:border-slate-900 transition-colors disabled:opacity-60"
                >
                  {isUploading ? (
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full dark:bg-white/10 bg-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 dark:text-slate-200 text-slate-700 text-[11px] font-semibold transition-colors disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Change Photo</span>
                </button>

                {avatarUrl && (
                  <>
                    <button
                      type="button"
                      onClick={handleEditCurrentAvatar}
                      disabled={isUploading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full dark:bg-indigo-500/15 bg-indigo-50 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300 text-[11px] font-semibold transition-colors disabled:opacity-50"
                    >
                      <Crop className="w-3.5 h-3.5" />
                      <span>Edit Crop</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={isUploading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full dark:bg-red-500/15 bg-red-50 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-600 dark:text-red-400 text-[11px] font-semibold transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Display Name */}
            <div>
              <label className="block text-xs font-medium dark:text-slate-300 text-slate-700 mb-1">Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/10 border-slate-200 dark:text-white text-slate-900 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Bio / Quiet Note */}
            <div>
              <label className="block text-xs font-medium dark:text-slate-300 text-slate-700 mb-1">Bio / Quiet Intro</label>
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="e.g. Async enthusiast. Prefers thoughtful notes over calls."
                className="w-full px-3.5 py-2.5 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/10 border-slate-200 dark:text-white text-slate-900 text-sm dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Social Battery Status */}
            <div>
              <label className="block text-xs font-medium dark:text-slate-300 text-slate-700 mb-1">Social Battery Mode</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as UserStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl dark:bg-slate-900 bg-white border dark:border-white/10 border-slate-200 dark:text-white text-slate-900 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="ONLINE">Open to Chat (Available for text & calls)</option>
                <option value="LOW_BATTERY">Low Battery (Async Only - Mutes calls)</option>
                <option value="DEEP_FOCUS">Deep Focus (Quiet Hours - Silences all alerts)</option>
                <option value="BUSY">Busy</option>
                <option value="OFFLINE">Invisible / Offline</option>
              </select>
            </div>

            {/* Cellphone Number */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium dark:text-slate-300 text-slate-700">Cellphone Number</label>
                <span className="text-[10px] dark:text-slate-400 text-slate-500">Optional</span>
              </div>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+27 82 123 4567"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/10 border-slate-200 dark:text-white text-slate-900 text-sm dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Privacy & Boundary Toggles */}
            <div className="p-3.5 rounded-xl dark:bg-slate-900/70 bg-slate-50 border dark:border-white/10 border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold dark:text-white text-slate-900">
                <Shield className="w-4 h-4 text-blue-500" />
                <span>Quiet Boundaries & Privacy</span>
              </div>

              {/* Read Receipts Toggle */}
              <label className="flex items-center justify-between cursor-pointer text-xs">
                <div className="flex items-center gap-2 dark:text-slate-300 text-slate-700">
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  <div>
                    <div className="font-medium">Send Read Receipts</div>
                    <div className="text-[10px] dark:text-slate-400 text-slate-500">Let contacts know when you have seen messages</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={sendReadReceipts}
                  onChange={(e) => setSendReadReceipts(e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-500 cursor-pointer"
                />
              </label>

              {/* Typing Indicators Toggle */}
              <label className="flex items-center justify-between cursor-pointer text-xs">
                <div className="flex items-center gap-2 dark:text-slate-300 text-slate-700">
                  <Keyboard className="w-3.5 h-3.5 text-slate-400" />
                  <div>
                    <div className="font-medium">Show Typing Indicator</div>
                    <div className="text-[10px] dark:text-slate-400 text-slate-500">Broadcast &ldquo;is typing...&rdquo; while composing</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={sendTypingIndicators}
                  onChange={(e) => setSendTypingIndicators(e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-500 cursor-pointer"
                />
              </label>

              {/* Allow Calls Toggle */}
              <label className="flex items-center justify-between cursor-pointer text-xs">
                <div className="flex items-center gap-2 dark:text-slate-300 text-slate-700">
                  <PhoneOff className="w-3.5 h-3.5 text-slate-400" />
                  <div>
                    <div className="font-medium">Allow Direct Calls</div>
                    <div className="text-[10px] dark:text-slate-400 text-slate-500">Accept audio and video calls from contacts</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={allowCalls}
                  onChange={(e) => setAllowCalls(e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-500 cursor-pointer"
                />
              </label>

              {/* Background Push Notifications Status & Re-sync */}
              <div className="flex items-center justify-between text-xs pt-2 border-t dark:border-white/10 border-slate-200">
                <div className="flex items-center gap-2 dark:text-slate-300 text-slate-700">
                  <Bell className="w-3.5 h-3.5 text-indigo-400" />
                  <div>
                    <div className="font-medium">Background Alerts & Push</div>
                    <div className="text-[10px] dark:text-slate-400 text-slate-500">
                      {typeof window !== 'undefined' && Notification.permission === 'granted'
                        ? 'Active — incoming texts & calls ring when app is closed'
                        : 'Tap Enable to receive alerts when app is closed'}
                    </div>
                  </div>
                </div>
                {typeof window !== 'undefined' && Notification.permission !== 'granted' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      if (user?.id) {
                        await NotificationService.requestPermission(user.id);
                        setSuccessMessage('Push alerts enabled successfully!');
                        setTimeout(() => setSuccessMessage(null), 3000);
                      }
                    }}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium text-[11px] transition-colors shadow-sm shrink-0"
                  >
                    Enable
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      if (user?.id) {
                        await NotificationService.registerPushSubscription(user.id);
                        setSuccessMessage('Push alerts re-synchronized successfully!');
                        setTimeout(() => setSuccessMessage(null), 3000);
                      }
                    }}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/15 dark:text-slate-200 text-slate-700 rounded-lg font-medium text-[11px] transition-colors shrink-0"
                  >
                    Re-sync
                  </button>
                )}
              </div>
            </div>

            {/* Emoji & Reaction Set Selection */}
            <div className="p-3.5 rounded-xl dark:bg-slate-900/70 bg-slate-50 border dark:border-white/10 border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold dark:text-white text-slate-900">
                <div className="flex items-center gap-2">
                  <Smile className="w-4 h-4 text-amber-500" />
                  <span>Emoji & Reaction Artwork</span>
                </div>
                <span className="text-[10px] font-medium text-slate-400">
                  {currentSet.badge}
                </span>
              </div>
              <p className="text-[11px] dark:text-slate-400 text-slate-500">
                Choose the design style for in-chat message reactions and floating quick bars.
              </p>

              <div className="space-y-2">
                {availableSets.map((s) => {
                  const isSelected = setId === s.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => changeSet(s.id)}
                      className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-blue-500/80 bg-blue-500/10 shadow-sm ring-1 ring-blue-500/30'
                          : 'dark:border-white/5 border-slate-200/80 hover:border-slate-300 dark:hover:border-white/15 dark:bg-black/20 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold dark:text-white text-slate-900">
                            {s.name}
                          </span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${
                            isSelected
                              ? 'bg-blue-500/20 text-blue-300 font-semibold'
                              : 'bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                          }`}>
                            {s.badge}
                          </span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-blue-500" />}
                      </div>

                      <p className="text-[10px] dark:text-slate-400 text-slate-500 mb-2">
                        {s.description}
                      </p>

                      {/* Emojis Preview Row */}
                      <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-1 rounded-lg bg-black/10 dark:bg-black/30">
                        {s.emojis.map((emoji) => (
                          <div
                            key={emoji}
                            className="p-1 rounded-md hover:bg-white/10 transition-transform hover:scale-125 shrink-0"
                          >
                            <Emoji emoji={emoji} setId={s.id} className="w-4 h-4" />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Multi-Device Sessions Manager */}
            {activeSessions.length > 0 && (
              <div className="p-3.5 rounded-xl dark:bg-slate-900/70 bg-slate-50 border dark:border-white/10 border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold dark:text-white text-slate-900">
                  <div className="flex items-center gap-2">
                    <Laptop className="w-4 h-4 text-purple-500" />
                    <span>Active Multi-Device Sessions</span>
                  </div>
                  <span className="text-[10px] font-mono text-purple-600 dark:text-purple-400 font-bold">{activeSessions.length} active</span>
                </div>

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {activeSessions.map((session) => (
                    <div
                      key={session._id}
                      className="flex items-center justify-between p-2 rounded-lg dark:bg-black/20 bg-white border dark:border-transparent border-slate-200/80 text-xs shadow-xs"
                    >
                      <div className="flex items-center gap-2">
                        {session.deviceName?.toLowerCase().includes('mobile') ? (
                          <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <Laptop className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        <div>
                          <div className="dark:text-white text-slate-900 font-medium">{session.deviceName || 'Device'}</div>
                          <div className="text-[10px] dark:text-slate-500 text-slate-400">
                            Logged in {new Date(session.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRevokeSession(session._id)}
                        title="Log out device"
                        className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={logout}
                className="py-2.5 px-4 rounded-xl border border-red-500/20 text-red-500 dark:text-red-400 hover:bg-red-500/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>

              <button
                type="submit"
                className="py-2.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all shadow-md shadow-blue-500/20"
              >
                Save Preferences
              </button>
            </div>
          </form>
        </div>
      </div>
      </div>

      <AvatarEditorModal
        isOpen={isAvatarEditorOpen}
        imageSrc={editorImageSrc}
        onClose={handleCloseAvatarEditor}
        onSave={handleAvatarEditorSave}
        onPickNewPhoto={() => fileInputRef.current?.click()}
      />

      <WallpaperModal
        isOpen={isWallpaperModalOpen}
        onClose={() => setIsWallpaperModalOpen(false)}
      />
    </>
  );
};
