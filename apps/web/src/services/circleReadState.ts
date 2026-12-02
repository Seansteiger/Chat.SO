import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'chatso_circle_last_read_v1';

let readStateCache: Record<string, number> | null = null;
let version = 0;
const listeners = new Set<() => void>();
const circleEntryReadAtMap = new Map<string, number>();

function loadReadMap(): Record<string, number> {
  if (readStateCache !== null) return readStateCache;
  try {
    if (typeof localStorage === 'undefined' || localStorage === null) {
      readStateCache = {};
      return readStateCache;
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      readStateCache = {};
      return readStateCache;
    }
    const parsed = JSON.parse(raw);
    readStateCache = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    readStateCache = {};
  }
  return readStateCache!;
}

function persistReadMap(map: Record<string, number>): void {
  try {
    if (typeof localStorage !== 'undefined' && localStorage !== null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota/access errors
  }
}

function notifyListeners(): void {
  version += 1;
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      readStateCache = null;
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

function getSnapshot(): number {
  return version;
}

export function getCircleLastReadAt(circleId: string): number {
  if (!circleId) return 0;
  const map = loadReadMap();
  const ts = map[circleId];
  return typeof ts === 'number' && Number.isFinite(ts) ? ts : 0;
}

/** Captures a circle's pre-open read timestamp so CircleChat can highlight unread items after the badge clears. */
export function captureCircleEntryReadAt(circleId: string): number {
  if (!circleId) return 0;
  const prev = getCircleLastReadAt(circleId);
  circleEntryReadAtMap.set(circleId, prev);
  return prev;
}

/** Returns the captured pre-open read timestamp for the current session, or falls back to the stored read timestamp. */
export function getCircleEntryReadAt(circleId: string): number {
  if (!circleId) return 0;
  return circleEntryReadAtMap.get(circleId) ?? getCircleLastReadAt(circleId);
}

/** Clears the session-scoped entry read timestamp snapshot for a circle. */
export function clearCircleEntryReadAt(circleId: string): void {
  if (!circleId) return;
  circleEntryReadAtMap.delete(circleId);
}

export function markCircleRead(circleId: string, timestamp?: number): void {
  if (!circleId) return;
  const map = loadReadMap();
  const existing = getCircleLastReadAt(circleId);
  const next = Math.max(existing, timestamp ?? Date.now());
  if (next === existing && Object.prototype.hasOwnProperty.call(map, circleId)) {
    return;
  }
  readStateCache = { ...map, [circleId]: next };
  persistReadMap(readStateCache);
  notifyListeners();
}

export function isCircleUnread(
  circle: { _id: string; lastMessage?: { createdAt?: number; senderId?: string } | null },
  currentUserId?: string
): boolean {
  if (!circle?.lastMessage || !circle.lastMessage.createdAt) {
    return false;
  }
  if (currentUserId && circle.lastMessage.senderId === currentUserId) {
    return false;
  }
  return circle.lastMessage.createdAt > getCircleLastReadAt(circle._id);
}

export function useCircleReadVersion(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
