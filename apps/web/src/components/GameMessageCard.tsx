import React, { useState, useEffect } from 'react';
import { convex, api as convexApi } from '../convex.js';
import { api } from '../services/api.js';
import { offlineStore } from '../services/offlineStore.js';
import { Play, Eye, RotateCcw, Trophy, Swords, Loader2 } from 'lucide-react';
import { GameType } from '@chatso/shared';

export interface GameMessageCardProps {
  matchId: string;
  messageId: string;
  isLatestForMatch: boolean;
  isMe: boolean;
  currentUserId: string;
  onOpenModal: (matchId: string) => void;
  onRematch?: (newMatchId: string, gameType: string) => void;
}

const GAME_META: Record<
  GameType,
  {
    title: string;
    accentColor: string;
    fallbackLabel: string;
  }
> = {
  pool_8ball: {
    title: '8-Ball Pool',
    accentColor: '#10b981',
    fallbackLabel: 'Break Shot Ready',
  },
  connect4: {
    title: '4-in-a-Row',
    accentColor: '#3b82f6',
    fallbackLabel: 'Starting Grid',
  },
  chess: {
    title: 'Chess',
    accentColor: '#cbd5e1',
    fallbackLabel: 'Opening Setup',
  },
  archery: {
    title: 'Archery',
    accentColor: '#22c55e',
    fallbackLabel: 'Round 1 • 30m Range',
  },
  wordle: {
    title: 'Wordle Duel',
    accentColor: '#10b981',
    fallbackLabel: 'Row 1 • 6 Guesses',
  },
  flagged: {
    title: 'Flagged',
    accentColor: '#ef4444',
    fallbackLabel: 'Round 1',
  },
  mind_meld: {
    title: 'Mind Meld',
    accentColor: '#10b981',
    fallbackLabel: 'Round 1',
  },
  mutual_unlock: {
    title: 'Mutual Unlock',
    accentColor: '#f59e0b',
    fallbackLabel: 'Round 1',
  },
  first_impressions: {
    title: 'First Impressions',
    accentColor: '#f97316',
    fallbackLabel: 'Dossier Ready',
  },
  two_truths: {
    title: 'Two Truths & a Wager',
    accentColor: '#ef4444',
    fallbackLabel: '100 Chips',
  },
  pass_the_aux: {
    title: 'Pass the Aux',
    accentColor: '#06b6d4',
    fallbackLabel: 'Track 1',
  },
  camera_roulette: {
    title: 'Camera Roulette',
    accentColor: '#ec4899',
    fallbackLabel: 'Photo 1',
  },
  hot_takes: {
    title: 'Hot Takes',
    accentColor: '#eab308',
    fallbackLabel: 'Case 1',
  },
  coop_draft: {
    title: 'Co-Op Draft',
    accentColor: '#3b82f6',
    fallbackLabel: 'Slot 1/6',
  },
  plot_twist: {
    title: 'Plot Twist',
    accentColor: '#f43f5e',
    fallbackLabel: 'Act I/VI',
  },
};

const COOP_GAMES = new Set<GameType>([
  'flagged',
  'mind_meld',
  'mutual_unlock',
  'first_impressions',
  'camera_roulette',
  'coop_draft',
  'plot_twist',
]);

const SOCIAL_STATUS_GAMES = new Set<GameType>([
  'flagged',
  'mind_meld',
  'mutual_unlock',
  'first_impressions',
  'two_truths',
  'pass_the_aux',
  'camera_roulette',
  'hot_takes',
  'coop_draft',
  'plot_twist',
]);

function getDynamicSocialStatusLabel(
  gameType: GameType,
  cs: Record<string, any>,
  matchStatus: string
): string | null {
  switch (gameType) {
    case 'flagged': {
      const flaggedRound =
        cs.round ||
        cs.pending_round?.round ||
        Math.min(5, (cs.completedRoundsCount || 0) + 1) ||
        1;
      const flaggedCompletedCount =
        cs.completedRoundsCount ||
        (Array.isArray(cs.history) ? cs.history.length : 0);
      const flaggedSyncPoints =
        typeof cs.syncPoints === 'number' ? cs.syncPoints : 0;
      const flaggedSyncPct =
        flaggedCompletedCount > 0
          ? Math.round((flaggedSyncPoints / flaggedCompletedCount) * 100)
          : null;

      if (matchStatus === 'completed') return `${flaggedSyncPct ?? 0}% Synced`;
      if (flaggedSyncPct !== null)
        return `Round ${flaggedRound} • ${flaggedSyncPct}% Synced`;
      if (cs.pending_round) return `Round ${flaggedRound} • Locked`;
      return 'Round 1';
    }
    case 'mind_meld': {
      const round = cs.round || 1;
      const totalScore = typeof cs.totalScore === 'number' ? cs.totalScore : 0;
      return `Round ${round}/4 • ${totalScore} pts`;
    }
    case 'mutual_unlock': {
      const round = cs.round || 1;
      const tier = cs.tier || 'Warm-Up';
      return `Round ${round}/4 • ${tier}`;
    }
    case 'first_impressions': {
      return cs.intuitionScore != null
        ? `${cs.intuitionScore}% Intuition`
        : '4-Prompt Dossier';
    }
    case 'two_truths': {
      const round = cs.round || 1;
      return `Round ${round}/4 • Chip Duel`;
    }
    case 'pass_the_aux': {
      const round = cs.round || 1;
      return `Round ${round}/3 • Aux Duel`;
    }
    case 'camera_roulette': {
      if (matchStatus === 'completed') {
        const pts = typeof cs.score === 'number' ? cs.score : 0;
        return `${pts}/6 pts`;
      }
      const round = cs.round || 1;
      return `Round ${round}/3`;
    }
    case 'hot_takes': {
      if (matchStatus === 'completed') return '3/3 Cases';
      const round = cs.round || 1;
      return `Case ${round}/3`;
    }
    case 'coop_draft': {
      const count = Array.isArray(cs.slots) ? cs.slots.length : 0;
      return `Loadout ${count}/6`;
    }
    case 'plot_twist': {
      if (matchStatus === 'completed') return 'FIN • 6/6 Acts';
      const act =
        cs.act || (Array.isArray(cs.entries) ? cs.entries.length : 0) + 1;
      return `Act ${act}/6`;
    }
    default:
      return null;
  }
}

export const GameMessageCard: React.FC<GameMessageCardProps> = ({
  matchId,
  messageId: _messageId,
  isLatestForMatch,
  isMe: _isMe,
  currentUserId,
  onOpenModal,
  onRematch,
}) => {
  const [match, setMatch] = useState<any | null>(null);
  const [isRematching, setIsRematching] = useState(false);

  // Hydrate offline snapshot + subscribe reactively to Convex game match and local offline updates
  useEffect(() => {
    if (!matchId) return;

    let active = true;

    // 1. Immediate offline hydration so chat feeds render instantly without hanging
    void offlineStore.getMatch(matchId).then((cached) => {
      if (!active || !cached) return;
      setMatch((prev: any) => {
        if (!prev || (cached.turn_number ?? 0) >= (prev.turn_number ?? 0)) {
          return cached;
        }
        return prev;
      });
    });

    // 2. Listen for immediate offline turn updates
    const unsubMatchUpdated = offlineStore.onMatchUpdated(matchId, (updated) => {
      if (active && updated) {
        setMatch(updated);
      }
    });

    // 3. Reactive Convex watchQuery merged safely with offline queue
    const applyServerMatch = (res: any) => {
      if (!active || !res) return;
      const merged = offlineStore.mergeMatchWithQueue(res);
      setMatch(merged);
      void offlineStore.saveMatch(res, true).then((saved) => {
        if (active && saved) {
          setMatch(saved);
        }
      });
    };

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.games.getMatch, {
        matchId: matchId as any,
      });

      const initial = watch.localQueryResult();
      if (initial !== undefined) {
        applyServerMatch(initial);
      }

      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (res !== undefined) {
          applyServerMatch(res);
        }
      });
    } catch (err) {
      console.warn('[GameMessageCard] Watch match error:', err);
    }

    return () => {
      active = false;
      if (unsub) unsub();
      unsubMatchUpdated();
    };
  }, [matchId]);

  const gameType = (match?.game_type as GameType) || 'pool_8ball';
  const meta = GAME_META[gameType] || {
    title: 'Mini-Game',
    accentColor: '#10b981',
    fallbackLabel: 'Game Cartridge',
  };

  // If match has not loaded yet, render a subtle neutral shimmer placeholder
  if (!match) {
    return (
      <div className="w-[288px] sm:w-[300px] h-[180px] rounded-[18px] p-2.5 bg-[#0e0e11] border border-white/[0.08] flex items-center justify-center text-xs text-zinc-400">
        <Loader2 className="w-4 h-4 animate-spin mr-2 text-zinc-400" />
        <span className="font-medium">Loading match...</span>
      </div>
    );
  }

  const turnNumber = match.turn_number ?? 0;
  const isBotMatch = Boolean(
    match.current_state?.vsBot || match.current_state?.matchMode === 'bot'
  );
  const isSolo =
    !isBotMatch &&
    Array.isArray(match.players) &&
    match.players.length >= 2 &&
    (match.players[0] === match.players[1] || match.players[1] === 'solo_player_2');
  const isMyTurn = match.status === 'active' && (match.turn_user_id === currentUserId || isSolo);

  // Only display the current active turn in the chat. Prior turn messages are hidden to keep the chat clean.
  if (!isLatestForMatch) {
    return null;
  }

  // 2. Full Apple iMessage GamePigeon Card
  const playerProfiles: Array<{
    id: string;
    displayName: string;
    username: string;
    avatarUrl?: string | null;
  }> = match.playerProfiles || [];

  const opponentProfile =
    playerProfiles.find((p) => p.id !== currentUserId) ||
    playerProfiles[0] || { displayName: 'Opponent' };

  const winnerProfile =
    match.winner_id && match.winner_id !== 'draw'
      ? playerProfiles.find((p) => p.id === match.winner_id)
      : null;

  const cs = match.current_state || {};
  const socialStatusLabel = getDynamicSocialStatusLabel(
    gameType,
    cs,
    match.status
  );

  const handleRematchClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRematching) return;
    try {
      setIsRematching(true);
      const newMatch = await api.rematchGame(matchId, currentUserId);
      if (newMatch && newMatch._id) {
        if (onRematch) {
          onRematch(newMatch._id, match.game_type);
        } else {
          onOpenModal(newMatch._id);
        }
      }
    } catch (err) {
      console.error('[GameMessageCard] Rematch error:', err);
    } finally {
      setIsRematching(false);
    }
  };

  return (
    <div
      onClick={() => onOpenModal(matchId)}
      className="w-[288px] sm:w-[300px] rounded-[18px] p-2.5 bg-[#0e0e11] border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_12px_28px_-6px_rgba(0,0,0,0.6)] transition-[transform,border-color] duration-150 ease-out hover:border-white/[0.16] active:scale-[0.99] cursor-pointer select-none text-white group"
    >
      {/* Card Header Banner */}
      <div className="flex items-center justify-between px-1 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: meta.accentColor }}
          />
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-zinc-100 tracking-[-0.01em] truncate leading-tight">
              {meta.title}
            </h4>
            <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums uppercase text-zinc-400">
              <span>TURN {String(turnNumber).padStart(2, '0')}</span>
              <span className="text-zinc-600">•</span>
              <span className="truncate">
                {match.status === 'completed'
                  ? 'Completed'
                  : isMyTurn
                  ? 'Your turn'
                  : isBotMatch
                  ? 'Bot turn'
                  : 'Opponent turn'}
              </span>
            </div>
          </div>
        </div>

        {/* Overlapping Player Avatars */}
        <div className="flex items-center -space-x-1.5 shrink-0 pl-2">
          {playerProfiles.slice(0, 2).map((player, idx) => {
            const hasTurn =
              match.status === 'active' && match.turn_user_id === player.id;
            return (
              <div
                key={player.id || idx}
                className={`w-6 h-6 rounded-full overflow-hidden border border-[#0e0e11] bg-zinc-800 flex items-center justify-center text-[10px] font-medium text-zinc-200 shadow-xs ${
                  hasTurn
                    ? 'ring-[1.5px] ring-emerald-400 z-10'
                    : 'opacity-70'
                }`}
                title={player.displayName}
              >
                {player.avatarUrl ? (
                  <img
                    src={player.avatarUrl}
                    alt={player.displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{(player.displayName || 'P').charAt(0).toUpperCase()}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Canvas Preview Area (Concentric 8px inner: 18px outer - 10px padding = 8px) */}
      <div className="aspect-video w-full rounded-[8px] overflow-hidden relative bg-black/60 border border-white/[0.08] shadow-inner">
        {match.preview_image ? (
          <img
            src={match.preview_image}
            alt="Game Board Live Preview"
            className="w-full h-full object-cover"
          />
        ) : (
          /* Bespoke stylized vector preview for Turn 0 / freshly created cartridges */
          <div className="w-full h-full relative flex items-center justify-center overflow-hidden">
            {gameType === 'pool_8ball' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <rect width="280" height="157.5" fill="#044e3b" />
                <rect x="14" y="14" width="252" height="129.5" rx="6" stroke="#065f46" strokeWidth="2" />
                <circle cx="16" cy="16" r="10" fill="#021c15" />
                <circle cx="140" cy="14" r="8" fill="#021c15" />
                <circle cx="264" cy="16" r="10" fill="#021c15" />
                <circle cx="16" cy="141.5" r="10" fill="#021c15" />
                <circle cx="140" cy="143.5" r="8" fill="#021c15" />
                <circle cx="264" cy="141.5" r="10" fill="#021c15" />
                <polygon points="180,78.75 220,55 220,102.5" fill="#022c22" opacity="0.6" />
                <circle cx="185" cy="78.75" r="7" fill="#fbbf24" stroke="#d97706" />
                <circle cx="198" cy="71" r="7" fill="#dc2626" stroke="#991b1b" />
                <circle cx="198" cy="86.5" r="7" fill="#2563eb" stroke="#1d4ed8" />
                <circle cx="211" cy="63.5" r="7" fill="#9333ea" stroke="#6b21a8" />
                <circle cx="211" cy="78.75" r="7" fill="#0f172a" stroke="#334155" />
                <circle cx="211" cy="78.75" r="3" fill="#ffffff" />
                <circle cx="211" cy="94" r="7" fill="#ea580c" stroke="#c2410c" />
                <circle cx="75" cy="78.75" r="7.5" fill="#ffffff" stroke="#cbd5e1" />
                <line x1="25" y1="78.75" x2="63" y2="78.75" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            )}

            {gameType === 'connect4' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <rect width="280" height="157.5" fill="#0f172a" />
                <rect x="35" y="16" width="210" height="125.5" rx="10" fill="#1d4ed8" stroke="#3b82f6" strokeWidth="2" />
                {[0, 1, 2, 3, 4, 5, 6].map((col) =>
                  [0, 1, 2, 3, 4, 5].map((row) => {
                    const cx = 52 + col * 29.3;
                    const cy = 30 + row * 19.5;
                    const isRed = (col === 2 && row === 5) || (col === 3 && row === 4) || (col === 4 && row === 5);
                    const isYellow = (col === 3 && row === 5) || (col === 4 && row === 4);
                    return (
                      <circle
                        key={`${col}-${row}`}
                        cx={cx}
                        cy={cy}
                        r="7.5"
                        fill={isRed ? '#dc2626' : isYellow ? '#eab308' : '#0a1128'}
                      />
                    );
                  })
                )}
              </svg>
            )}

            {gameType === 'chess' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardChessBg" cx="50%" cy="45%" r="70%">
                    <stop offset="0%" stopColor="#161b26" />
                    <stop offset="100%" stopColor="#080a0f" />
                  </radialGradient>
                  <linearGradient id="cardChessGlassLight" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#f1f5f9" />
                    <stop offset="100%" stopColor="#cbd5e1" />
                  </linearGradient>
                  <linearGradient id="cardChessGlassDark" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#293548" />
                    <stop offset="100%" stopColor="#111827" />
                  </linearGradient>
                  <linearGradient id="cardCrystalPiece" x1="0.2" y1="0" x2="0.8" y2="1">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="55%" stopColor="#dbeafe" />
                    <stop offset="100%" stopColor="#94a3b8" />
                  </linearGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardChessBg)" />
                <rect x="72" y="10.75" width="136" height="136" rx="8" fill="#0d111a" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1" />
                <g transform="translate(75, 13.75)">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((row) =>
                    [0, 1, 2, 3, 4, 5, 6, 7].map((col) => {
                      const isLight = (row + col) % 2 === 0;
                      return (
                        <rect
                          key={`${row}-${col}`}
                          x={col * 16.25}
                          y={row * 16.25}
                          width="16.25"
                          height="16.25"
                          fill={isLight ? 'url(#cardChessGlassLight)' : 'url(#cardChessGlassDark)'}
                          stroke="#ffffff"
                          strokeOpacity={isLight ? 0.35 : 0.06}
                          strokeWidth="0.35"
                        />
                      );
                    })
                  )}
                  <polygon points="0,0 130,0 130,45 0,95" fill="#ffffff" opacity="0.06" />
                </g>
                <g transform="translate(140, 79)">
                  <path
                    d="M-16 26 C-16 22 -12 20 -10 19 L11 19 C13 20 17 22 17 26 C17 28 -16 28 -16 26 Z"
                    fill="url(#cardCrystalPiece)"
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M-10 19 C-13 12 -13 4 -11 -2 C-13 -4 -17 -5 -19 -8 L-20 -11 C-19 -14 -15 -15 -11 -17 C-9 -20 -6 -24 -4 -28 L-1 -25 L2 -27 C6 -23 11 -18 14 -11 C13 -8 15 -4 16 2 C17 8 15 15 11 19 Z"
                    fill="url(#cardCrystalPiece)"
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                  <circle cx="-8.5" cy="-14" r="1.4" fill="#0f172a" />
                </g>
              </svg>
            )}

            {gameType === 'archery' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <rect width="280" height="157.5" fill="#052e16" />
                <circle cx="140" cy="78.75" r="62" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
                <circle cx="140" cy="78.75" r="49.6" fill="#1e293b" stroke="#334155" strokeWidth="1" />
                <circle cx="140" cy="78.75" r="37.2" fill="#0284c7" stroke="#38bdf8" strokeWidth="1" />
                <circle cx="140" cy="78.75" r="24.8" fill="#dc2626" stroke="#f87171" strokeWidth="1" />
                <circle cx="140" cy="78.75" r="12.4" fill="#fbbf24" stroke="#fef08a" strokeWidth="1" />
                <circle cx="140" cy="78.75" r="4.5" fill="#f59e0b" />
                <line x1="140" y1="14" x2="140" y2="143.5" stroke="#ffffff" strokeWidth="0.8" opacity="0.3" />
                <line x1="75" y1="78.75" x2="205" y2="78.75" stroke="#ffffff" strokeWidth="0.8" opacity="0.3" />
              </svg>
            )}

            {gameType === 'wordle' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <rect width="280" height="157.5" fill="#09090b" />
                <g transform="translate(45, 28)">
                  {['S', 'P', 'A', 'R', 'K'].map((letter, i) => {
                    const fill = i === 0 ? '#10b981' : i === 1 ? '#f59e0b' : '#3f3f46';
                    return (
                      <g key={i} transform={`translate(${i * 38}, 0)`}>
                        <rect width="32" height="38" rx="5" fill={fill} stroke="#ffffff" strokeOpacity="0.15" />
                        <text x="16" y="26" textAnchor="middle" fill="#ffffff" fontWeight="bold" fontSize="18">
                          {letter}
                        </text>
                      </g>
                    );
                  })}
                  {['C', 'R', 'A', 'N', 'E'].map((letter, i) => {
                    const fill = i === 2 ? '#10b981' : '#27272a';
                    return (
                      <g key={i} transform={`translate(${i * 38}, 46)`}>
                        <rect width="32" height="38" rx="5" fill={fill} stroke="#ffffff" strokeOpacity="0.1" />
                        <text x="16" y="26" textAnchor="middle" fill="#ffffff" fontWeight="bold" fontSize="18">
                          {letter}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}

            {gameType === 'flagged' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardFlaggedBg" cx="50%" cy="40%" r="72%">
                    <stop offset="0%" stopColor="#1b1d28" />
                    <stop offset="100%" stopColor="#12131a" />
                  </radialGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardFlaggedBg)" />
                <rect x="79" y="24" width="122" height="64" rx="8" fill="#151720" stroke="#ffffff" strokeOpacity="0.06" />
                <rect x="74" y="20" width="132" height="64" rx="8" fill="#181a24" stroke="#ffffff" strokeOpacity="0.09" />
                <rect x="69" y="15" width="142" height="66" rx="9" fill="#1e202c" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1" />
                <line x1="78" y1="16" x2="202" y2="16" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1" strokeLinecap="round" />
                <rect x="83" y="27" width="28" height="4" rx="2" fill="#ef4444" opacity="0.9" />
                <rect x="83" y="39" width="114" height="5" rx="2.5" fill="#e4e4e7" opacity="0.82" />
                <rect x="83" y="49" width="92" height="5" rx="2.5" fill="#a1a1aa" opacity="0.45" />
                <rect x="83" y="59" width="66" height="4" rx="2" fill="#71717a" opacity="0.35" />

                <g transform="translate(80, 96)">
                  <rect width="34" height="22" rx="6" fill="#10b981" fillOpacity="0.18" stroke="#10b981" strokeOpacity="0.7" strokeWidth="1" />
                  <circle cx="17" cy="11" r="4.5" fill="#10b981" />
                </g>
                <g transform="translate(123, 96)">
                  <rect width="34" height="22" rx="6" fill="#d6c7b2" fillOpacity="0.18" stroke="#d6c7b2" strokeOpacity="0.7" strokeWidth="1" />
                  <circle cx="17" cy="11" r="4.5" fill="#d6c7b2" />
                </g>
                <g transform="translate(166, 96)">
                  <rect width="34" height="22" rx="6" fill="#ef4444" fillOpacity="0.2" stroke="#ef4444" strokeOpacity="0.78" strokeWidth="1" />
                  <circle cx="17" cy="11" r="4.5" fill="#ef4444" />
                </g>
              </svg>
            )}

            {gameType === 'mind_meld' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardMmBg" cx="50%" cy="68%" r="75%">
                    <stop offset="0%" stopColor="#162228" />
                    <stop offset="100%" stopColor="#090c12" />
                  </radialGradient>
                  <linearGradient id="cardMmWedge" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="60%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#f59e0b" />
                  </linearGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardMmBg)" />
                <path d="M 52 118 A 88 88 0 0 1 228 118" stroke="#1e293b" strokeWidth="22" strokeLinecap="round" />
                <path d="M 102 39 A 88 88 0 0 1 178 39" stroke="url(#cardMmWedge)" strokeWidth="22" />
                <path d="M 129 31 A 88 88 0 0 1 151 31" stroke="#fef08a" strokeWidth="22" strokeOpacity="0.85" />
                <path d="M 136 118 L 151 44 L 155 46 L 144 118 Z" fill="#e2e8f0" />
                <circle cx="140" cy="118" r="11" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2" />
                <circle cx="140" cy="118" r="4" fill="#10b981" />
              </svg>
            )}

            {gameType === 'mutual_unlock' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardMuBg" cx="50%" cy="45%" r="72%">
                    <stop offset="0%" stopColor="#1f1b16" />
                    <stop offset="100%" stopColor="#0b0c10" />
                  </radialGradient>
                  <linearGradient id="cardMuGold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardMuBg)" />
                <g transform="rotate(-5 140 78)">
                  <rect x="74" y="24" width="132" height="86" rx="10" fill="#161822" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.5" />
                </g>
                <rect x="72" y="30" width="136" height="88" rx="10" fill="#1c1d26" stroke="url(#cardMuGold)" strokeWidth="1.6" />
                <line x1="84" y1="31" x2="196" y2="31" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1" />
                <rect x="86" y="45" width="38" height="4.5" rx="2.25" fill="#f59e0b" opacity="0.8" />
                <rect x="86" y="98" width="68" height="4" rx="2" fill="#ffffff" opacity="0.16" />
                <g transform="translate(140, 74)">
                  <path d="M -11 -8 V -18 A 11 11 0 0 1 11 -18 V -13" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
                  <rect x="-18" y="-8" width="36" height="28" rx="6" fill="url(#cardMuGold)" />
                  <circle cx="0" cy="3" r="3.8" fill="#18181b" />
                  <path d="M -2 5 L 2 5 L 3 13 L -3 13 Z" fill="#18181b" />
                </g>
              </svg>
            )}

            {gameType === 'first_impressions' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardFiBg" cx="50%" cy="45%" r="72%">
                    <stop offset="0%" stopColor="#211917" />
                    <stop offset="100%" stopColor="#0e0e12" />
                  </radialGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardFiBg)" />
                <path
                  d="M 56 34 C 56 29 60 25 65 25 H 108 L 118 35 H 215 C 220 35 224 39 224 44 V 116 C 224 121 220 125 215 125 H 65 C 60 125 56 121 56 116 Z"
                  fill="#1f1c1a"
                  stroke="#78716c"
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                />
                <rect x="76" y="52" width="72" height="5" rx="2.5" fill="#e7e5e4" opacity="0.68" />
                <rect x="76" y="64" width="98" height="4.5" rx="2.25" fill="#a8a29e" opacity="0.36" />
                <rect x="76" y="75" width="80" height="4.5" rx="2.25" fill="#a8a29e" opacity="0.28" />
                <g transform="translate(108, 102) rotate(-9)">
                  <rect x="-32" y="-11" width="68" height="20" rx="3" fill="#dc2626" fillOpacity="0.18" stroke="#f97316" strokeWidth="1.5" />
                  <text x="2" y="3" textAnchor="middle" fontFamily="monospace" fontWeight="700" fontSize="9.5" fill="#fb923c">
                    DOSSIER
                  </text>
                </g>
                <g transform="translate(184, 84)">
                  <line x1="15" y1="15" x2="32" y2="32" stroke="#d97706" strokeWidth="6" strokeLinecap="round" />
                  <circle cx="0" cy="0" r="22" fill="#f97316" fillOpacity="0.14" stroke="#f59e0b" strokeWidth="3" />
                </g>
              </svg>
            )}

            {gameType === 'two_truths' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardTtBg" cx="50%" cy="45%" r="72%">
                    <stop offset="0%" stopColor="#231418" />
                    <stop offset="100%" stopColor="#0b0b0f" />
                  </radialGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardTtBg)" />
                <g transform="translate(88, 76) rotate(-14)">
                  <rect x="-24" y="-38" width="48" height="72" rx="6" fill="#18181f" stroke="#10b981" strokeWidth="1.6" />
                  <text x="0" y="5" textAnchor="middle" fontWeight="800" fontSize="20" fill="#34d399">1</text>
                </g>
                <g transform="translate(124, 70)">
                  <rect x="-24" y="-38" width="48" height="72" rx="6" fill="#1c1c24" stroke="#10b981" strokeWidth="1.6" />
                  <text x="0" y="5" textAnchor="middle" fontWeight="800" fontSize="20" fill="#34d399">2</text>
                </g>
                <g transform="translate(160, 77) rotate(14)">
                  <rect x="-24" y="-38" width="48" height="72" rx="6" fill="#20181b" stroke="#ef4444" strokeWidth="1.8" />
                  <text x="0" y="5" textAnchor="middle" fontWeight="800" fontSize="20" fill="#f87171">3</text>
                </g>
                <g transform="translate(206, 102)">
                  <ellipse cx="0" cy="10" rx="21" ry="8" fill="#7f1d1d" />
                  <ellipse cx="0" cy="3" rx="21" ry="8" fill="#dc2626" stroke="#fef2f2" strokeDasharray="5 3" strokeWidth="1.6" />
                  <ellipse cx="0" cy="-5" rx="21" ry="8" fill="#eab308" stroke="#fef3c7" strokeDasharray="5 3" strokeWidth="1.6" />
                  <ellipse cx="0" cy="-5" rx="12" ry="4.5" fill="#18181b" />
                  <text x="0" y="-3" textAnchor="middle" fontFamily="monospace" fontWeight="700" fontSize="7.5" fill="#fde68a">100</text>
                </g>
              </svg>
            )}

            {gameType === 'pass_the_aux' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardAuxBg" cx="45%" cy="50%" r="72%">
                    <stop offset="0%" stopColor="#12212a" />
                    <stop offset="100%" stopColor="#090c12" />
                  </radialGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardAuxBg)" />
                <g transform="translate(106, 78)">
                  <circle cx="0" cy="0" r="52" fill="#0f172a" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.2" />
                  <circle cx="0" cy="0" r="41" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1" />
                  <circle cx="0" cy="0" r="30" stroke="#06b6d4" strokeOpacity="0.26" strokeWidth="1" />
                  <circle cx="0" cy="0" r="16" fill="#06b6d4" />
                  <circle cx="0" cy="0" r="4.5" fill="#090c12" />
                </g>
                <g transform="translate(192, 112)">
                  <rect x="0" y="-34" width="8" height="34" rx="4" fill="#06b6d4" />
                  <rect x="13" y="-56" width="8" height="56" rx="4" fill="#22d3ee" />
                  <rect x="26" y="-42" width="8" height="42" rx="4" fill="#10b981" />
                  <rect x="39" y="-24" width="8" height="24" rx="4" fill="#06b6d4" />
                </g>
              </svg>
            )}

            {gameType === 'camera_roulette' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <defs>
                  <radialGradient id="cardCrBg" cx="50%" cy="45%" r="72%">
                    <stop offset="0%" stopColor="#261624" />
                    <stop offset="100%" stopColor="#0b0b10" />
                  </radialGradient>
                  <linearGradient id="cardCrSky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ec4899" />
                    <stop offset="55%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </linearGradient>
                </defs>
                <rect width="280" height="157.5" fill="url(#cardCrBg)" />
                <g transform="translate(140, 78) rotate(-4)">
                  <rect x="-46" y="-56" width="92" height="112" rx="6" fill="#f4f4f5" />
                  <rect x="-38" y="-48" width="76" height="72" rx="3" fill="url(#cardCrSky)" />
                  <circle cx="18" cy="-22" r="9" fill="#fef08a" />
                  <polygon points="-38,24 14,-6 38,24" fill="#0f172a" />
                  <rect x="-38" y="-48" width="38" height="72" fill="#0f172a" fillOpacity="0.45" />
                  <line x1="0" y1="-48" x2="0" y2="24" stroke="#ffffff" strokeOpacity="0.7" strokeDasharray="3 3" />
                </g>
                <g transform="translate(194, 102)">
                  <circle cx="0" cy="0" r="22" fill="#18181b" stroke="#e4e4e7" strokeWidth="2" />
                  <circle cx="0" cy="0" r="15" fill="#09090b" stroke="#ec4899" strokeWidth="1.5" />
                  <polygon points="0,-10 9,-3 6,8 -6,8 -9,-3" fill="#27272a" stroke="#f472b6" strokeWidth="1.2" />
                </g>
              </svg>
            )}

            {gameType === 'hot_takes' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <rect width="280" height="157.5" fill="#0e0f14" />
                <rect x="20" y="18" width="116" height="120" rx="8" fill="#10b981" fillOpacity="0.09" />
                <rect x="144" y="18" width="116" height="120" rx="8" fill="#ef4444" fillOpacity="0.09" />
                <rect x="137" y="30" width="6" height="90" rx="3" fill="#eab308" />
                <rect x="114" y="116" width="52" height="7" rx="3.5" fill="#eab308" />
                <line x1="78" y1="48" x2="202" y2="36" stroke="#eab308" strokeWidth="4" strokeLinecap="round" />
                <path d="M 60 82 H 96 A 18 11 0 0 1 60 82 Z" fill="#10b981" />
                <path d="M 184 70 H 220 A 18 11 0 0 1 184 70 Z" fill="#ef4444" />
              </svg>
            )}

            {gameType === 'coop_draft' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <rect width="280" height="157.5" fill="#0a0e16" />
                <rect x="44" y="20" width="192" height="116" rx="10" fill="#121824" stroke="#3b82f6" strokeOpacity="0.45" strokeWidth="1.5" />
                {[0, 1].map((row) =>
                  [0, 1, 2].map((col) => {
                    const x = 64 + col * 54;
                    const y = 36 + row * 46;
                    const active = (row === 0 && col < 2) || (row === 1 && col === 1);
                    const accent = row === 0 ? '#3b82f6' : '#10b981';
                    return (
                      <g key={`${row}-${col}`} transform={`translate(${x}, ${y})`}>
                        <rect
                          width="44"
                          height="34"
                          rx="6"
                          fill={active ? accent : '#1e293b'}
                          fillOpacity={active ? 0.28 : 0.9}
                          stroke={active ? accent : '#475569'}
                          strokeWidth="1.5"
                        />
                        <rect x="8" y="10" width="28" height="4" rx="2" fill={active ? '#e2e8f0' : '#64748b'} />
                        <rect x="8" y="20" width="18" height="3.5" rx="1.75" fill={active ? accent : '#475569'} />
                      </g>
                    );
                  })
                )}
              </svg>
            )}

            {gameType === 'plot_twist' && (
              <svg viewBox="0 0 280 157.5" className="w-full h-full" fill="none">
                <rect width="280" height="157.5" fill="#0d0c12" />
                <rect x="52" y="54" width="88" height="78" rx="5" fill="#1e1e26" stroke="#ffffff" strokeOpacity="0.16" />
                <rect x="140" y="54" width="88" height="78" rx="5" fill="#23232d" stroke="#ffffff" strokeOpacity="0.2" />
                <rect x="66" y="70" width="56" height="5" rx="2.5" fill="#e4e4e7" opacity="0.65" />
                <rect x="154" y="70" width="56" height="5" rx="2.5" fill="#f43f5e" opacity="0.75" />
                <rect x="154" y="96" width="56" height="18" rx="4" fill="#f43f5e" fillOpacity="0.2" stroke="#fb7185" />
                <text x="182" y="108" textAnchor="middle" fontFamily="monospace" fontWeight="700" fontSize="9" fill="#fda4af">
                  Act I-VI
                </text>
                <g transform="translate(56, 22)">
                  <rect x="0" y="14" width="168" height="16" rx="3" fill="#18181b" stroke="#52525b" />
                  <g transform="rotate(-10 0 14)">
                    <rect x="0" y="0" width="168" height="14" rx="3" fill="#27272a" stroke="#71717a" />
                  </g>
                </g>
              </svg>
            )}
          </div>
        )}

        {/* Bottom Vignette & Status Caption (only shown when informative beyond header) */}
        {(SOCIAL_STATUS_GAMES.has(gameType) || turnNumber === 0 || match.status === 'completed') && (
          <div className="absolute inset-x-0 bottom-0 p-2 pt-6 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex items-center justify-between pointer-events-none">
            <span className="text-[10px] font-medium tabular-nums tracking-tight text-zinc-300">
              {socialStatusLabel
                ? socialStatusLabel
                : turnNumber === 0
                ? meta.fallbackLabel
                : 'Final Board'}
            </span>
          </div>
        )}
      </div>

      {/* Interactive Action Footer */}
      <div className="pt-2">
        {match.status === 'active' && isMyTurn && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal(matchId);
            }}
            className="w-full py-2 px-3 rounded-[10px] bg-[#10b981] hover:bg-[#059669] text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-[transform,background-color] duration-150 ease-out cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current translate-x-[1px]" />
            <span>Play</span>
          </button>
        )}

        {match.status === 'active' && !isMyTurn && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal(matchId);
            }}
            className="w-full py-2 px-3 rounded-[10px] bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07] text-xs font-medium flex items-center justify-center gap-1.5 active:scale-[0.98] transition-[transform,background-color,border-color] duration-150 ease-out cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 opacity-80" />
            <span className="truncate">
              Waiting for {opponentProfile?.displayName || 'Opponent'}
            </span>
          </button>
        )}

        {match.status === 'completed' && (
          <div className="space-y-1.5">
            {!COOP_GAMES.has(gameType) && match.winner_id && (
              <div className="py-1.5 px-2.5 rounded-[8px] bg-amber-500/10 border border-amber-500/20 text-amber-200 text-[11px] font-medium text-center flex items-center justify-center gap-1.5">
                {match.winner_id === 'draw' ? (
                  <>
                    <Swords className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Match Drawn</span>
                  </>
                ) : match.winner_id === currentUserId ? (
                  <>
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                    <span>You Won!</span>
                  </>
                ) : (
                  <>
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {winnerProfile?.displayName || 'Opponent'} Won
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Rematch & Replay Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRematchClick}
                disabled={isRematching}
                className="flex-1 py-1.5 px-3 rounded-[10px] bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-[transform,background-color] duration-150 ease-out cursor-pointer disabled:opacity-50"
              >
                {isRematching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Rematch</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenModal(matchId);
                }}
                className="py-1.5 px-3 rounded-[10px] bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border border-white/[0.07] text-xs font-medium flex items-center justify-center gap-1 active:scale-[0.98] transition-[transform,background-color] duration-150 ease-out cursor-pointer"
                title="View Board State"
              >
                <span>Replay</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
