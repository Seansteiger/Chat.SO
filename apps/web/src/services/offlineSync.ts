import { convex, api as convexApi } from '../convex.js';
import { api } from './api.js';
import { offlineStore, QueuedGameTurn } from './offlineStore.js';

const TURN_SUBMIT_TIMEOUT_MS = 7000;
const SYNC_FLUSH_INTERVAL_MS = 12000;
const INITIAL_FLUSH_DELAY_MS = 1500;

const GAME_TITLES: Record<string, string> = {
  pool_8ball: '8-Ball Pool',
  connect4: '4-in-a-Row',
  chess: 'Chess',
  archery: 'Archery',
  wordle: 'Wordle Duel',
  flagged: 'Flagged',
  mind_meld: 'Mind Meld',
  mutual_unlock: 'Mutual Unlock',
  first_impressions: 'First Impressions',
  two_truths: 'Two Truths & a Wager',
  pass_the_aux: 'Pass the Aux',
  camera_roulette: 'Camera Roulette',
  hot_takes: 'Hot Takes',
  coop_draft: 'Co-Op Draft',
  plot_twist: 'Plot Twist',
};

export interface SubmitOrQueueGameTurnParams {
  matchId: string;
  userId: string;
  lastMove: any;
  currentState: any;
  nextTurnUserId?: string | null;
  status?: 'active' | 'completed' | 'abandoned';
  winnerId?: string | null;
  previewImage?: string | null;
  postMessageToChat?: boolean;
  match?: any;
}

export interface SubmitOrQueueGameTurnResult {
  queued: boolean;
  match: any;
}

export interface FlushQueueResult {
  syncedCount: number;
  remainingCount: number;
}

let isFlushing = false;

export function isNetworkOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    }),
  ]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

function buildLocalTurnEntry(
  baseMatch: any,
  userId: string,
  newTurnNumber: number,
  status: string,
  winnerId: string | null | undefined,
  createdAt: number
) {
  const profiles: any[] = Array.isArray(baseMatch?.playerProfiles)
    ? baseMatch.playerProfiles
    : [];
  const profile = profiles.find((p) => p?.id === userId);
  const senderName =
    profile?.displayName ||
    profile?.username ||
    (userId === 'solo_player_2' ? 'Player 2' : 'Player');
  const avatarUrl = profile?.avatarUrl || null;
  const gameTitle =
    GAME_TITLES[baseMatch?.game_type] || baseMatch?.game_type || 'Game';

  let content = `🎮 ${gameTitle} — Turn #${newTurnNumber}`;
  if (status === 'completed') {
    content =
      winnerId && winnerId !== 'draw'
        ? `🏆 Won ${gameTitle}!`
        : `🤝 Match Drawn in ${gameTitle}`;
  } else if (status === 'abandoned') {
    content = `🏳️ Abandoned ${gameTitle}`;
  }

  return {
    id: `local-turn-${baseMatch._id}-${newTurnNumber}`,
    turnIndex: newTurnNumber,
    content,
    senderId: userId,
    senderName,
    avatarUrl,
    createdAt,
    _pendingOfflineSync: true,
  };
}

export async function submitOrQueueGameTurn(
  params: SubmitOrQueueGameTurnParams
): Promise<SubmitOrQueueGameTurnResult> {
  const base =
    params.match ||
    (await offlineStore.getMatch(params.matchId)) || {
      _id: params.matchId,
      players: [params.userId],
      turn_user_id: params.userId,
      turn_number: 0,
      status: 'active',
    };

  const now = Date.now();
  const newTurnNumber = (base.turn_number ?? 0) + 1;
  const players = Array.isArray(base.players) ? base.players : [];
  const currentTurnOwner = base.turn_user_id || players[0] || params.userId;
  const resolvedNextTurn =
    params.nextTurnUserId !== undefined && params.nextTurnUserId !== null
      ? params.nextTurnUserId
      : players.find((p: string) => p !== currentTurnOwner) || currentTurnOwner;

  const updatedStatus = params.status || base.status || 'active';
  const updatedWinnerId =
    params.winnerId !== undefined && params.winnerId !== null
      ? params.winnerId
      : base.winner_id;
  const updatedPreviewImage =
    params.previewImage !== undefined && params.previewImage !== null
      ? params.previewImage
      : base.preview_image;

  const optimisticMatch = {
    ...base,
    _id: params.matchId,
    previous_state: base.current_state,
    last_move: params.lastMove,
    current_state: params.currentState,
    turn_user_id: resolvedNextTurn,
    turn_number: newTurnNumber,
    status: updatedStatus,
    winner_id: updatedWinnerId,
    preview_image: updatedPreviewImage,
    updated_at: now,
    _pendingOfflineSync: true,
  };

  // Persist optimistic match immediately for instant UI & offline continuity
  await offlineStore.saveMatch(optimisticMatch, false);

  // Record local bot win immediately for offline & online unlock continuity
  if (
    updatedStatus === 'completed' &&
    (params.currentState?.vsBot || base?.current_state?.vsBot) &&
    updatedWinnerId &&
    players[0] &&
    updatedWinnerId === players[0] &&
    base?.game_type
  ) {
    const diff = String(
      params.currentState?.botDifficulty || base?.current_state?.botDifficulty || 'rookie'
    );
    const updatedUnlocks = offlineStore.recordBotWin(players[0], base.game_type, diff);
    if (isNetworkOnline()) {
      void api.syncBotUnlocks(players[0], updatedUnlocks);
    }
  }

  // Append local turn entry into cached turn history so Turn History drawer updates offline
  try {
    const existingTurns = await offlineStore.getMatchTurns(params.matchId);
    const localTurn = buildLocalTurnEntry(
      optimisticMatch,
      params.userId,
      newTurnNumber,
      updatedStatus,
      updatedWinnerId,
      now
    );
    const nextTurns = existingTurns.filter(
      (t) => t?.id !== localTurn.id && t?.turnIndex !== newTurnNumber
    );
    nextTurns.push(localTurn);
    await offlineStore.saveMatchTurns(params.matchId, nextTurns);
  } catch {
    // Non-blocking
  }

  const queuePayload = {
    matchId: params.matchId,
    turnNumber: newTurnNumber,
    userId: params.userId,
    lastMove: params.lastMove,
    currentState: params.currentState,
    nextTurnUserId: params.nextTurnUserId ?? null,
    status: params.status,
    winnerId: params.winnerId ?? null,
    previewImage: params.previewImage ?? null,
    createdAt: now,
  };

  if (!isNetworkOnline()) {
    offlineStore.enqueueTurn(queuePayload);
    return { queued: true, match: optimisticMatch };
  }

  try {
    const serverResult = await withTimeout(
      api.submitGameTurn({
        matchId: params.matchId,
        userId: params.userId,
        lastMove: params.lastMove,
        currentState: params.currentState,
        nextTurnUserId: params.nextTurnUserId,
        status: params.status,
        winnerId: params.winnerId,
        previewImage: params.previewImage,
        postMessageToChat: params.postMessageToChat,
      }),
      TURN_SUBMIT_TIMEOUT_MS,
      'submitGameTurn'
    );

    const confirmedTurn = serverResult?.turn_number ?? optimisticMatch.turn_number;
    offlineStore.pruneSyncedTurns(params.matchId, confirmedTurn);

    const finalMatch = serverResult
      ? await offlineStore.saveMatch(serverResult, true)
      : await offlineStore.saveMatch(
          { ...optimisticMatch, _pendingOfflineSync: false },
          false
        );

    return { queued: false, match: finalMatch || optimisticMatch };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || 'Network error');
    offlineStore.enqueueTurn({
      ...queuePayload,
      lastError: msg,
    });
    return { queued: true, match: optimisticMatch };
  }
}

export async function flushOfflineTurnQueue(): Promise<FlushQueueResult> {
  if (isFlushing || !isNetworkOnline()) {
    return {
      syncedCount: 0,
      remainingCount: offlineStore.getQueuedTurns().length,
    };
  }

  isFlushing = true;
  let syncedCount = 0;

  try {
    const queue: QueuedGameTurn[] = offlineStore
      .getQueuedTurns()
      .sort((a, b) => a.createdAt - b.createdAt || a.turnNumber - b.turnNumber);

    for (const item of queue) {
      if (!isNetworkOnline()) break;

      // Lightweight metadata pre-check to avoid re-submitting turns already on server
      try {
        const meta: any = await withTimeout<any>(
          (convex as any).query(convexApi.games.getMatchSyncMeta, {
            matchId: item.matchId as any,
          }),
          TURN_SUBMIT_TIMEOUT_MS,
          'getMatchSyncMeta'
        );
        if (
          meta &&
          typeof meta.turn_number === 'number' &&
          meta.turn_number >= item.turnNumber
        ) {
          offlineStore.pruneSyncedTurns(item.matchId, meta.turn_number);
          syncedCount += 1;
          continue;
        }
      } catch {
        // Ignore meta check error; fall through to submitGameTurn
      }

      try {
        const res = await withTimeout(
          api.submitGameTurn({
            matchId: item.matchId,
            userId: item.userId,
            lastMove: item.lastMove,
            currentState: item.currentState,
            nextTurnUserId: item.nextTurnUserId ?? undefined,
            status: item.status,
            winnerId: item.winnerId ?? undefined,
            previewImage: item.previewImage ?? undefined,
          }),
          TURN_SUBMIT_TIMEOUT_MS,
          'flushSubmitGameTurn'
        );

        offlineStore.removeQueuedTurn(item.queueId);
        if (res) {
          await offlineStore.saveMatch(res, true);
        }
        syncedCount += 1;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : String(err || 'Turn sync failed');
        // If the match no longer exists on the server, drop the dead turn instead of blocking the queue
        if (message.includes('Match not found')) {
          offlineStore.removeQueuedTurn(item.queueId);
          continue;
        }
        offlineStore.updateQueuedTurnError(item.queueId, message);
        // Preserve strict turn order by halting further syncs until connectivity stabilizes
        break;
      }
    }

    return {
      syncedCount,
      remainingCount: offlineStore.getQueuedTurns().length,
    };
  } finally {
    isFlushing = false;
  }
}

export function initOfflineSync(): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleOnline = () => {
    void flushOfflineTurnQueue();
  };

  const handleVisibilityChange = () => {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      isNetworkOnline() &&
      offlineStore.getQueuedTurns().length > 0
    ) {
      void flushOfflineTurnQueue();
    }
  };

  window.addEventListener('online', handleOnline);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  const intervalId = setInterval(() => {
    if (offlineStore.getQueuedTurns().length > 0 && isNetworkOnline()) {
      void flushOfflineTurnQueue();
    }
  }, SYNC_FLUSH_INTERVAL_MS);

  const initialTimer = setTimeout(() => {
    if (offlineStore.getQueuedTurns().length > 0 && isNetworkOnline()) {
      void flushOfflineTurnQueue();
    }
  }, INITIAL_FLUSH_DELAY_MS);

  return () => {
    window.removeEventListener('online', handleOnline);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    clearInterval(intervalId);
    clearTimeout(initialTimer);
  };
}
