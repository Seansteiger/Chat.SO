import React, { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useAuth } from './useAuth.js';
import { api } from '../services/api.js';

export interface WallpaperConfig {
  type: 'preset' | 'custom';
  value: string; // preset ID or uploaded image URL
  dimming: number; // 0 to 80
  blur: number; // 0 to 12
}

export interface WallpaperPreset {
  id: string;
  name: string;
  previewStyle: React.CSSProperties; // CSS background for thumbnail & chat canvas
  isDark: boolean;
}

interface WallpaperStoreState {
  global: WallpaperConfig | null;
  chats: Record<string, WallpaperConfig>;
}

const STORAGE_KEY = 'chatso_wallpapers_v1';
const OWNER_KEY = 'chatso_wallpapers_owner_v1';

function svgToDataUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}")`;
}

function createDoodlePattern(strokeColor: string, opacity: number): string {
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" fill="none">
  <g stroke="${strokeColor}" stroke-opacity="${opacity}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
    <path d="M18 22h18a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H26l-5 5v-5h-3a4 4 0 0 1-4-4V26a4 4 0 0 1 4-4z" />
    <path d="M78 22a9 9 0 1 0 10 10 7 7 0 0 1-10-10z" />
    <path d="M132 22l18 7-18 7 3-7-3-7zm3 7h8" />
    <path d="M44 76l2.5 6.5L53 85l-6.5 2.5L44 94l-2.5-6.5L35 85l6.5-2.5z" />
    <path d="M96 84c3-4 8-4 11 0s8 4 11 0" />
    <rect x="142" y="74" width="18" height="13" rx="2" />
    <path d="M142 76l9 6 9-6" />
    <path d="M22 132h14v8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5v-8zm14 2h3a2.5 2.5 0 0 1 0 5h-3" />
    <path d="M86 148c0-9 6-15 15-15 0 9-6 15-15 15zm0 0l7-7" />
    <circle cx="152" cy="142" r="2.2" />
    <circle cx="64" cy="56" r="1.4" />
    <circle cx="122" cy="118" r="1.4" />
  </g>
</svg>`;
  return svgToDataUrl(svg);
}

const DARK_DOODLE_URL = createDoodlePattern('#ffffff', 0.06);
const LIGHT_DOODLE_URL = createDoodlePattern('#54656f', 0.11);

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'whatsapp-doodle-dark',
    name: 'Midnight Doodle',
    isDark: true,
    previewStyle: {
      backgroundColor: '#0b141a',
      backgroundImage: `${DARK_DOODLE_URL}, radial-gradient(circle at 20% 20%, rgba(30, 58, 76, 0.25), transparent 60%)`,
      backgroundRepeat: 'repeat, no-repeat',
      backgroundSize: '180px 180px, 100% 100%',
    },
  },
  {
    id: 'whatsapp-doodle-light',
    name: 'Warm Paper Doodle',
    isDark: false,
    previewStyle: {
      backgroundColor: '#efeae2',
      backgroundImage: `${LIGHT_DOODLE_URL}, radial-gradient(circle at 80% 15%, rgba(255, 255, 255, 0.45), transparent 55%)`,
      backgroundRepeat: 'repeat, no-repeat',
      backgroundSize: '180px 180px, 100% 100%',
    },
  },
  {
    id: 'midnight-nebula',
    name: 'Midnight Nebula',
    isDark: true,
    previewStyle: {
      backgroundColor: '#0c0a1d',
      backgroundImage:
        'radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.34), transparent 52%), radial-gradient(circle at 82% 78%, rgba(168, 85, 247, 0.26), transparent 55%), linear-gradient(145deg, #090814 0%, #15112e 50%, #0b0a18 100%)',
    },
  },
  {
    id: 'sage-mist',
    name: 'Sage Mist',
    isDark: false,
    previewStyle: {
      backgroundColor: '#dce6df',
      backgroundImage:
        'radial-gradient(circle at 18% 22%, rgba(255, 255, 255, 0.55), transparent 50%), radial-gradient(circle at 82% 80%, rgba(110, 143, 122, 0.28), transparent 55%), linear-gradient(155deg, #e7eee9 0%, #cfdcd3 52%, #c2d1c7 100%)',
    },
  },
  {
    id: 'dusk-horizon',
    name: 'Dusk Horizon',
    isDark: true,
    previewStyle: {
      backgroundColor: '#1b1224',
      backgroundImage:
        'radial-gradient(circle at 75% 22%, rgba(245, 158, 11, 0.22), transparent 48%), radial-gradient(circle at 20% 78%, rgba(190, 24, 93, 0.2), transparent 52%), linear-gradient(160deg, #161020 0%, #2a1830 55%, #1d1526 100%)',
    },
  },
  {
    id: 'ocean-depth',
    name: 'Deep Ocean',
    isDark: true,
    previewStyle: {
      backgroundColor: '#071724',
      backgroundImage:
        'radial-gradient(circle at 22% 18%, rgba(20, 184, 166, 0.22), transparent 50%), radial-gradient(circle at 80% 85%, rgba(14, 116, 144, 0.26), transparent 54%), linear-gradient(150deg, #06131f 0%, #0b2436 52%, #071928 100%)',
    },
  },
  {
    id: 'soft-blush',
    name: 'Quiet Rose',
    isDark: false,
    previewStyle: {
      backgroundColor: '#f3e7e6',
      backgroundImage:
        'radial-gradient(circle at 20% 20%, rgba(255, 251, 248, 0.72), transparent 52%), radial-gradient(circle at 82% 76%, rgba(190, 134, 138, 0.22), transparent 55%), linear-gradient(155deg, #f8f1ee 0%, #eddada 55%, #e5cecf 100%)',
    },
  },
  {
    id: 'obsidian-grid',
    name: 'Obsidian Grid',
    isDark: true,
    previewStyle: {
      backgroundColor: '#09090d',
      backgroundImage:
        'radial-gradient(rgba(255, 255, 255, 0.085) 1px, transparent 1px), radial-gradient(circle at 50% 0%, rgba(99, 102, 241, 0.12), transparent 60%)',
      backgroundSize: '20px 20px, 100% 100%',
      backgroundRepeat: 'repeat, no-repeat',
    },
  },
];

export function getPresetById(id: string): WallpaperPreset | undefined {
  return WALLPAPER_PRESETS.find((p) => p.id === id);
}

const EMPTY_STATE: WallpaperStoreState = { global: null, chats: {} };

function sanitizeConfig(raw: unknown): WallpaperConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<WallpaperConfig>;
  if (candidate.type !== 'preset' && candidate.type !== 'custom') return null;
  if (typeof candidate.value !== 'string' || !candidate.value.trim()) return null;

  const dimming =
    typeof candidate.dimming === 'number' && Number.isFinite(candidate.dimming)
      ? Math.min(80, Math.max(0, Math.round(candidate.dimming)))
      : 0;
  const blur =
    typeof candidate.blur === 'number' && Number.isFinite(candidate.blur)
      ? Math.min(12, Math.max(0, Math.round(candidate.blur)))
      : 0;

  return {
    type: candidate.type,
    value: candidate.value,
    dimming,
    blur,
  };
}

function parseState(json: string | null | undefined): WallpaperStoreState | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;

    const global = sanitizeConfig((parsed as any).global);
    const chats: Record<string, WallpaperConfig> = {};
    const rawChats = (parsed as any).chats;
    if (rawChats && typeof rawChats === 'object') {
      for (const [key, val] of Object.entries(rawChats)) {
        const clean = sanitizeConfig(val);
        if (clean) chats[key] = clean;
      }
    }
    return { global, chats };
  } catch {
    return null;
  }
}

function loadInitialState(): WallpaperStoreState {
  if (typeof window === 'undefined') return EMPTY_STATE;
  const parsed = parseState(localStorage.getItem(STORAGE_KEY));
  return parsed ?? EMPTY_STATE;
}

let storeState: WallpaperStoreState = loadInitialState();
let activeUserId: string | null = null;
let lastSyncedRemoteJson: string | null | undefined = undefined;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function persistLocal(next: WallpaperStoreState, ownerId?: string | null) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    if (ownerId) {
      localStorage.setItem(OWNER_KEY, ownerId);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function setStoreState(next: WallpaperStoreState, ownerId?: string | null) {
  storeState = next;
  persistLocal(next, ownerId);
  notifyListeners();
}

export function syncFromUser(
  userId: string | null | undefined,
  wallpaperSettingsJson: string | null | undefined
) {
  if (!userId) {
    activeUserId = null;
    lastSyncedRemoteJson = undefined;
    return;
  }

  const normalizedRemote = wallpaperSettingsJson || null;
  const isUserChanged = activeUserId !== userId;

  if (!isUserChanged && normalizedRemote === lastSyncedRemoteJson) {
    return;
  }

  activeUserId = userId;
  lastSyncedRemoteJson = normalizedRemote;

  if (normalizedRemote) {
    const parsed = parseState(normalizedRemote);
    if (parsed) {
      const currentSerialized = JSON.stringify(storeState);
      const nextSerialized = JSON.stringify(parsed);
      if (currentSerialized !== nextSerialized) {
        setStoreState(parsed, userId);
      } else if (typeof window !== 'undefined') {
        localStorage.setItem(OWNER_KEY, userId);
      }
      return;
    }
  }

  // Switching to a different account that has no remote wallpaper settings yet:
  // clear any previous account's local wallpaper cache.
  if (typeof window !== 'undefined') {
    const previousOwner = localStorage.getItem(OWNER_KEY);
    if (previousOwner && previousOwner !== userId) {
      setStoreState({ global: null, chats: {} }, userId);
    } else {
      localStorage.setItem(OWNER_KEY, userId);
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      const parsed = parseState(e.newValue) ?? EMPTY_STATE;
      storeState = parsed;
      notifyListeners();
    }
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): WallpaperStoreState {
  return storeState;
}

async function persistRemote(next: WallpaperStoreState, userId: string | null) {
  const serialized = JSON.stringify(next);
  lastSyncedRemoteJson = serialized;
  if (!userId) return;
  try {
    await api.updateWallpaperSettings(userId, serialized);
  } catch (err) {
    console.warn('[useWallpaper] Failed to sync wallpaper settings to Convex:', err);
  }
}

export function useWallpaper() {
  const { user } = useAuth();
  const state = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_STATE);

  useEffect(() => {
    syncFromUser(user?.id, user?.wallpaperSettings);
  }, [user?.id, user?.wallpaperSettings]);

  const getChatWallpaper = useCallback(
    (chatKey?: string): WallpaperConfig | null => {
      if (chatKey && state.chats[chatKey]) {
        return state.chats[chatKey];
      }
      return state.global;
    },
    [state]
  );

  const hasChatOverride = useCallback(
    (chatKey?: string): boolean => {
      if (!chatKey) return false;
      return Boolean(state.chats[chatKey]);
    },
    [state]
  );

  const setGlobalWallpaper = useCallback(
    async (config: WallpaperConfig | null): Promise<void> => {
      const clean = config ? sanitizeConfig(config) : null;
      const next: WallpaperStoreState = {
        global: clean,
        chats: { ...storeState.chats },
      };
      const targetUserId = user?.id || activeUserId;
      setStoreState(next, targetUserId);
      await persistRemote(next, targetUserId);
    },
    [user?.id]
  );

  const setChatWallpaper = useCallback(
    async (chatKey: string, config: WallpaperConfig | null): Promise<void> => {
      const nextChats = { ...storeState.chats };
      const clean = config ? sanitizeConfig(config) : null;
      if (clean) {
        nextChats[chatKey] = clean;
      } else {
        delete nextChats[chatKey];
      }
      const next: WallpaperStoreState = {
        global: storeState.global,
        chats: nextChats,
      };
      const targetUserId = user?.id || activeUserId;
      setStoreState(next, targetUserId);
      await persistRemote(next, targetUserId);
    },
    [user?.id]
  );

  return {
    globalWallpaper: state.global,
    getChatWallpaper,
    hasChatOverride,
    setGlobalWallpaper,
    setChatWallpaper,
    presets: WALLPAPER_PRESETS,
    getPresetById,
  };
}
