import type { UserProfile } from '@chatso/shared';

export interface CachedConversationInfo {
  conversationId?: string;
  status?: 'ACCEPTED' | 'PENDING' | 'DECLINED';
  initiatorId?: string;
  isSelfVault?: boolean;
  pinnedMessageId?: string;
}

export interface QueuedGameTurn {
  queueId: string;
  matchId: string;
  turnNumber: number;
  userId: string;
  lastMove: any;
  currentState: any;
  nextTurnUserId?: string | null;
  status?: 'active' | 'completed' | 'abandoned';
  winnerId?: string | null;
  previewImage?: string | null;
  createdAt: number;
  retryCount: number;
  lastError?: string;
}

export interface CachedSummaries {
  unreadMap: Record<string, number>;
  lastMessageMap: Record<string, any>;
}

export type EnqueueGameTurnInput = Omit<
  QueuedGameTurn,
  'queueId' | 'createdAt' | 'retryCount'
> &
  Partial<Pick<QueuedGameTurn, 'queueId' | 'createdAt' | 'retryCount'>>;

const DB_NAME = 'chatso_offline_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const MAX_CACHED_MESSAGES = 120;

const LS_USER_KEY = 'chatso_cache_user';
const LS_CONTACTS_PREFIX = 'chatso_cache_contacts_';
const LS_SUMMARIES_PREFIX = 'chatso_cache_summaries_';
const LS_CIRCLES_PREFIX = 'chatso_cache_circles_';
const LS_BOT_UNLOCKS_PREFIX = 'chatso_bot_unlocks_v1_';
const LS_QUEUE_KEY = 'chatso_offline_turn_queue_v1';
const BOT_DIFFICULTY_ORDER = ['rookie', 'amateur', 'pro', 'master'];
const IDB_QUEUE_KEY = 'turn_queue_v1';
const IDB_LS_FALLBACK_PREFIX = 'chatso_idb_fb_';

const QUEUE_CHANGED_EVENT = 'chatso:offline-queue-changed';
const matchUpdatedEvent = (matchId: string) => `chatso:match-updated:${matchId}`;

// In-memory fallback when IndexedDB is unavailable (e.g. Safari Private Browsing)
const memoryKv = new Map<string, any>();
// In-memory mirror of active matches for instant synchronous queue merging
const matchCache = new Map<string, any>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let idbUnavailable = false;

function hasLocalStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
}

function safeLocalStorageGet(key: string): string | null {
  if (!hasLocalStorage()) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalStorageSet(key: string, value: string): boolean {
  if (!hasLocalStorage()) return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeLocalStorageRemove(key: string): void {
  if (!hasLocalStorage()) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage restriction errors
  }
}

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function openDB(): Promise<IDBDatabase | null> {
  if (idbUnavailable || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        try {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        } catch {
          // Ignore upgrade errors; fallback handles it
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch {}
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        idbUnavailable = true;
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      idbUnavailable = true;
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDB();
  if (!db) {
    if (memoryKv.has(key)) return memoryKv.get(key) as T;
    const raw = safeLocalStorageGet(`${IDB_LS_FALLBACK_PREFIX}${key}`);
    return safeJsonParse<T | null>(raw, null);
  }

  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);

      req.onsuccess = () => {
        const val = req.result;
        if (val !== undefined) {
          resolve(val as T);
        } else if (memoryKv.has(key)) {
          resolve(memoryKv.get(key) as T);
        } else {
          resolve(null);
        }
      };

      req.onerror = () => {
        if (memoryKv.has(key)) {
          resolve(memoryKv.get(key) as T);
        } else {
          resolve(null);
        }
      };
    } catch {
      if (memoryKv.has(key)) {
        resolve(memoryKv.get(key) as T);
      } else {
        resolve(null);
      }
    }
  });
}

async function idbSet(key: string, value: any): Promise<void> {
  const db = await openDB();
  if (!db) {
    memoryKv.set(key, value);
    // Best-effort small localStorage fallback when IDB is blocked
    try {
      const serialized = JSON.stringify(value);
      if (serialized.length <= 250_000) {
        safeLocalStorageSet(`${IDB_LS_FALLBACK_PREFIX}${key}`, serialized);
      }
    } catch {
      // Ignore serialization / quota errors
    }
    return;
  }

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);

      req.onsuccess = () => resolve();
      req.onerror = () => {
        memoryKv.set(key, value);
        resolve();
      };
      tx.onabort = () => {
        memoryKv.set(key, value);
        resolve();
      };
    } catch {
      memoryKv.set(key, value);
      resolve();
    }
  });
}

// ============================================================================
// Turn Queue State (Synchronous In-Memory Mirror + LocalStorage + IndexedDB)
// ============================================================================

let queueCache: QueuedGameTurn[] = [];
const tombstonedQueueIds = new Set<string>();

function sortQueue(items: QueuedGameTurn[]): QueuedGameTurn[] {
  return [...items].sort((a, b) => {
    if (a.turnNumber !== b.turnNumber) return a.turnNumber - b.turnNumber;
    return a.createdAt - b.createdAt;
  });
}

function emitQueueChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(QUEUE_CHANGED_EVENT, {
        detail: {
          count: queueCache.length,
          queue: queueCache.map((q) => ({ ...q })),
        },
      })
    );
  } catch {
    // Ignore CustomEvent issues
  }
}

function emitMatchUpdated(match: any): void {
  if (typeof window === 'undefined' || !match?._id) return;
  try {
    window.dispatchEvent(
      new CustomEvent(matchUpdatedEvent(match._id), {
        detail: match,
      })
    );
  } catch {
    // Ignore CustomEvent issues
  }
}

function persistQueue(): void {
  const snapshot = sortQueue(queueCache);
  queueCache = snapshot;

  // 1. Full-fidelity async persistence in IndexedDB
  void idbSet(IDB_QUEUE_KEY, snapshot);

  // 2. Safe localStorage mirror for 0ms synchronous boot (never blow quota)
  try {
    if (safeLocalStorageSet(LS_QUEUE_KEY, JSON.stringify(snapshot))) return;
  } catch {}

  // Strip heavy previewImage first
  try {
    const withoutPreviews = snapshot.map((item) => ({
      ...item,
      previewImage: null,
    }));
    if (safeLocalStorageSet(LS_QUEUE_KEY, JSON.stringify(withoutPreviews))) return;
  } catch {}

  // Ultimate lightweight metadata mirror if payload (e.g. camera_roulette photo) exceeds LS quota
  try {
    const stubs = snapshot.map((item) => ({
      ...item,
      previewImage: null,
      lastMove: undefined,
      currentState: undefined,
      _payloadInIdbOnly: true,
    }));
    safeLocalStorageSet(LS_QUEUE_KEY, JSON.stringify(stubs));
  } catch {
    // Ignore if localStorage is completely full or restricted
  }
}

// Synchronous bootstrap from localStorage
(() => {
  const raw = safeLocalStorageGet(LS_QUEUE_KEY);
  const parsed = safeJsonParse<QueuedGameTurn[]>(raw, []);
  if (Array.isArray(parsed)) {
    queueCache = sortQueue(
      parsed.filter((item) => item && typeof item.queueId === 'string' && typeof item.matchId === 'string')
    );
  }
})();

function mergeMatchWithQueueImpl(match: any): any {
  if (!match || !match._id) return match;
  const serverTurn = match.turn_number ?? 0;
  const pendingTurns = queueCache
    .filter(
      (q) =>
        q.matchId === match._id &&
        q.turnNumber > serverTurn &&
        !(q as any)._payloadInIdbOnly
    )
    .sort((a, b) => a.turnNumber - b.turnNumber);

  if (pendingTurns.length === 0) {
    if (match._pendingOfflineSync) {
      return { ...match, _pendingOfflineSync: false };
    }
    return match;
  }

  let merged = { ...match };
  for (const q of pendingTurns) {
    const players = Array.isArray(merged.players) ? merged.players : [];
    const currentOwner = merged.turn_user_id || players[0];
    const nextTurn =
      q.nextTurnUserId !== undefined && q.nextTurnUserId !== null
        ? q.nextTurnUserId
        : players.find((p: string) => p !== currentOwner) || currentOwner;

    merged = {
      ...merged,
      previous_state: merged.current_state,
      last_move: q.lastMove,
      current_state: q.currentState,
      turn_number: q.turnNumber,
      turn_user_id: nextTurn,
      status: q.status || merged.status,
      winner_id:
        q.winnerId !== undefined && q.winnerId !== null
          ? q.winnerId
          : merged.winner_id,
      preview_image:
        q.previewImage !== undefined && q.previewImage !== null
          ? q.previewImage
          : merged.preview_image,
      updated_at: Math.max(merged.updated_at || 0, q.createdAt || Date.now()),
      _pendingOfflineSync: true,
    };
  }

  return merged;
}

// Asynchronous hydration from IndexedDB to restore heavy payloads / full queue
void (async () => {
  const idbQueue = await idbGet<QueuedGameTurn[]>(IDB_QUEUE_KEY);
  if (!Array.isArray(idbQueue) || idbQueue.length === 0) return;

  const byId = new Map<string, QueuedGameTurn>();
  for (const item of idbQueue) {
    if (!item || !item.queueId || tombstonedQueueIds.has(item.queueId)) continue;
    byId.set(item.queueId, item);
  }
  for (const item of queueCache) {
    if (!item || !item.queueId || tombstonedQueueIds.has(item.queueId)) continue;
    const existing = byId.get(item.queueId);
    // Prefer whichever entry has full payload (not _payloadInIdbOnly) and latest retry metadata
    if (!existing || (!(item as any)._payloadInIdbOnly && item.retryCount >= existing.retryCount)) {
      byId.set(item.queueId, item);
    } else if (existing && (item as any)._payloadInIdbOnly) {
      byId.set(item.queueId, {
        ...existing,
        retryCount: Math.max(existing.retryCount, item.retryCount),
        lastError: item.lastError ?? existing.lastError,
      });
    }
  }

  const merged = sortQueue(Array.from(byId.values()));
  const changed =
    merged.length !== queueCache.length ||
    merged.some((m, i) => {
      const c = queueCache[i];
      return !c || m.queueId !== c.queueId || (c as any)._payloadInIdbOnly;
    });

  if (changed) {
    queueCache = merged;
    // Re-apply hydrated turns onto any already-cached matches
    for (const [matchId, cachedMatch] of matchCache.entries()) {
      const updated = mergeMatchWithQueueImpl(cachedMatch);
      matchCache.set(matchId, updated);
      emitMatchUpdated(updated);
    }
    emitQueueChanged();
  }
})();

// ============================================================================
// Public offlineStore API
// ============================================================================

export const offlineStore = {
  // --- Synchronous localStorage (instant 0ms boot) ---

  saveUser(user: UserProfile | null): void {
    if (!user) {
      safeLocalStorageRemove(LS_USER_KEY);
      return;
    }
    try {
      safeLocalStorageSet(LS_USER_KEY, JSON.stringify(user));
    } catch {}
  },

  getUser(): UserProfile | null {
    return safeJsonParse<UserProfile | null>(safeLocalStorageGet(LS_USER_KEY), null);
  },

  saveContacts(userId: string, users: UserProfile[], forceClear = false): void {
    if (!userId) return;
    const key = `${LS_CONTACTS_PREFIX}${userId}`;
    if (!forceClear && (!Array.isArray(users) || users.length === 0)) {
      const existing = this.getContacts(userId);
      if (existing.length > 0) return;
    }
    try {
      safeLocalStorageSet(key, JSON.stringify(Array.isArray(users) ? users : []));
    } catch {}
  },

  getContacts(userId: string): UserProfile[] {
    if (!userId) return [];
    const parsed = safeJsonParse<UserProfile[]>(
      safeLocalStorageGet(`${LS_CONTACTS_PREFIX}${userId}`),
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  },

  saveSummaries(
    userId: string,
    unreadMap: Record<string, number>,
    lastMessageMap: Record<string, any>
  ): void {
    if (!userId) return;
    try {
      safeLocalStorageSet(
        `${LS_SUMMARIES_PREFIX}${userId}`,
        JSON.stringify({
          unreadMap: unreadMap || {},
          lastMessageMap: lastMessageMap || {},
        })
      );
    } catch {}
  },

  getSummaries(userId: string): CachedSummaries | null {
    if (!userId) return null;
    const parsed = safeJsonParse<CachedSummaries | null>(
      safeLocalStorageGet(`${LS_SUMMARIES_PREFIX}${userId}`),
      null
    );
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      unreadMap: parsed.unreadMap || {},
      lastMessageMap: parsed.lastMessageMap || {},
    };
  },

  saveCircles(userId: string, circles: any[]): void {
    if (!userId) return;
    try {
      safeLocalStorageSet(
        `${LS_CIRCLES_PREFIX}${userId}`,
        JSON.stringify(Array.isArray(circles) ? circles : [])
      );
    } catch {}
  },

  getCircles(userId: string): any[] {
    if (!userId) return [];
    const parsed = safeJsonParse<any[]>(
      safeLocalStorageGet(`${LS_CIRCLES_PREFIX}${userId}`),
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  },

  // --- Bot Difficulty Unlocks ---

  getBotUnlocks(userId: string, serverUnlocks?: Record<string, number>): Record<string, number> {
    const local = userId
      ? safeJsonParse<Record<string, number>>(
          safeLocalStorageGet(`${LS_BOT_UNLOCKS_PREFIX}${userId}`),
          {}
        )
      : {};
    const merged: Record<string, number> = {};
    const keys = new Set([
      ...Object.keys(local || {}),
      ...Object.keys(serverUnlocks || {}),
    ]);
    for (const k of keys) {
      const a = typeof local?.[k] === 'number' ? local[k] : 0;
      const b = typeof serverUnlocks?.[k] === 'number' ? serverUnlocks[k] : 0;
      merged[k] = Math.max(0, Math.min(BOT_DIFFICULTY_ORDER.length - 1, Math.max(a, b)));
    }
    return merged;
  },

  recordBotWin(userId: string, gameType: string, difficulty: string): Record<string, number> {
    const current = this.getBotUnlocks(userId);
    const beatenIdx = Math.max(0, BOT_DIFFICULTY_ORDER.indexOf(difficulty));
    const prevTier = typeof current[gameType] === 'number' ? current[gameType] : 0;
    const nextTier = Math.min(BOT_DIFFICULTY_ORDER.length - 1, Math.max(prevTier, beatenIdx + 1));
    current[gameType] = nextTier;
    if (userId) {
      safeLocalStorageSet(`${LS_BOT_UNLOCKS_PREFIX}${userId}`, JSON.stringify(current));
    }
    return current;
  },

  // --- Turn Queue ---

  getQueuedTurns(matchId?: string): QueuedGameTurn[] {
    const list = matchId
      ? queueCache.filter((item) => item.matchId === matchId)
      : queueCache;
    return sortQueue(list).map((item) => ({ ...item }));
  },

  enqueueTurn(item: EnqueueGameTurnInput): QueuedGameTurn {
    const entry: QueuedGameTurn = {
      queueId:
        item.queueId ||
        `turn-${item.matchId}-${item.turnNumber}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 7)}`,
      matchId: item.matchId,
      turnNumber: item.turnNumber,
      userId: item.userId,
      lastMove: item.lastMove,
      currentState: item.currentState,
      nextTurnUserId: item.nextTurnUserId ?? null,
      status: item.status,
      winnerId: item.winnerId ?? null,
      previewImage: item.previewImage ?? null,
      createdAt: item.createdAt ?? Date.now(),
      retryCount: item.retryCount ?? 0,
      lastError: item.lastError,
    };

    tombstonedQueueIds.delete(entry.queueId);

    // Deduplicate same matchId + turnNumber so retries don't double-queue
    const filtered = queueCache.filter(
      (q) =>
        q.queueId !== entry.queueId &&
        !(q.matchId === entry.matchId && q.turnNumber === entry.turnNumber)
    );
    filtered.push(entry);
    queueCache = sortQueue(filtered);
    persistQueue();
    emitQueueChanged();
    return { ...entry };
  },

  removeQueuedTurn(queueId: string): void {
    tombstonedQueueIds.add(queueId);
    const next = queueCache.filter((q) => q.queueId !== queueId);
    if (next.length === queueCache.length) return;
    queueCache = next;
    persistQueue();
    emitQueueChanged();
  },

  pruneSyncedTurns(matchId: string, serverTurnNumber: number): number {
    let removed = 0;
    const next: QueuedGameTurn[] = [];
    for (const q of queueCache) {
      if (q.matchId === matchId && q.turnNumber <= serverTurnNumber) {
        tombstonedQueueIds.add(q.queueId);
        removed += 1;
      } else {
        next.push(q);
      }
    }
    if (removed > 0) {
      queueCache = next;
      persistQueue();
      emitQueueChanged();
    }
    return removed;
  },

  updateQueuedTurnError(queueId: string, error: string): void {
    let updated = false;
    queueCache = queueCache.map((q) => {
      if (q.queueId !== queueId) return q;
      updated = true;
      return {
        ...q,
        retryCount: (q.retryCount || 0) + 1,
        lastError: error,
      };
    });
    if (updated) {
      persistQueue();
      emitQueueChanged();
    }
  },

  // --- IndexedDB Async Persistence ---

  async saveConversationInfo(
    userId: string,
    peerId: string,
    info: CachedConversationInfo
  ): Promise<void> {
    if (!userId || !peerId) return;
    await idbSet(`conv:${userId}:${peerId}`, info);
  },

  async getConversationInfo(
    userId: string,
    peerId: string
  ): Promise<CachedConversationInfo | null> {
    if (!userId || !peerId) return null;
    return await idbGet<CachedConversationInfo>(`conv:${userId}:${peerId}`);
  },

  async saveMessages(scopeKey: string, messages: any[]): Promise<void> {
    if (!scopeKey) return;
    const list = Array.isArray(messages) ? messages : [];
    const capped =
      list.length > MAX_CACHED_MESSAGES
        ? list.slice(list.length - MAX_CACHED_MESSAGES)
        : list;
    await idbSet(`messages:${scopeKey}`, capped);
  },

  async getMessages(scopeKey: string): Promise<any[]> {
    if (!scopeKey) return [];
    const stored = await idbGet<any[]>(`messages:${scopeKey}`);
    return Array.isArray(stored) ? stored : [];
  },

  async saveCircleDetails(circleId: string, details: any): Promise<void> {
    if (!circleId) return;
    await idbSet(`circle_details:${circleId}`, details);
  },

  async getCircleDetails(circleId: string): Promise<any | null> {
    if (!circleId) return null;
    return await idbGet<any>(`circle_details:${circleId}`);
  },

  mergeMatchWithQueue: mergeMatchWithQueueImpl,

  async saveMatch(match: any, fromServer = false): Promise<any> {
    if (!match || !match._id) return match;

    let resultMatch = match;
    if (fromServer) {
      const serverTurn = match.turn_number ?? 0;
      this.pruneSyncedTurns(match._id, serverTurn);
      resultMatch = this.mergeMatchWithQueue(match);
    }

    matchCache.set(resultMatch._id, resultMatch);
    await idbSet(`match:${resultMatch._id}`, resultMatch);
    emitMatchUpdated(resultMatch);
    return resultMatch;
  },

  async getMatch(matchId: string): Promise<any | null> {
    if (!matchId) return null;
    const inMem = matchCache.get(matchId);
    if (inMem) {
      return this.mergeMatchWithQueue(inMem);
    }
    const stored = await idbGet<any>(`match:${matchId}`);
    if (!stored) return null;
    const merged = this.mergeMatchWithQueue(stored);
    matchCache.set(matchId, merged);
    return merged;
  },

  async saveMatchTurns(matchId: string, turns: any[]): Promise<void> {
    if (!matchId) return;
    await idbSet(`match_turns:${matchId}`, Array.isArray(turns) ? turns : []);
  },

  async getMatchTurns(matchId: string): Promise<any[]> {
    if (!matchId) return [];
    const stored = await idbGet<any[]>(`match_turns:${matchId}`);
    return Array.isArray(stored) ? stored : [];
  },

  onMatchUpdated(matchId: string, cb: (match: any) => void): () => void {
    if (typeof window === 'undefined' || !matchId) return () => {};
    const eventName = matchUpdatedEvent(matchId);
    const handler = (event: Event) => {
      const customEvent = event as CustomEvent<any>;
      cb(customEvent.detail);
    };
    window.addEventListener(eventName, handler);
    return () => {
      window.removeEventListener(eventName, handler);
    };
  },

  onQueueChanged(cb: (queue: QueuedGameTurn[]) => void): () => void {
    if (typeof window === 'undefined') return () => {};
    const handler = () => {
      cb(this.getQueuedTurns());
    };
    window.addEventListener(QUEUE_CHANGED_EVENT, handler);
    return () => {
      window.removeEventListener(QUEUE_CHANGED_EVENT, handler);
    };
  },
};
