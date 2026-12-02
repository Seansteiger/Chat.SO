import { useSyncExternalStore } from 'react';
import { EmojiSetId, EMOJI_SETS, EmojiSetDefinition } from '../constants/emojiSets.js';

const STORAGE_KEY = 'chatso_emoji_set_v2';
const EVENT_KEY = 'chatso:emoji_set_changed';
const AVAILABLE_SETS: EmojiSetDefinition[] = Object.values(EMOJI_SETS);

function readStoredSetId(): EmojiSetId {
  if (typeof window === 'undefined') return 'telegram';
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as EmojiSetId | null;
    if (saved && EMOJI_SETS[saved]) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'telegram';
}

let currentSetId: EmojiSetId = readStoredSetId();
const listeners = new Set<() => void>();
let isWindowListening = false;

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function setSnapshot(nextId: EmojiSetId) {
  if (!EMOJI_SETS[nextId] || nextId === currentSetId) return;
  currentSetId = nextId;
  notifyListeners();
}

function handleCustomChange(e: Event) {
  const detail = (e as CustomEvent<EmojiSetId>).detail;
  if (detail && EMOJI_SETS[detail]) {
    setSnapshot(detail);
  }
}

function handleStorageChange(e: StorageEvent) {
  if (e.key === STORAGE_KEY && e.newValue && EMOJI_SETS[e.newValue as EmojiSetId]) {
    setSnapshot(e.newValue as EmojiSetId);
  }
}

function ensureWindowListeners() {
  if (isWindowListening || typeof window === 'undefined') return;
  window.addEventListener(EVENT_KEY, handleCustomChange);
  window.addEventListener('storage', handleStorageChange);
  isWindowListening = true;
}

function teardownWindowListenersIfIdle() {
  if (!isWindowListening || listeners.size > 0 || typeof window === 'undefined') return;
  window.removeEventListener(EVENT_KEY, handleCustomChange);
  window.removeEventListener('storage', handleStorageChange);
  isWindowListening = false;
}

function subscribe(listener: () => void) {
  ensureWindowListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    teardownWindowListenersIfIdle();
  };
}

function getSnapshot(): EmojiSetId {
  return currentSetId;
}

function getServerSnapshot(): EmojiSetId {
  return 'telegram';
}

function changeSet(newSetId: EmojiSetId) {
  if (!EMOJI_SETS[newSetId]) return;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, newSetId);
    } catch {
      // Ignore storage quota errors
    }
    if (newSetId !== currentSetId) {
      currentSetId = newSetId;
      notifyListeners();
    }
    window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: newSetId }));
  } else {
    setSnapshot(newSetId);
  }
}

export function useEmojiSet() {
  const setId = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const currentSet: EmojiSetDefinition = EMOJI_SETS[setId] || EMOJI_SETS.telegram;

  return {
    setId,
    currentSet,
    changeSet,
    availableSets: AVAILABLE_SETS,
  };
}
