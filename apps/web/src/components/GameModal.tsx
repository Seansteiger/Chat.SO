import React, { useState, useEffect, useRef, useCallback } from 'react';
import { convex, api as convexApi } from '../convex.js';
import { api } from '../services/api.js';
import { offlineStore } from '../services/offlineStore.js';
import { submitOrQueueGameTurn, isNetworkOnline } from '../services/offlineSync.js';
import {
  X,
  Volume2,
  VolumeX,
  RotateCcw,
  Loader2,
  History,
  Clock,
  Maximize2,
  Minimize2,
  Play,
} from 'lucide-react';
import { GameType } from '@chatso/shared';

const REPLAYABLE_GAMES = new Set<string>([
  'pool_8ball',
  'connect4',
  'chess',
  'archery',
]);

export interface GameModalProps {
  matchId: string | null;
  currentUserId: string;
  onClose: () => void;
  onSwitchMatch?: (newMatchId: string) => void;
}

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

export const GameModal: React.FC<GameModalProps> = ({
  matchId,
  currentUserId,
  onClose,
  onSwitchMatch,
}) => {
  const [match, setMatch] = useState<any | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    return localStorage.getItem('chatso_games_muted') === 'true';
  });
  const [isRematching, setIsRematching] = useState(false);
  const [iframeReady, setIframeReady] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [turns, setTurns] = useState<any[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastSentTurnRef = useRef<number>(-1);
  const hasSentInitRef = useRef<boolean>(false);
  const matchRef = useRef<any>(null);
  matchRef.current = match;

  // Hydrate cached turn history immediately & sync from Convex when online
  useEffect(() => {
    if (!matchId) {
      setTurns([]);
      return;
    }
    let isSubscribed = true;
    (async () => {
      try {
        const cachedTurns = await offlineStore.getMatchTurns(matchId);
        if (isSubscribed && cachedTurns.length > 0) {
          setTurns(cachedTurns);
        }
      } catch {}

      if (!isNetworkOnline()) return;

      try {
        const res = await (convex as any).query(convexApi.games.getMatchTurns, {
          matchId: matchId as any,
        });
        if (!isSubscribed || !Array.isArray(res)) return;

        const queuedTurns = offlineStore.getQueuedTurns(matchId);
        let mergedTurns = res;
        if (queuedTurns.length > 0) {
          const existingCached = await offlineStore.getMatchTurns(matchId);
          const maxServerIdx = res.reduce(
            (max: number, t: any) =>
              Math.max(max, typeof t?.turnIndex === 'number' ? t.turnIndex : -1),
            -1
          );
          const queuedTurnNumbers = new Set(queuedTurns.map((q) => q.turnNumber));
          const newerLocal = existingCached.filter(
            (t: any) =>
              (t?._pendingOfflineSync || String(t?.id || '').startsWith('local-turn-')) &&
              (queuedTurnNumbers.has(t?.turnIndex) ||
                (typeof t?.turnIndex === 'number' && t.turnIndex > maxServerIdx)) &&
              !res.some(
                (r: any) =>
                  r?.id === t?.id ||
                  (r?.turnIndex != null && r.turnIndex === t?.turnIndex)
              )
          );
          if (newerLocal.length > 0) {
            mergedTurns = [...res, ...newerLocal];
          }
        }

        if (isSubscribed) {
          setTurns(mergedTurns);
        }
        await offlineStore.saveMatchTurns(matchId, mergedTurns);
      } catch (err) {
        console.warn('[GameModal] Failed to load turn history:', err);
      }
    })();

    return () => {
      isSubscribed = false;
    };
  }, [matchId, match?.turn_number, isHistoryOpen]);

  // Formats payload for GameBridge.js
  const formatMatchPayload = useCallback(
    (m: any) => {
      if (!m) return null;
      const rawPlayers = Array.isArray(m.players) ? [...m.players] : [];
      const players =
        rawPlayers.length >= 2 && rawPlayers[0] === rawPlayers[1]
          ? [rawPlayers[0], 'solo_player_2']
          : rawPlayers;
      const isBotMatch = Boolean(
        m.current_state?.vsBot || m.current_state?.matchMode === 'bot'
      );
      const isSolo =
        !isBotMatch &&
        Array.isArray(m.players) &&
        m.players.length >= 2 &&
        (m.players[0] === m.players[1] || m.players[1] === 'solo_player_2');

      return {
        matchId: m._id,
        myUserId: isSolo ? m.turn_user_id : currentUserId,
        realUserId: currentUserId,
        players: players || [],
        playerProfiles: m.playerProfiles || [],
        turnUserId: m.turn_user_id,
        turnNumber: m.turn_number ?? 0,
        status: m.status || 'active',
        winnerId: m.winner_id || null,
        previousState: m.previous_state || null,
        lastMove: m.last_move || null,
        currentState: m.current_state || null,
        isSolo,
        isBotMatch,
        botDifficulty: m.current_state?.botDifficulty || 'rookie',
        passAndPlay: isSolo,
        muted: isMuted,
      };
    },
    [currentUserId, isMuted]
  );

  // Hydrate offline cache immediately, subscribe to reactive Convex watchQuery & lightweight 10s meta fallback
  useEffect(() => {
    hasSentInitRef.current = false;
    lastSentTurnRef.current = -1;
    setIframeReady(false);
    if (!matchId) {
      setMatch(null);
      return;
    }

    let isSubscribed = true;

    // 1. Immediate offline hydration for match & turn history
    void offlineStore.getMatch(matchId).then((cached) => {
      if (!isSubscribed || !cached) return;
      setMatch((prev: any) => {
        if (!prev || (cached.turn_number ?? 0) >= (prev.turn_number ?? 0)) {
          return cached;
        }
        return prev;
      });
    });

    void offlineStore.getMatchTurns(matchId).then((cachedTurns) => {
      if (isSubscribed && cachedTurns.length > 0) {
        setTurns((prev) => (prev.length === 0 ? cachedTurns : prev));
      }
    });

    // 2. Subscribe to local match updates
    const unsubMatchUpdated = offlineStore.onMatchUpdated(matchId, (updated) => {
      if (isSubscribed && updated) {
        setMatch(updated);
      }
    });

    // 3. Reactive Convex watchQuery merged with offline queue
    const applyServerMatch = async (res: any) => {
      if (!isSubscribed || !res) return;
      const optimisticMerged = offlineStore.mergeMatchWithQueue(res);
      setMatch(optimisticMerged);
      const merged = await offlineStore.saveMatch(res, true);
      if (isSubscribed && merged) {
        setMatch(merged);
      }
    };

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.games.getMatch, {
        matchId: matchId as any,
      });

      const initial = watch.localQueryResult();
      if (initial !== undefined) {
        void applyServerMatch(initial);
      }

      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (res !== undefined) {
          void applyServerMatch(res);
        }
      });
    } catch (err) {
      console.warn('[GameModal] watchQuery error:', err);
    }

    // 4. Data-saver 10s fallback check (~70 bytes) ONLY when online; fetches full match only on turn/status delta
    const pollInterval = setInterval(async () => {
      if (!isNetworkOnline()) return;
      try {
        const meta = await (convex as any).query(convexApi.games.getMatchSyncMeta, {
          matchId: matchId as any,
        });
        if (!meta || !isSubscribed) return;

        const currentTurn = matchRef.current?.turn_number ?? 0;
        const currentStatus = matchRef.current?.status;
        if ((meta.turn_number ?? 0) > currentTurn || meta.status !== currentStatus) {
          const fresh = await (convex as any).query(convexApi.games.getMatch, {
            matchId: matchId as any,
          });
          if (fresh && isSubscribed) {
            await applyServerMatch(fresh);
          }
        }
      } catch {}
    }, 10000);

    return () => {
      isSubscribed = false;
      if (unsub) unsub();
      unsubMatchUpdated();
      clearInterval(pollInterval);
    };
  }, [matchId]);

  // Sync browser native fullscreen state & exit safely on close
  useEffect(() => {
    const handleFsChange = () => {
      const fsEl =
        document.fullscreenElement || (document as any).webkitFullscreenElement;
      if (!fsEl) {
        setIsFullscreen(false);
        try {
          (screen.orientation as any)?.unlock?.();
        } catch {}
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const container = modalContainerRef.current;
    const entering = !isFullscreen;
    setIsFullscreen(entering);

    if (entering) {
      try {
        if (container?.requestFullscreen) {
          await container.requestFullscreen();
        } else if ((container as any)?.webkitRequestFullscreen) {
          await (container as any).webkitRequestFullscreen();
        }
      } catch {
        // iOS Safari falls back smoothly to CSS 100dvh edge-to-edge immersive mode
      }
      // On mobile Pool, gently request landscape orientation if browser allows it
      if (matchRef.current?.game_type === 'pool_8ball') {
        try {
          await (screen.orientation as any)?.lock?.('landscape');
        } catch {}
      }
    } else {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
      } catch {}
      try {
        (screen.orientation as any)?.unlock?.();
      } catch {}
    }
  }, [isFullscreen]);

  const handleCloseModal = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      }
    } catch {}
    try {
      (screen.orientation as any)?.unlock?.();
    } catch {}
    setIsFullscreen(false);
    onClose();
  }, [onClose]);

  // Handle ESC key to dismiss modal or history
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isHistoryOpen) {
          setIsHistoryOpen(false);
        } else if (isFullscreen) {
          toggleFullscreen();
        } else {
          handleCloseModal();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCloseModal, isHistoryOpen, isFullscreen, toggleFullscreen]);

  // Live WebSocket / Reactive Convex Handoff:
  // When match.turn_number advances from the server while modal is open,
  // notify the iframe so the opponent's move plays live without closing modal!
  useEffect(() => {
    if (!match || !iframeReady || !iframeRef.current?.contentWindow) return;

    const payload = formatMatchPayload(match);
    if (!payload) return;

    const currentTurn = match.turn_number ?? 0;

    if (!hasSentInitRef.current) {
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'INIT_MATCH',
          payload,
        },
        '*'
      );
      hasSentInitRef.current = true;
      lastSentTurnRef.current = currentTurn;
    } else if (currentTurn > lastSentTurnRef.current) {
      lastSentTurnRef.current = currentTurn;
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'OPPONENT_MOVED',
          payload,
        },
        '*'
      );
    }
  }, [match, iframeReady, formatMatchPayload]);

  // Handle bidirectional postMessage events from the game iframe
  useEffect(() => {
    const handleWindowMessage = async (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      switch (data.type) {
        case 'GAME_READY': {
          setIframeReady(true);
          if (match && iframeRef.current?.contentWindow) {
            const payload = formatMatchPayload(match);
            if (payload) {
              iframeRef.current.contentWindow.postMessage(
                {
                  type: 'INIT_MATCH',
                  payload,
                },
                '*'
              );
              hasSentInitRef.current = true;
              lastSentTurnRef.current = match.turn_number ?? 0;
            }
          }
          break;
        }

        case 'COMMIT_TURN': {
          if (!data.payload) return;
          const {
            lastMove,
            currentState,
            nextTurnUserId,
            status,
            winnerId,
            previewImage,
          } = data.payload;

          const currentMatch = matchRef.current || match;
          const targetMatchId = currentMatch?._id || matchId;
          if (!targetMatchId) return;

          const currentTurnNumber = currentMatch?.turn_number ?? 0;
          const newTurnNumber = currentTurnNumber + 1;

          // Immediately update local React match state optimistically BEFORE await api.submitGameTurn(...)
          setMatch((prev: any) => {
            if (!prev) return prev;
            const players = Array.isArray(prev.players) ? prev.players : [];
            const nextTurn =
              nextTurnUserId ||
              players.find((id: string) => id !== prev.turn_user_id) ||
              prev.turn_user_id;
            return {
              ...prev,
              turn_number: newTurnNumber,
              turn_user_id: nextTurn,
              previous_state: prev.current_state,
              last_move: lastMove,
              current_state: currentState,
              status: status || prev.status,
              winner_id: winnerId || prev.winner_id,
              preview_image: previewImage || prev.preview_image,
              updated_at: Date.now(),
            };
          });

          // Prevent sending duplicate OPPONENT_MOVED back to self for the turn just committed
          lastSentTurnRef.current = newTurnNumber;

          try {
            const result = await submitOrQueueGameTurn({
              matchId: targetMatchId,
              userId: data.payload.userId || currentMatch?.turn_user_id || currentUserId,
              lastMove,
              currentState,
              nextTurnUserId,
              status,
              winnerId,
              previewImage,
              match: currentMatch,
            });
            if (result?.match) {
              setMatch(result.match);
            }
            const updatedTurns = await offlineStore.getMatchTurns(targetMatchId);
            setTurns(updatedTurns);
          } catch (err) {
            console.error('[GameModal] Failed to submit or queue turn:', err);
          }
          break;
        }

        default:
          break;
      }
    };

    window.addEventListener('message', handleWindowMessage);
    return () => window.removeEventListener('message', handleWindowMessage);
  }, [match, matchId, currentUserId, formatMatchPayload]);

  // Replay most recent turn inside iframe
  const handleReplayLastTurn = useCallback(() => {
    if (!iframeRef.current?.contentWindow) return;
    setIsHistoryOpen(false);
    iframeRef.current.contentWindow.postMessage(
      { type: 'REPLAY_LAST_TURN' },
      '*'
    );
  }, []);

  // Toggle Mute Audio
  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    localStorage.setItem('chatso_games_muted', String(nextMuted));
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'SET_MUTED',
          payload: { muted: nextMuted },
        },
        '*'
      );
    }
  };

  // Rematch action
  const handleRematch = async () => {
    if (!match || isRematching) return;
    try {
      setIsRematching(true);
      const newMatch = await api.rematchGame(match._id, currentUserId);
      if (newMatch && newMatch._id) {
        if (onSwitchMatch) {
          onSwitchMatch(newMatch._id);
        }
      }
    } catch (err) {
      console.error('[GameModal] Rematch error:', err);
    } finally {
      setIsRematching(false);
    }
  };

  if (!matchId) return null;

  const gameType = (match?.game_type as GameType) || 'pool_8ball';
  const gameTitle = GAME_TITLES[gameType] || 'Mini-Game';

  const isBotMatch = Boolean(
    match?.current_state?.vsBot || match?.current_state?.matchMode === 'bot'
  );
  const canReplayLastTurn = Boolean(
    (match?.turn_number ?? 0) > 0 &&
      match?.last_move &&
      REPLAYABLE_GAMES.has(gameType)
  );

  return (
    <div
      ref={modalContainerRef}
      className="fixed inset-0 w-screen h-[100dvh] z-50 flex flex-col bg-[#09090b] animate-in fade-in duration-150 select-none overflow-hidden"
    >
      {/* Top Header Bar: Full 40px bar normally, or compact floating corner controls in Fullscreen */}
      <div
        className={
          isFullscreen
            ? 'fixed top-[max(env(safe-area-inset-top),8px)] right-[max(env(safe-area-inset-right),8px)] z-30 flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#09090b]/75 backdrop-blur-md border border-white/[0.1] shadow-lg'
            : 'w-full h-10 px-3 sm:px-4 bg-[#09090b] border-b border-white/[0.06] flex items-center justify-between z-10 shrink-0'
        }
      >
        {/* Left: Clean Game Title (hidden in immersive fullscreen to maximize viewport) */}
        {!isFullscreen && (
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold tracking-tight text-zinc-200 truncate">
              {gameTitle}
            </h2>
          </div>
        )}

        {/* Right: Minimal Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Replay Most Recent Turn */}
          {canReplayLastTurn && (
            <button
              type="button"
              onClick={handleReplayLastTurn}
              className="px-2 py-1 rounded-md text-[11px] font-medium border flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[transform,background-color,border-color] duration-150 ease-out bg-white/[0.04] hover:bg-white/[0.1] text-zinc-200 hover:text-white border-white/[0.08]"
              title="Replay most recent turn"
            >
              <Play className="w-3 h-3 text-emerald-400 fill-current" />
              <span className={isFullscreen ? 'hidden sm:inline' : ''}>
                Replay
              </span>
            </button>
          )}

          {/* Bot Mode Badge (private chat) */}
          {isBotMatch && (
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              {String(match?.current_state?.botDifficulty || 'rookie')} Bot
            </span>
          )}

          {/* Turn History Toggle Button */}
          <button
            type="button"
            onClick={() => setIsHistoryOpen((v) => !v)}
            className={`px-2 py-1 rounded-md text-[11px] font-medium border flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[transform,background-color,border-color] duration-150 ease-out ${
              isHistoryOpen
                ? 'bg-zinc-800 text-zinc-100 border-white/20'
                : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border-white/[0.06]'
            }`}
            title="View Turn History"
          >
            <History className="w-3.5 h-3.5 text-zinc-400" />
            <span className={isFullscreen ? 'hidden sm:inline' : ''}>
              Turn #{match?.turn_number ?? 0}
            </span>
          </button>

          {/* Rematch button (if match completed) */}
          {match?.status === 'completed' && (
            <button
              type="button"
              onClick={handleRematch}
              disabled={isRematching}
              className="bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs px-2.5 py-1 rounded-md active:scale-[0.98] transition-[transform,background-color] duration-150 ease-out flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Play a Rematch"
            >
              {isRematching ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RotateCcw className="w-3 h-3" />
              )}
              <span>Rematch</span>
            </button>
          )}

          {/* Mute Audio Toggle */}
          <button
            type="button"
            onClick={toggleMute}
            className="w-7 h-7 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-zinc-400 hover:text-zinc-200 flex items-center justify-center cursor-pointer active:scale-[0.98] transition-[transform,background-color,border-color] duration-150 ease-out"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </button>

          {/* Fullscreen Toggle Button */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer active:scale-[0.98] transition-[transform,background-color,border-color] duration-150 ease-out ${
              isFullscreen
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
            }`}
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Close Modal Button */}
          <button
            type="button"
            onClick={handleCloseModal}
            className="w-7 h-7 rounded-md bg-white/[0.04] hover:bg-rose-500/20 hover:text-rose-300 border border-white/[0.06] text-zinc-400 hover:border-rose-500/30 flex items-center justify-center cursor-pointer active:scale-[0.98] transition-[transform,background-color,border-color] duration-150 ease-out"
            title="Close Game (ESC)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Interactive Game Viewport (Iframe Sandbox) */}
      <div
        className={`flex-1 w-full relative bg-[#09090b] flex items-center justify-center overflow-hidden ${
          isFullscreen ? 'h-full' : 'h-[calc(100%-40px)]'
        }`}
      >
        {match ? (
          <iframe
            ref={iframeRef}
            src={`/games/${match.game_type}/index.html?v=18`}
            title={gameTitle}
            className="w-full h-full border-none shadow-2xl bg-transparent"
            allow="autoplay; fullscreen"
            allowFullScreen
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-zinc-400 gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-zinc-400" />
            <p className="text-xs font-medium text-zinc-400 tracking-tight">
              Loading...
            </p>
          </div>
        )}

        {/* Turn History Drawer Overlay */}
        {isHistoryOpen && (
          <div
            className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-150"
            onClick={() => setIsHistoryOpen(false)}
          >
            <div
              className="w-full max-w-xs sm:max-w-sm h-full bg-[#0e0e11] border-l border-white/[0.08] flex flex-col shadow-2xl animate-in slide-in-from-right duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drawer Header */}
              <div className="h-11 px-3.5 border-b border-white/[0.06] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-emerald-400" />
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-100">
                      Turn History
                    </h3>
                    <p className="text-[10px] text-zinc-400">
                      {match?.turn_number ?? 0} {match?.turn_number === 1 ? 'turn' : 'turns'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  className="w-7 h-7 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-zinc-400 hover:text-zinc-200 flex items-center justify-center cursor-pointer transition-colors"
                  title="Close History"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Turn List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {turns.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-zinc-500 text-xs">
                    <Clock className="w-6 h-6 mb-2 stroke-[1.5]" />
                    <span>No turns yet</span>
                  </div>
                ) : (
                  turns.map((t, idx) => {
                    const isLatest = idx === turns.length - 1;
                    return (
                      <div
                        key={t.id || idx}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                          isLatest
                            ? 'bg-emerald-500/[0.08] border-emerald-500/30 text-zinc-100'
                            : 'bg-white/[0.02] border-white/[0.05] text-zinc-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-[10px] font-bold shrink-0 ${
                              isLatest
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : 'bg-zinc-800 text-zinc-400 border border-white/[0.06]'
                            }`}
                          >
                            T{idx}
                          </div>
                          <div className="min-w-0 truncate">
                            <span className="font-medium text-zinc-200 truncate block">
                              {t.senderName}
                            </span>
                            <p className="text-[10px] text-zinc-400 truncate">
                              {t.content}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          {isLatest && canReplayLastTurn && (
                            <button
                              type="button"
                              onClick={handleReplayLastTurn}
                              className="px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                              title="Replay this turn"
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>Replay</span>
                            </button>
                          )}
                          <div className="text-[10px] text-zinc-500 font-mono">
                            {new Date(t.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
