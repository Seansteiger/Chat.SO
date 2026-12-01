import React, { useState, useEffect } from 'react';
import { X, Loader2, Bot, Users, Lock, ArrowLeft, Check } from 'lucide-react';
import { GameType, BOT_DIFFICULTIES, BotDifficulty } from '@chatso/shared';

export interface GameLaunchOptions {
  matchMode?: 'pvp' | 'bot';
  botDifficulty?: BotDifficulty;
}

export interface GameLauncherTrayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGame: (gameType: GameType, options?: GameLaunchOptions) => void;
  isCreating?: boolean;
  isSelfVault?: boolean;
  botUnlocks?: Record<string, number>;
}

const BOT_ENABLED_GAMES = new Set<GameType>([
  'pool_8ball',
  'connect4',
  'chess',
  'archery',
]);

const DIFFICULTY_META: Record<
  BotDifficulty,
  { label: string; desc: string; unlockHint?: string }
> = {
  rookie: { label: 'Rookie', desc: 'Casual warm-up' },
  amateur: { label: 'Amateur', desc: 'Smart plays', unlockHint: 'Beat Rookie' },
  pro: { label: 'Pro', desc: 'Sharp tactics', unlockHint: 'Beat Amateur' },
  master: { label: 'Master', desc: 'Top challenge', unlockHint: 'Beat Pro' },
};

type GameCategory = 'arcade' | 'social';
type FilterTab = 'all' | 'social' | 'arcade';

interface GameDefinition {
  id: GameType;
  title: string;
  category: GameCategory;
  svgIcon: React.ReactNode;
}

export const GameLauncherTray: React.FC<GameLauncherTrayProps> = ({
  isOpen,
  onClose,
  onSelectGame,
  isCreating = false,
  isSelfVault = false,
  botUnlocks = {},
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [setupGame, setSetupGame] = useState<{ id: GameType; title: string } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSetupGame(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const games: GameDefinition[] = [
    {
      id: 'pool_8ball',
      title: '8-Ball Pool',
      category: 'arcade',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="feltGrad" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="70%" stopColor="#047857" />
              <stop offset="100%" stopColor="#064e3b" />
            </radialGradient>
            <radialGradient id="eightBallGrad" cx="38%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="25%" stopColor="#1e293b" />
              <stop offset="65%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </radialGradient>
            <radialGradient id="cueBallGrad" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </radialGradient>
            <linearGradient id="cueStickGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d97706" />
              <stop offset="40%" stopColor="#b45309" />
              <stop offset="70%" stopColor="#78350f" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <filter id="ballShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="2" dy="5" stdDeviation="3.5" floodColor="#000000" floodOpacity="0.5" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#feltGrad)" />

          <polygon points="12,10 14,8 16,10 14,12" fill="#d97706" opacity="0.75" />
          <polygon points="80,10 82,8 84,10 82,12" fill="#d97706" opacity="0.75" />
          <polygon points="148,10 150,8 152,10 150,12" fill="#d97706" opacity="0.75" />
          <polygon points="12,90 14,88 16,90 14,92" fill="#d97706" opacity="0.75" />
          <polygon points="80,90 82,88 84,90 82,92" fill="#d97706" opacity="0.75" />
          <polygon points="148,90 150,88 152,90 150,92" fill="#d97706" opacity="0.75" />

          <line
            x1="22"
            y1="82"
            x2="138"
            y2="24"
            stroke="url(#cueStickGrad)"
            strokeWidth="4"
            strokeLinecap="round"
            filter="url(#ballShadow)"
          />
          <line x1="126" y1="30" x2="138" y2="24" stroke="#fef08a" strokeWidth="4" strokeLinecap="round" />
          <line x1="135" y1="25.5" x2="138" y2="24" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />

          <circle cx="116" cy="35" r="13" fill="url(#cueBallGrad)" filter="url(#ballShadow)" />
          <circle cx="112" cy="31" r="3.5" fill="#ffffff" opacity="0.9" />

          <circle cx="68" cy="54" r="22" fill="url(#eightBallGrad)" filter="url(#ballShadow)" />
          <circle cx="66" cy="52" r="9.5" fill="#ffffff" />
          <text
            x="66"
            y="56"
            textAnchor="middle"
            fontFamily="Arial, sans-serif"
            fontWeight="bold"
            fontSize="11"
            fill="#0f172a"
          >
            8
          </text>
          <ellipse
            cx="63"
            cy="42"
            rx="7"
            ry="3.5"
            fill="#ffffff"
            opacity="0.5"
            transform="rotate(-20 63 42)"
          />
        </svg>
      ),
    },
    {
      id: 'connect4',
      title: '4-in-a-Row',
      category: 'arcade',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="redChip" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="55%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#991b1b" />
            </radialGradient>
            <radialGradient id="yellowChip" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#a16207" />
            </radialGradient>
            <linearGradient id="gridBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
            <filter id="chipShadow">
              <feDropShadow dx="1" dy="2.5" stdDeviation="2" floodColor="#000" floodOpacity="0.4" />
            </filter>
          </defs>

          <rect x="18" y="14" width="124" height="72" rx="10" fill="url(#gridBlue)" stroke="#60a5fa" strokeWidth="1.5" />
          <rect x="14" y="82" width="132" height="8" rx="4" fill="#1e40af" />

          <circle cx="34" cy="28" r="8" fill="#0f172a" opacity="0.65" />
          <circle cx="57" cy="28" r="8" fill="#0f172a" opacity="0.65" />
          <circle cx="80" cy="28" r="8" fill="#0f172a" opacity="0.65" />
          <circle cx="103" cy="28" r="8" fill="#0f172a" opacity="0.65" />
          <circle cx="126" cy="28" r="8" fill="#0f172a" opacity="0.65" />

          <circle cx="34" cy="48" r="8" fill="#0f172a" opacity="0.65" />
          <circle cx="57" cy="48" r="8" fill="url(#redChip)" filter="url(#chipShadow)" />
          <circle cx="80" cy="48" r="8" fill="url(#yellowChip)" filter="url(#chipShadow)" />
          <circle cx="103" cy="48" r="8" fill="#0f172a" opacity="0.65" />
          <circle cx="126" cy="48" r="8" fill="#0f172a" opacity="0.65" />

          <circle cx="34" cy="68" r="8" fill="url(#yellowChip)" filter="url(#chipShadow)" />
          <circle cx="57" cy="68" r="8" fill="url(#redChip)" filter="url(#chipShadow)" />
          <circle cx="80" cy="68" r="8" fill="url(#redChip)" filter="url(#chipShadow)" />
          <circle cx="103" cy="68" r="8" fill="url(#redChip)" filter="url(#chipShadow)" />
          <circle cx="126" cy="68" r="8" fill="url(#yellowChip)" filter="url(#chipShadow)" />

          <line x1="57" y1="68" x2="103" y2="68" stroke="#ffffff" strokeWidth="2" strokeDasharray="3 2" opacity="0.85" />
        </svg>
      ),
    },
    {
      id: 'chess',
      title: 'Chess',
      category: 'arcade',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="chessStudioBg" cx="50%" cy="45%" r="68%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#090d16" />
            </radialGradient>
            <linearGradient id="glassSquareLight" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f1f5f9" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.72" />
            </linearGradient>
            <linearGradient id="glassSquareDark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#334155" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="crystalKnightBody" x1="0.2" y1="0" x2="0.85" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="38%" stopColor="#e2edf8" />
              <stop offset="76%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <linearGradient id="boardGlassSheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <filter id="knightGlassShadow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#020617" floodOpacity="0.75" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#chessStudioBg)" />
          <rect x="44" y="14" width="72" height="72" rx="8" fill="#0f172a" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.2" />
          <g transform="translate(48, 18)">
            {[0, 1, 2, 3].map((row) =>
              [0, 1, 2, 3].map((col) => {
                const isLight = (row + col) % 2 === 0;
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={col * 16}
                    y={row * 16}
                    width="16"
                    height="16"
                    rx="1.5"
                    fill={isLight ? 'url(#glassSquareLight)' : 'url(#glassSquareDark)'}
                    stroke="#ffffff"
                    strokeOpacity={isLight ? 0.35 : 0.08}
                    strokeWidth="0.5"
                  />
                );
              })
            )}
            <polygon points="0,0 64,0 64,28 0,52" fill="url(#boardGlassSheen)" />
          </g>

          <g transform="translate(80, 52)" filter="url(#knightGlassShadow)">
            <path
              d="M-16 26 C-16 22 -12 20 -10 19 L11 19 C13 20 17 22 17 26 C17 28 -16 28 -16 26 Z"
              fill="url(#crystalKnightBody)"
              stroke="#0f172a"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M-10 19 C-13 12 -13 4 -11 -2 C-13 -4 -17 -5 -19 -8 L-20 -11 C-19 -14 -15 -15 -11 -17 C-9 -20 -6 -24 -4 -28 L-1 -25 L2 -27 C6 -23 11 -18 14 -11 C13 -8 15 -4 16 2 C17 8 15 15 11 19 Z"
              fill="url(#crystalKnightBody)"
              stroke="#0f172a"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M-7 -15 C-4 -19 -1 -22 -1 -23 M-10 14 C-11 7 -10 1 -9 -2"
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.9"
            />
            <circle cx="-8.5" cy="-14" r="1.4" fill="#0f172a" />
          </g>
        </svg>
      ),
    },
    {
      id: 'archery',
      title: 'Archery',
      category: 'arcade',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <filter id="arrowShadow">
              <feDropShadow dx="2" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.5" />
            </filter>
          </defs>

          <circle cx="80" cy="50" r="42" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1" />
          <circle cx="80" cy="50" r="33.6" fill="#1e293b" stroke="#334155" strokeWidth="1" />
          <circle cx="80" cy="50" r="25.2" fill="#0284c7" stroke="#38bdf8" strokeWidth="1" />
          <circle cx="80" cy="50" r="16.8" fill="#dc2626" stroke="#f87171" strokeWidth="1" />
          <circle cx="80" cy="50" r="8.4" fill="#fbbf24" stroke="#fef08a" strokeWidth="1" />
          <circle cx="80" cy="50" r="3.2" fill="#f59e0b" />

          <line x1="80" y1="6" x2="80" y2="94" stroke="#ffffff" strokeWidth="0.75" opacity="0.35" />
          <line x1="36" y1="50" x2="124" y2="50" stroke="#ffffff" strokeWidth="0.75" opacity="0.35" />

          <g filter="url(#arrowShadow)">
            <line x1="32" y1="84" x2="80" y2="50" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
            <line x1="42" y1="77" x2="48" y2="72.8" stroke="#38bdf8" strokeWidth="3" />
            <line x1="49" y1="72" x2="55" y2="67.8" stroke="#f59e0b" strokeWidth="3" />
            <path d="M30 85 L22 88 L26 81 Z" fill="#ef4444" />
            <path d="M32 87 L27 94 L35 91 Z" fill="#ef4444" />
            <circle cx="80" cy="50" r="2" fill="#ffffff" />
          </g>
        </svg>
      ),
    },
    {
      id: 'wordle',
      title: 'Wordle Duel',
      category: 'arcade',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="tileGreen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <linearGradient id="tileYellow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="tileSlate" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <filter id="tileBevel">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity="0.5" />
            </filter>
          </defs>

          <g filter="url(#tileBevel)" transform="translate(18, 26)">
            <rect width="36" height="42" rx="6" fill="url(#tileGreen)" stroke="#34d399" strokeWidth="1.2" />
            <text
              x="18"
              y="28"
              textAnchor="middle"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="800"
              fontSize="20"
              fill="#ffffff"
            >
              W
            </text>
          </g>

          <g filter="url(#tileBevel)" transform="translate(62, 26)">
            <rect width="36" height="42" rx="6" fill="url(#tileYellow)" stroke="#fbbf24" strokeWidth="1.2" />
            <text
              x="18"
              y="28"
              textAnchor="middle"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="800"
              fontSize="20"
              fill="#ffffff"
            >
              O
            </text>
          </g>

          <g filter="url(#tileBevel)" transform="translate(106, 26)">
            <rect width="36" height="42" rx="6" fill="url(#tileSlate)" stroke="#64748b" strokeWidth="1.2" />
            <text
              x="18"
              y="28"
              textAnchor="middle"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="800"
              fontSize="20"
              fill="#ffffff"
            >
              R
            </text>
          </g>
        </svg>
      ),
    },
    {
      id: 'flagged',
      title: 'Flagged',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="flaggedStudioBg" cx="50%" cy="45%" r="70%">
              <stop offset="0%" stopColor="#1c1e2a" />
              <stop offset="100%" stopColor="#12131a" />
            </radialGradient>
            <linearGradient id="crimsonFlagGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="45%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#b91c1c" />
            </linearGradient>
            <linearGradient id="crimsonFlagFold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#991b1b" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#ef4444" stopOpacity="0" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.24" />
            </linearGradient>
            <linearGradient id="poleMetalGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="40%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <filter id="flaggedCardShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.55" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#flaggedStudioBg)" />

          <g transform="translate(80 62) rotate(-14)" filter="url(#flaggedCardShadow)">
            <rect x="-24" y="-36" width="44" height="58" rx="6" fill="#161b22" stroke="#10b981" strokeWidth="1.75" />
            <rect x="-20" y="-32" width="12" height="3" rx="1.5" fill="#10b981" opacity="0.85" />
          </g>

          <g transform="translate(80 62) rotate(14)" filter="url(#flaggedCardShadow)">
            <rect x="-20" y="-36" width="44" height="58" rx="6" fill="#1e1c1a" stroke="#d6c7b2" strokeWidth="1.75" />
            <rect x="8" y="-32" width="12" height="3" rx="1.5" fill="#d6c7b2" opacity="0.85" />
          </g>

          <g transform="translate(80 58)" filter="url(#flaggedCardShadow)">
            <rect x="-25" y="-38" width="50" height="64" rx="6.5" fill="#181922" stroke="#ef4444" strokeWidth="1.75" />
            <line x1="-18" y1="-37" x2="18" y2="-37" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="0.9" />
            <rect x="-15" y="13" width="30" height="3" rx="1.5" fill="#ffffff" opacity="0.16" />
            <rect x="-10" y="19" width="20" height="2.5" rx="1.25" fill="#ffffff" opacity="0.1" />
          </g>

          <g filter="url(#flaggedCardShadow)">
            <rect x="61" y="25" width="3.5" height="44" rx="1.75" fill="url(#poleMetalGrad)" />
            <circle cx="62.75" cy="24" r="2.6" fill="#f8fafc" />
            <circle cx="62.1" cy="23.3" r="0.9" fill="#ffffff" />

            <path
              d="M64.5 27.5 C73 24.5, 81 30.5, 90.5 27.5 C95 26, 99 26.5, 102 28 C99.5 34, 99.5 40, 102 46 C97 44.5, 92 45, 86.5 47 C78 50, 71 45, 64.5 47.5 Z"
              fill="url(#crimsonFlagGrad)"
              stroke="#fca5a5"
              strokeOpacity="0.45"
              strokeWidth="0.7"
            />
            <path
              d="M64.5 27.5 C73 24.5, 81 30.5, 90.5 27.5 C95 26, 99 26.5, 102 28 C99.5 34, 99.5 40, 102 46 C97 44.5, 92 45, 86.5 47 C78 50, 71 45, 64.5 47.5 Z"
              fill="url(#crimsonFlagFold)"
            />
            <path
              d="M67 30.5 C73.5 28.2, 80.5 32.5, 89 30.2 C93 29.1, 96.5 29.2, 99 30"
              stroke="#ffffff"
              strokeOpacity="0.58"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
        </svg>
      ),
    },
    {
      id: 'mind_meld',
      title: 'Mind Meld',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="mmBg" cx="50%" cy="68%" r="72%">
              <stop offset="0%" stopColor="#162228" />
              <stop offset="100%" stopColor="#0b0e14" />
            </radialGradient>
            <linearGradient id="mmArcTrack" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="mmWedge" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="55%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id="mmNeedle" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <filter id="mmShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#mmBg)" />

          {/* 180-degree Dial Backing */}
          <path
            d="M 24 78 A 56 56 0 0 1 136 78"
            stroke="url(#mmArcTrack)"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Glowing Emerald/Amber Target Wedge */}
          <path
            d="M 55 28 A 56 56 0 0 1 104 27.5"
            stroke="url(#mmWedge)"
            strokeWidth="16"
            strokeLinecap="butt"
          />
          <path
            d="M 73 22.5 A 56 56 0 0 1 87 22.5"
            stroke="#fef08a"
            strokeWidth="16"
            strokeOpacity="0.85"
          />

          {/* Radial Tick Marks */}
          {[0, 30, 60, 90, 120, 150, 180].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 80 - Math.cos(rad) * 44;
            const y1 = 78 - Math.sin(rad) * 44;
            const x2 = 80 - Math.cos(rad) * 48;
            const y2 = 78 - Math.sin(rad) * 48;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#94a3b8"
                strokeOpacity="0.5"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            );
          })}

          {/* Brushed Metal Needle */}
          <g filter="url(#mmShadow)">
            <path d="M 77 78 L 86 30 L 89 32 L 83 78 Z" fill="url(#mmNeedle)" />
            <circle cx="80" cy="78" r="8" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.6" />
            <circle cx="80" cy="78" r="3" fill="#10b981" />
          </g>
        </svg>
      ),
    },
    {
      id: 'mutual_unlock',
      title: 'Mutual Unlock',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="muBg" cx="50%" cy="45%" r="72%">
              <stop offset="0%" stopColor="#1f1b16" />
              <stop offset="100%" stopColor="#0d0d12" />
            </radialGradient>
            <linearGradient id="muGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="muCyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
            <filter id="muShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#muBg)" />

          {/* Back Frosted Vault Card */}
          <g transform="translate(12, 8) rotate(-5 80 50)" filter="url(#muShadow)">
            <rect x="34" y="16" width="84" height="58" rx="8" fill="#171923" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.4" />
            <rect x="44" y="26" width="32" height="4" rx="2" fill="#38bdf8" opacity="0.55" />
          </g>

          {/* Front Frosted Vault Card */}
          <g filter="url(#muShadow)">
            <rect x="36" y="22" width="88" height="60" rx="8" fill="#1c1d26" stroke="url(#muGold)" strokeWidth="1.5" />
            <line x1="46" y1="23" x2="114" y2="23" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="0.9" />
            <rect x="46" y="34" width="24" height="3.5" rx="1.75" fill="#f59e0b" opacity="0.8" />
            <rect x="46" y="68" width="44" height="3" rx="1.5" fill="#ffffff" opacity="0.16" />
          </g>

          {/* Unlocking Keyhole Padlock */}
          <g transform="translate(80, 52)" filter="url(#muShadow)">
            {/* Raised Open Shackle */}
            <path
              d="M -8 -6 V -13 A 8 8 0 0 1 8 -13 V -10"
              stroke="url(#muCyan)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Lock Body */}
            <rect x="-13" y="-6" width="26" height="21" rx="5" fill="url(#muGold)" stroke="#fef3c7" strokeOpacity="0.5" strokeWidth="0.9" />
            {/* Keyhole */}
            <circle cx="0" cy="2.5" r="2.8" fill="#18181b" />
            <path d="M -1.4 4 L 1.4 4 L 2.2 10 L -2.2 10 Z" fill="#18181b" />
          </g>
        </svg>
      ),
    },
    {
      id: 'first_impressions',
      title: 'First Impressions',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="fiBg" cx="50%" cy="45%" r="72%">
              <stop offset="0%" stopColor="#211917" />
              <stop offset="100%" stopColor="#0f0f13" />
            </radialGradient>
            <linearGradient id="fiFolder" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#292524" />
              <stop offset="100%" stopColor="#1c1917" />
            </linearGradient>
            <linearGradient id="fiLens" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0.16" />
            </linearGradient>
            <filter id="fiShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#fiBg)" />

          {/* Classified Folder Tab + Body */}
          <g filter="url(#fiShadow)">
            <path
              d="M 28 24 C 28 20.5 30.5 18 34 18 H 62 L 68 25 H 126 C 129.5 25 132 27.5 132 31 V 79 C 132 82.5 129.5 85 126 85 H 34 C 30.5 85 28 82.5 28 79 Z"
              fill="url(#fiFolder)"
              stroke="#78716c"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <line x1="34" y1="26" x2="126" y2="26" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="0.9" />
            {/* Dossier Lines */}
            <rect x="40" y="37" width="42" height="4" rx="2" fill="#e7e5e4" opacity="0.65" />
            <rect x="40" y="46" width="60" height="3.5" rx="1.75" fill="#a8a29e" opacity="0.35" />
            <rect x="40" y="54" width="48" height="3.5" rx="1.75" fill="#a8a29e" opacity="0.28" />
          </g>

          {/* Red/Amber Classified Stamp */}
          <g transform="translate(56, 69) rotate(-10)">
            <rect x="-20" y="-8" width="46" height="15" rx="2.5" fill="#dc2626" fillOpacity="0.18" stroke="#f97316" strokeWidth="1.4" />
            <text
              x="3"
              y="2.5"
              textAnchor="middle"
              fontFamily="monospace"
              fontWeight="700"
              fontSize="7"
              letterSpacing="0.8"
              fill="#fb923c"
            >
              DOSSIER
            </text>
          </g>

          {/* Magnifying Lens Silhouette */}
          <g transform="translate(106, 56)" filter="url(#fiShadow)">
            <line x1="11" y1="11" x2="23" y2="23" stroke="#d97706" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="0" cy="0" r="15" fill="url(#fiLens)" stroke="#f59e0b" strokeWidth="2.4" />
            <path d="M -8 -6 A 10 10 0 0 1 4 -9" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        </svg>
      ),
    },
    {
      id: 'two_truths',
      title: 'Two Truths & a Wager',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="ttBg" cx="50%" cy="45%" r="72%">
              <stop offset="0%" stopColor="#231418" />
              <stop offset="100%" stopColor="#0c0c10" />
            </radialGradient>
            <linearGradient id="ttChipRed" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
            <linearGradient id="ttChipGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <filter id="ttShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#000" floodOpacity="0.65" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#ttBg)" />

          {/* 3 Fanned Poker Cards (1, 2, 3) */}
          <g transform="translate(50, 50) rotate(-14)" filter="url(#ttShadow)">
            <rect x="-17" y="-27" width="34" height="50" rx="5" fill="#18181f" stroke="#10b981" strokeOpacity="0.85" strokeWidth="1.4" />
            <text x="0" y="3" textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight="800" fontSize="14" fill="#34d399">
              1
            </text>
          </g>

          <g transform="translate(72, 46)" filter="url(#ttShadow)">
            <rect x="-17" y="-27" width="34" height="50" rx="5" fill="#1c1c24" stroke="#10b981" strokeOpacity="0.85" strokeWidth="1.4" />
            <text x="0" y="3" textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight="800" fontSize="14" fill="#34d399">
              2
            </text>
          </g>

          <g transform="translate(94, 51) rotate(14)" filter="url(#ttShadow)">
            <rect x="-17" y="-27" width="34" height="50" rx="5" fill="#20181b" stroke="#ef4444" strokeOpacity="0.95" strokeWidth="1.5" />
            <text x="0" y="3" textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight="800" fontSize="14" fill="#f87171">
              3
            </text>
          </g>

          {/* Stacked Ceramic 100-Wager Chips */}
          <g transform="translate(119, 68)" filter="url(#ttShadow)">
            <ellipse cx="0" cy="8" rx="15" ry="6" fill="#7f1d1d" stroke="#fca5a5" strokeOpacity="0.5" strokeWidth="0.8" />
            <ellipse cx="0" cy="3" rx="15" ry="6" fill="url(#ttChipRed)" stroke="#fef2f2" strokeDasharray="4 3" strokeWidth="1.4" />
            <ellipse cx="0" cy="-3" rx="15" ry="6" fill="url(#ttChipGold)" stroke="#fef3c7" strokeDasharray="4 3" strokeWidth="1.4" />
            <ellipse cx="0" cy="-3" rx="9" ry="3.5" fill="#18181b" opacity="0.85" />
            <text x="0" y="-1.5" textAnchor="middle" fontFamily="monospace" fontWeight="700" fontSize="5.5" fill="#fde68a">
              100
            </text>
          </g>
        </svg>
      ),
    },
    {
      id: 'pass_the_aux',
      title: 'Pass the Aux',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="auxBg" cx="45%" cy="50%" r="72%">
              <stop offset="0%" stopColor="#12212a" />
              <stop offset="100%" stopColor="#090c12" />
            </radialGradient>
            <radialGradient id="vinylGrad" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="35%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </radialGradient>
            <linearGradient id="eqGrad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="60%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
            <filter id="auxShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#auxBg)" />

          {/* Glossy Vinyl Record */}
          <g transform="translate(60, 50)" filter="url(#auxShadow)">
            <circle cx="0" cy="0" r="36" fill="url(#vinylGrad)" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1" />
            <circle cx="0" cy="0" r="29" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="0.8" />
            <circle cx="0" cy="0" r="23" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="0.8" />
            <circle cx="0" cy="0" r="17" stroke="#06b6d4" strokeOpacity="0.25" strokeWidth="0.8" />
            {/* Vinyl Sheen */}
            <path d="M -25 -15 A 29 29 0 0 1 -6 -28" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="2.5" strokeLinecap="round" />
            {/* Center Label */}
            <circle cx="0" cy="0" r="11" fill="#06b6d4" />
            <circle cx="0" cy="0" r="3" fill="#090c12" />
          </g>

          {/* Tonearm */}
          <g filter="url(#auxShadow)">
            <circle cx="102" cy="22" r="5" fill="#475569" stroke="#cbd5e1" strokeWidth="1.2" />
            <path d="M 102 22 L 95 54 L 84 63" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="79" y="61" width="7" height="4" rx="1" transform="rotate(-35 82.5 63)" fill="#22d3ee" />
          </g>

          {/* Equalizer Bars */}
          <g transform="translate(114, 72)">
            <rect x="0" y="-22" width="5" height="22" rx="2.5" fill="url(#eqGrad)" />
            <rect x="8" y="-36" width="5" height="36" rx="2.5" fill="url(#eqGrad)" />
            <rect x="16" y="-28" width="5" height="28" rx="2.5" fill="url(#eqGrad)" />
            <rect x="24" y="-16" width="5" height="16" rx="2.5" fill="url(#eqGrad)" />
          </g>
        </svg>
      ),
    },
    {
      id: 'camera_roulette',
      title: 'Camera Roulette',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="crBg" cx="50%" cy="45%" r="72%">
              <stop offset="0%" stopColor="#261624" />
              <stop offset="100%" stopColor="#0c0c11" />
            </radialGradient>
            <linearGradient id="crSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ec4899" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <filter id="crBlur" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="2.6" />
            </filter>
            <filter id="crShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#crBg)" />

          {/* Instant Polaroid Frame */}
          <g transform="translate(80, 50) rotate(-4)" filter="url(#crShadow)">
            <rect x="-32" y="-38" width="64" height="76" rx="4" fill="#f4f4f5" />
            {/* Photo Window */}
            <clipPath id="crPhotoClip">
              <rect x="-26" y="-32" width="52" height="48" rx="2" />
            </clipPath>
            <g clipPath="url(#crPhotoClip)">
              {/* Left Half: Blurred Unrevealed */}
              <g filter="url(#crBlur)">
                <rect x="-28" y="-34" width="28" height="52" fill="url(#crSky)" />
                <circle cx="-12" cy="-14" r="8" fill="#fef08a" />
                <polygon points="-28,18 -10,-2 4,18" fill="#1e293b" />
              </g>
              {/* Right Half: Crisp Developed Landscape */}
              <rect x="0" y="-34" width="28" height="52" fill="url(#crSky)" />
              <circle cx="14" cy="-14" r="6" fill="#fef08a" />
              <polygon points="-2,18 14,-3 28,18" fill="#0f172a" />
              {/* Split Divider */}
              <line x1="0" y1="-32" x2="0" y2="16" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1" strokeDasharray="2 2" />
            </g>
          </g>

          {/* Camera Lens Aperture */}
          <g transform="translate(115, 68)" filter="url(#crShadow)">
            <circle cx="0" cy="0" r="15" fill="#18181b" stroke="#e4e4e7" strokeWidth="1.6" />
            <circle cx="0" cy="0" r="10.5" fill="#09090b" stroke="#ec4899" strokeWidth="1.2" />
            <polygon points="0,-7 6,-2 4,6 -4,6 -6,-2" fill="#27272a" stroke="#f472b6" strokeOpacity="0.65" strokeWidth="0.9" />
            <circle cx="-3" cy="-3" r="2.2" fill="#ffffff" opacity="0.5" />
          </g>
        </svg>
      ),
    },
    {
      id: 'hot_takes',
      title: 'Hot Takes',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="htBg" cx="50%" cy="45%" r="72%">
              <stop offset="0%" stopColor="#211d14" />
              <stop offset="100%" stopColor="#0b0c10" />
            </radialGradient>
            <linearGradient id="htGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
            <linearGradient id="htWood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <filter id="htShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#htBg)" />

          {/* Split Emerald / Crimson Backdrop Halves */}
          <rect x="14" y="14" width="64" height="72" rx="6" fill="#10b981" fillOpacity="0.08" />
          <rect x="82" y="14" width="64" height="72" rx="6" fill="#ef4444" fillOpacity="0.08" />

          {/* Courtroom Scales */}
          <g filter="url(#htShadow)">
            <rect x="78" y="20" width="4" height="58" rx="2" fill="url(#htGold)" />
            <rect x="64" y="76" width="32" height="5" rx="2.5" fill="url(#htGold)" />
            {/* Tilted Balance Beam */}
            <line x1="42" y1="32" x2="118" y2="24" stroke="url(#htGold)" strokeWidth="3" strokeLinecap="round" />
            {/* Left Emerald Pan */}
            <line x1="42" y1="32" x2="34" y2="54" stroke="#94a3b8" strokeWidth="1" />
            <line x1="42" y1="32" x2="50" y2="54" stroke="#94a3b8" strokeWidth="1" />
            <path d="M 30 54 H 54 A 12 8 0 0 1 30 54 Z" fill="#10b981" stroke="#34d399" strokeWidth="1" />
            {/* Right Crimson Pan */}
            <line x1="118" y1="24" x2="110" y2="46" stroke="#94a3b8" strokeWidth="1" />
            <line x1="118" y1="24" x2="126" y2="46" stroke="#94a3b8" strokeWidth="1" />
            <path d="M 106 46 H 130 A 12 8 0 0 1 106 46 Z" fill="#ef4444" stroke="#f87171" strokeWidth="1" />
          </g>

          {/* Judge's Wooden Gavel */}
          <g transform="translate(106, 66) rotate(-25)" filter="url(#htShadow)">
            <rect x="-4" y="0" width="28" height="4.5" rx="2.2" fill="url(#htWood)" />
            <rect x="-12" y="-8" width="14" height="20" rx="3" fill="url(#htWood)" stroke="#fbbf24" strokeOpacity="0.6" strokeWidth="1" />
          </g>
        </svg>
      ),
    },
    {
      id: 'coop_draft',
      title: 'Co-Op Draft',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="cdBg" cx="50%" cy="45%" r="72%">
              <stop offset="0%" stopColor="#121e2e" />
              <stop offset="100%" stopColor="#090c12" />
            </radialGradient>
            <filter id="cdShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#cdBg)" />

          {/* Tactical Boarding-Pass Outer Frame */}
          <g filter="url(#cdShadow)">
            <rect x="24" y="14" width="112" height="72" rx="8" fill="#131924" stroke="#3b82f6" strokeOpacity="0.45" strokeWidth="1.2" />
            <line x1="34" y1="15" x2="126" y2="15" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="0.9" />
          </g>

          {/* Connecting Circuit Lines between Slots */}
          <line x1="50" y1="36" x2="110" y2="36" stroke="#3b82f6" strokeOpacity="0.45" strokeWidth="1.5" />
          <line x1="50" y1="64" x2="110" y2="64" stroke="#10b981" strokeOpacity="0.45" strokeWidth="1.5" />
          <line x1="80" y1="36" x2="80" y2="64" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.5" />

          {/* 2x3 Loadout Grid */}
          {[0, 1].map((row) =>
            [0, 1, 2].map((col) => {
              const x = 35 + col * 32;
              const y = 24 + row * 28;
              const active = (row === 0 && col < 2) || (row === 1 && col === 1);
              const accent = row === 0 ? '#3b82f6' : '#10b981';
              return (
                <g key={`${row}-${col}`} transform={`translate(${x}, ${y})`}>
                  <rect
                    width="26"
                    height="22"
                    rx="4.5"
                    fill={active ? accent : '#1e293b'}
                    fillOpacity={active ? 0.25 : 0.9}
                    stroke={active ? accent : '#475569'}
                    strokeWidth="1.2"
                  />
                  <rect
                    x="5"
                    y="6"
                    width="16"
                    height="3"
                    rx="1.5"
                    fill={active ? '#e2e8f0' : '#64748b'}
                    opacity={active ? 0.9 : 0.45}
                  />
                  <rect
                    x="5"
                    y="12"
                    width="10"
                    height="2.5"
                    rx="1.25"
                    fill={active ? accent : '#475569'}
                  />
                </g>
              );
            })
          )}
        </svg>
      ),
    },
    {
      id: 'plot_twist',
      title: 'Plot Twist',
      category: 'social',
      svgIcon: (
        <svg
          viewBox="0 0 160 100"
          className="w-full h-full drop-shadow-md select-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="ptBg" cx="50%" cy="45%" r="72%">
              <stop offset="0%" stopColor="#23161c" />
              <stop offset="100%" stopColor="#0b0b10" />
            </radialGradient>
            <filter id="ptShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          <rect width="160" height="100" rx="10" fill="url(#ptBg)" />

          {/* Open Storyboard Script Pages */}
          <g filter="url(#ptShadow)">
            <rect x="28" y="34" width="52" height="52" rx="4" fill="#1e1e26" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1" />
            <rect x="80" y="34" width="52" height="52" rx="4" fill="#23232d" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="1" />
            <line x1="80" y1="34" x2="80" y2="86" stroke="#09090b" strokeWidth="1.6" />
            {/* Script Lines */}
            <rect x="36" y="45" width="34" height="3.5" rx="1.75" fill="#e4e4e7" opacity="0.65" />
            <rect x="36" y="53" width="28" height="3" rx="1.5" fill="#a1a1aa" opacity="0.4" />
            <rect x="36" y="61" width="32" height="3" rx="1.5" fill="#a1a1aa" opacity="0.35" />
            <rect x="88" y="45" width="34" height="3.5" rx="1.75" fill="#f43f5e" opacity="0.75" />
            <rect x="88" y="53" width="30" height="3" rx="1.5" fill="#a1a1aa" opacity="0.4" />
            {/* Act I - VI Ink Badge */}
            <rect x="88" y="66" width="36" height="12" rx="3" fill="#f43f5e" fillOpacity="0.2" stroke="#fb7185" strokeWidth="1" />
            <text
              x="106"
              y="74.5"
              textAnchor="middle"
              fontFamily="monospace"
              fontWeight="700"
              fontSize="6.5"
              fill="#fda4af"
            >
              Act I-VI
            </text>
          </g>

          {/* Cinema Clapperboard Top Slate */}
          <g transform="translate(30, 14)" filter="url(#ptShadow)">
            <rect x="0" y="10" width="100" height="12" rx="2.5" fill="#18181b" stroke="#52525b" strokeWidth="1" />
            <g transform="rotate(-12 0 10)">
              <rect x="0" y="0" width="100" height="10" rx="2.5" fill="#27272a" stroke="#71717a" strokeWidth="1" />
              <polygon points="10,0 20,0 14,10 4,10" fill="#f4f4f5" />
              <polygon points="34,0 44,0 38,10 28,10" fill="#f4f4f5" />
              <polygon points="58,0 68,0 62,10 52,10" fill="#f4f4f5" />
              <polygon points="82,0 92,0 86,10 76,10" fill="#f4f4f5" />
            </g>
            <polygon points="12,10 22,10 28,22 18,22" fill="#e4e4e7" />
            <polygon points="36,10 46,10 52,22 42,22" fill="#e4e4e7" />
            <polygon points="60,10 70,10 76,22 66,22" fill="#e4e4e7" />
            <polygon points="84,10 94,10 100,22 90,22" fill="#e4e4e7" />
          </g>
        </svg>
      ),
    },
  ];

  const visibleGames = games.filter((g) => filter === 'all' || g.category === filter);

  const filterOptions: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'social', label: 'Social & Vibes' },
    { id: 'arcade', label: 'Arcade' },
  ];

  const unlockedTierForSetup = setupGame
    ? Math.max(0, typeof botUnlocks?.[setupGame.id] === 'number' ? botUnlocks[setupGame.id] : 0)
    : 0;

  return (
    <div className="w-full mb-3 animate-in fade-in slide-in-from-bottom-2 duration-150">
      {/* Outer Game Drawer Container */}
      <div className="rounded-[22px] p-3 bg-[#0c0c0e]/98 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_40px_-15px_rgba(0,0,0,0.7)] backdrop-blur-2xl text-white overflow-hidden relative">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5 flex-wrap">
            {setupGame ? (
              <button
                type="button"
                onClick={() => setSetupGame(null)}
                disabled={isCreating}
                className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-zinc-400" />
                <span>{setupGame.title}</span>
              </button>
            ) : (
              <>
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-400">
                  Games
                </h3>

                {/* Segmented Category Filter Pill (10px outer - 2px padding = 8px inner) */}
                <div
                  className="inline-flex items-center p-0.5 rounded-[10px] bg-white/[0.04] border border-white/[0.07]"
                  role="tablist"
                  aria-label="Game categories"
                >
                  {filterOptions.map((opt) => {
                    const isActive = filter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setFilter(opt.id)}
                        className={`px-2.5 py-1 rounded-[8px] text-[11px] font-medium tracking-[-0.01em] transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.98] cursor-pointer ${
                          isActive
                            ? 'bg-white/[0.12] text-zinc-100 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isCreating}
            className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white border border-white/[0.08] flex items-center justify-center transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50"
            aria-label="Close Games"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {setupGame ? (
          <div className="space-y-3 py-1">
            {/* Local PvP Option (only available in private chat) */}
            <button
              type="button"
              disabled={isCreating}
              onClick={() => onSelectGame(setupGame.id, { matchMode: 'pvp' })}
              className="w-full p-3 rounded-[14px] bg-[#141417] hover:bg-[#1a1a1f] border border-white/[0.08] hover:border-emerald-500/40 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-100">
                    Local PvP (Pass &amp; Play)
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    2 players taking turns on this device
                  </div>
                </div>
              </div>
              {isCreating && <Loader2 className="w-4 h-4 animate-spin text-zinc-400 shrink-0" />}
            </button>

            {/* Bot Difficulty Grid */}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2 px-0.5">
                <Bot className="w-3.5 h-3.5 text-indigo-400" />
                <span>Play vs Bot</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BOT_DIFFICULTIES.map((diff, idx) => {
                  const unlocked = idx <= unlockedTierForSetup;
                  const beaten = idx < unlockedTierForSetup;
                  const meta = DIFFICULTY_META[diff];
                  return (
                    <button
                      key={diff}
                      type="button"
                      disabled={!unlocked || isCreating}
                      onClick={() =>
                        onSelectGame(setupGame.id, {
                          matchMode: 'bot',
                          botDifficulty: diff,
                        })
                      }
                      className={`p-2.5 rounded-[12px] border text-left transition-all relative ${
                        unlocked
                          ? 'bg-[#141417] hover:bg-[#1a1a22] border-white/[0.09] hover:border-indigo-400/50 cursor-pointer active:scale-[0.98]'
                          : 'bg-white/[0.02] border-white/[0.05] opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-zinc-100">
                          {meta.label}
                        </span>
                        {!unlocked ? (
                          <Lock className="w-3 h-3 text-zinc-500 shrink-0" />
                        ) : beaten ? (
                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : null}
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-0.5 truncate">
                        {unlocked ? meta.desc : meta.unlockHint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Scrollable Responsive Games Grid */
          <div className="max-h-[52vh] overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {visibleGames.map((g) => (
              <button
                key={g.id}
                type="button"
                disabled={isCreating}
                onClick={() => {
                  if (isSelfVault && BOT_ENABLED_GAMES.has(g.id)) {
                    setSetupGame({ id: g.id, title: g.title });
                  } else {
                    onSelectGame(g.id, isSelfVault ? { matchMode: 'pvp' } : undefined);
                  }
                }}
                className="group flex flex-col items-center text-left rounded-[14px] p-1.5 bg-[#141417] hover:bg-[#1a1a1f] border border-white/[0.07] hover:border-white/[0.15] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] cursor-pointer relative overflow-hidden"
              >
                {/* Concentric Inner Artwork Preview (14px outer - 6px padding = 8px inner) */}
                <div className="w-full aspect-video rounded-[8px] overflow-hidden bg-black/40 border border-white/[0.06] relative flex items-center justify-center">
                  {g.svgIcon}

                  <div className="absolute inset-0 bg-white/0 group-hover:bg-white/[0.03] transition-colors pointer-events-none" />
                </div>

                {/* Minimal Title */}
                <div className="w-full px-1 pt-1.5 pb-0.5">
                  <span className="text-xs font-semibold text-zinc-100 tracking-[-0.01em] truncate block text-center">
                    {g.title}
                  </span>
                </div>

                {isCreating && (
                  <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center rounded-[14px]">
                    <Loader2 className="w-4 h-4 text-zinc-300 animate-spin" />
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
