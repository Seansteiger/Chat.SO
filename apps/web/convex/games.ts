import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const GAME_TITLES: Record<string, string> = {
  pool_8ball: "8-Ball Pool",
  connect4: "Connect 4",
  chess: "Chess",
  archery: "Archery",
  wordle: "Wordle",
  flagged: "Flagged",
  mind_meld: "Mind Meld",
  mutual_unlock: "Mutual Unlock",
  first_impressions: "First Impressions",
  two_truths: "Two Truths & a Wager",
  pass_the_aux: "Pass the Aux",
  camera_roulette: "Camera Roulette",
  hot_takes: "Hot Takes",
  coop_draft: "Co-Op Draft",
  plot_twist: "Plot Twist",
};

export const WORDLE_WORDS = [
  "CRANE", "SLATE", "TRACE", "AUDIO", "FLAME", "BRICK", "CROWN", "PRISM", "GLOBE", "SPARK",
  "NIGHT", "OCEAN", "PIANO", "QUEST", "TIGER", "ULTRA", "VIVID", "WORLD", "YACHT", "ZEBRA",
  "BEACH", "BLAZE", "BRAIN", "BREAD", "CHEST", "CHORD", "CLEAN", "CLOUD", "CRAFT", "DANCE",
  "DREAM", "DRIVE", "EARTH", "FAITH", "FIELD", "FLASH", "FROST", "FRUIT", "GIANT", "GRACE",
  "GRAPE", "GREEN", "HEART", "HONEY", "HOUSE", "JUICE", "LIGHT", "LEMON", "MAGIC", "MANGO",
  "MELON", "MONEY", "MUSIC", "NOBLE", "PEACH", "PEARL", "PLANT", "POWER", "PRIDE", "QUEEN",
  "RADIO", "RIVER", "ROBOT", "ROYAL", "SALAD", "SHINE", "SHIRT", "SIGHT", "SOLAR", "SMILE",
  "SPACE", "STAMP", "STARS", "STEAM", "STORM", "SUGAR", "SWEET", "TABLE", "TRAIN", "WATER",
  "WHEAT", "WHITE", "WORDS", "YOUTH", "ALBUM", "ALERT", "AMBER", "ANGEL", "APPLE", "ARROW",
  "BASIC", "BLISS", "BLOOM", "CHARM", "CHIEF", "CLOCK", "COMET", "CORAL", "EAGLE", "FABLE",
];

export const BOT_DIFFICULTY_ORDER = ["rookie", "amateur", "pro", "master"] as const;
export const BOT_DIFFICULTY_LABELS: Record<string, string> = {
  rookie: "Rookie",
  amateur: "Amateur",
  pro: "Pro",
  master: "Master",
};

export function getInitialGameState(
  gameType: string,
  players: string[],
  options?: { matchMode?: "pvp" | "bot"; botDifficulty?: string }
) {
  const p1 = players[0] || "p1";
  const p2 = (players[1] && players[1] !== p1) ? players[1] : "solo_player_2";

  const baseState = (() => {
    switch (gameType) {
      case "pool_8ball":
        return {
          balls: null,
          cueBall: { x: 200, y: 220 },
          gameState: {
            solidsPlayerId: null,
            stripesPlayerId: null,
            ballInHand: true,
            ballInHandBehindLine: true,
            breakShotDone: false,
            aimGuideEnabled: null,
            aimGuideLocked: false,
          },
        };
      case "connect4":
        return {
          board: Array(6)
            .fill(null)
            .map(() => Array(7).fill(0)),
          winningCells: null,
          scores: { [p1]: 0, [p2]: 0 },
        };
      case "chess":
        return {
          fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          capturedWhite: [],
          capturedBlack: [],
          moveHistory: [],
          inCheck: false,
        };
      case "archery":
        return {
          round: 1,
          maxRounds: 3,
          arrowsLeft: 2,
          windSpeed: 2.4,
          windAngle: 0,
          scores: { [p1]: [], [p2]: [] },
          totalScores: { [p1]: 0, [p2]: 0 },
          targetDistance: 30,
        };
      case "wordle": {
        const chosenWord =
          WORDLE_WORDS[Math.floor(Math.random() * WORDLE_WORDS.length)];
        return {
          secretWord: chosenWord,
          guesses: [],
          maxGuesses: 6,
          letterStates: {},
        };
      }
      case "flagged":
        return {
          round: 1,
          maxRounds: 5,
          syncPoints: 0,
          completedRoundsCount: 0,
          used_prompt_ids: [],
          pending_round: null,
          history: [],
        };
      case "mind_meld":
        return {
          round: 1,
          maxRounds: 4,
          totalScore: 0,
          used_prompt_ids: [],
          pending_clue: null,
          history: [],
        };
      case "mutual_unlock":
        return {
          round: 1,
          maxRounds: 4,
          tier: "Warm-Up",
          used_prompt_ids: [],
          pending_vault: null,
          history: [],
        };
      case "first_impressions":
        return {
          phase: "p1_entry",
          prompts: [],
          dossiers: {},
          verdicts: { p1OnP2: {}, p2OnP1: {} },
          intuitionScore: null,
        };
      case "two_truths":
        return {
          round: 1,
          maxRounds: 4,
          chips: { [p1]: 100, [p2]: 100 },
          pending_hand: null,
          history: [],
        };
      case "pass_the_aux":
        return {
          round: 1,
          maxRounds: 3,
          used_prompt_ids: [],
          pending_track: null,
          history: [],
          ratings: {},
        };
      case "camera_roulette":
        return {
          round: 1,
          maxRounds: 3,
          score: 0,
          used_prompt_ids: [],
          pending_photo: null,
          history: [],
        };
      case "hot_takes":
        return {
          round: 1,
          maxRounds: 3,
          used_prompt_ids: [],
          pending_case: null,
          history: [],
        };
      case "coop_draft":
        return {
          turn: 1,
          maxTurns: 6,
          scenario: null,
          slots: [],
          status: "drafting",
        };
      case "plot_twist":
        return {
          act: 1,
          maxActs: 6,
          hook: null,
          entries: [],
        };
      default:
        return {};
    }
  })();

  if (options?.matchMode === "bot") {
    const diff = BOT_DIFFICULTY_ORDER.includes(options.botDifficulty as any)
      ? (options.botDifficulty as string)
      : "rookie";
    return {
      ...baseState,
      matchMode: "bot",
      vsBot: true,
      botDifficulty: diff,
    };
  }

  if (options?.matchMode === "pvp") {
    return {
      ...baseState,
      matchMode: "pvp",
      vsBot: false,
    };
  }

  return baseState;
}

async function enrichMatchWithProfiles(ctx: any, match: any) {
  if (!match) return null;
  const rawPlayers = Array.isArray(match.players) ? [...match.players] : [];
  if (rawPlayers.length >= 2 && rawPlayers[0] === rawPlayers[1]) {
    rawPlayers[1] = "solo_player_2";
  }
  const isBotMatch = Boolean(match.current_state?.vsBot || match.current_state?.matchMode === "bot");
  const botDifficulty = String(match.current_state?.botDifficulty || "rookie");
  const botLabel = BOT_DIFFICULTY_LABELS[botDifficulty] || "Rookie";

  const playerProfiles = await Promise.all(
    rawPlayers.map(async (pid: string) => {
      if (pid === "solo_player_2") {
        return {
          id: "solo_player_2",
          displayName: isBotMatch ? `${botLabel} Bot` : "Player 2",
          username: isBotMatch ? `bot_${botDifficulty}` : "player2",
          avatarUrl: null,
        };
      }
      try {
        const u = await ctx.db.get(pid as any);
        if (u) {
          return {
            id: u._id,
            displayName: u.displayName || u.username,
            username: u.username,
            avatarUrl: u.avatarUrl || null,
          };
        }
      } catch {
        // Fallback for non-id string or guest
      }
      return {
        id: pid,
        displayName: pid.length > 8 ? pid.slice(0, 8) : pid,
        username: pid.length > 8 ? pid.slice(0, 8) : pid,
        avatarUrl: null,
      };
    })
  );
  return {
    ...match,
    players: rawPlayers,
    playerProfiles,
  };
}

export const createMatch = mutation({
  args: {
    chatId: v.string(),
    conversationId: v.optional(v.id("conversations")),
    circleId: v.optional(v.id("circles")),
    gameType: v.union(
      v.literal("pool_8ball"),
      v.literal("connect4"),
      v.literal("chess"),
      v.literal("archery"),
      v.literal("wordle"),
      v.literal("flagged"),
      v.literal("mind_meld"),
      v.literal("mutual_unlock"),
      v.literal("first_impressions"),
      v.literal("two_truths"),
      v.literal("pass_the_aux"),
      v.literal("camera_roulette"),
      v.literal("hot_takes"),
      v.literal("coop_draft"),
      v.literal("plot_twist")
    ),
    creatorId: v.id("users"),
    opponentId: v.optional(v.string()),
    isSilent: v.optional(v.boolean()),
    matchMode: v.optional(v.union(v.literal("pvp"), v.literal("bot"))),
    botDifficulty: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const players =
      !args.opponentId || args.opponentId === args.creatorId
        ? [args.creatorId, "solo_player_2"]
        : [args.creatorId, args.opponentId];
    const isSolo = players[1] === "solo_player_2";
    const resolvedMode: "pvp" | "bot" | undefined = isSolo
      ? (args.matchMode === "bot" ? "bot" : "pvp")
      : undefined;
    const initialState = getInitialGameState(args.gameType, players, {
      matchMode: resolvedMode,
      botDifficulty: args.botDifficulty,
    });
    const now = Date.now();

    const matchId = await ctx.db.insert("game_matches", {
      chat_id: args.chatId,
      conversationId: args.conversationId,
      circleId: args.circleId,
      game_type: args.gameType,
      players,
      turn_user_id: args.creatorId,
      turn_number: 0,
      status: "active",
      current_state: initialState,
      created_at: now,
      updated_at: now,
    });

    const gameTitle = GAME_TITLES[args.gameType] || args.gameType;
    const diffLabel = BOT_DIFFICULTY_LABELS[String(args.botDifficulty || "rookie")] || "Rookie";
    const initialContent =
      resolvedMode === "bot"
        ? `🤖 Started ${gameTitle} (${diffLabel} Bot)`
        : `🎮 Started ${gameTitle}`;
    const clientMessageId = `match-start-${matchId}-${now}`;

    if (args.conversationId) {
      await ctx.db.insert("messages", {
        conversationId: args.conversationId,
        senderId: args.creatorId,
        clientMessageId,
        content: initialContent,
        message_type: "game_turn",
        match_id: matchId,
        status: "SENT",
        isSilent: args.isSilent || false,
        createdAt: now,
      });

      await ctx.db.patch(args.conversationId, {
        lastMessageAt: now,
      });
    } else if (args.circleId) {
      await ctx.db.insert("circleMessages", {
        circleId: args.circleId,
        senderId: args.creatorId,
        clientMessageId,
        content: initialContent,
        message_type: "game_turn",
        match_id: matchId,
        isSilent: args.isSilent || false,
        createdAt: now,
      });

      await ctx.db.patch(args.circleId, {
        lastMessageAt: now,
      });
    }

    const match = await ctx.db.get(matchId);
    return await enrichMatchWithProfiles(ctx, match);
  },
});

export const submitTurn = mutation({
  args: {
    matchId: v.id("game_matches"),
    userId: v.string(),
    lastMove: v.any(),
    currentState: v.any(),
    nextTurnUserId: v.optional(v.union(v.string(), v.null())),
    status: v.optional(
      v.union(v.literal("active"), v.literal("completed"), v.literal("abandoned"))
    ),
    winnerId: v.optional(v.union(v.string(), v.null())),
    previewImage: v.optional(v.union(v.string(), v.null())),
    postMessageToChat: v.optional(v.boolean()),
    expectedTurnNumber: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const match = await ctx.db.get(args.matchId);
    if (!match) throw new Error("Match not found");

    if (
      args.expectedTurnNumber !== undefined &&
      (match.turn_number || 0) >= args.expectedTurnNumber
    ) {
      return await enrichMatchWithProfiles(ctx, match);
    }

    const newTurnNumber = (match.turn_number || 0) + 1;
    const currentTurnOwner = match.turn_user_id || match.players[0];
    const nextTurn =
      (args.nextTurnUserId !== undefined && args.nextTurnUserId !== null)
        ? args.nextTurnUserId
        : (match.players.find((p) => p !== currentTurnOwner) || currentTurnOwner);

    const now = Date.now();
    const updatedStatus = args.status || match.status;
    const updatedWinnerId =
      args.winnerId !== undefined && args.winnerId !== null
        ? args.winnerId
        : match.winner_id;
    const updatedPreviewImage =
      args.previewImage !== undefined && args.previewImage !== null
        ? args.previewImage
        : match.preview_image;

    await ctx.db.patch(args.matchId, {
      previous_state: match.current_state,
      last_move: args.lastMove,
      current_state: args.currentState,
      turn_user_id: nextTurn,
      turn_number: newTurnNumber,
      status: updatedStatus,
      winner_id: updatedWinnerId,
      preview_image: updatedPreviewImage,
      updated_at: now,
    });

    // Unlock next bot difficulty tier when human player wins a bot match
    const isBotMatch = Boolean(
      match.current_state?.vsBot ||
      args.currentState?.vsBot ||
      match.current_state?.matchMode === "bot" ||
      args.currentState?.matchMode === "bot"
    );
    if (updatedStatus === "completed" && isBotMatch && updatedWinnerId && updatedWinnerId === match.players[0]) {
      try {
        const humanUser: any = await ctx.db.get(match.players[0] as any);
        if (humanUser) {
          const difficulty = String(
            args.currentState?.botDifficulty || match.current_state?.botDifficulty || "rookie"
          );
          const beatenIndex = Math.max(0, BOT_DIFFICULTY_ORDER.indexOf(difficulty as any));
          const existingUnlocks: Record<string, number> = { ...(humanUser.botUnlocks || {}) };
          const prevTier = typeof existingUnlocks[match.game_type] === "number" ? existingUnlocks[match.game_type] : 0;
          const nextTier = Math.min(BOT_DIFFICULTY_ORDER.length - 1, Math.max(prevTier, beatenIndex + 1));
          if (nextTier > prevTier || existingUnlocks[match.game_type] === undefined) {
            existingUnlocks[match.game_type] = nextTier;
            await ctx.db.patch(humanUser._id, { botUnlocks: existingUnlocks });
          }
        }
      } catch {}
    }

    if (args.postMessageToChat !== false) {
      const gameTitle = GAME_TITLES[match.game_type] || match.game_type;
      let turnContent = `🎮 ${gameTitle} — Turn #${newTurnNumber}`;

      if (updatedStatus === "completed") {
        if (updatedWinnerId && updatedWinnerId !== "draw") {
          turnContent = `🏆 Won ${gameTitle}!`;
        } else {
          turnContent = `🤝 Match Drawn in ${gameTitle}`;
        }
      } else if (updatedStatus === "abandoned") {
        turnContent = `🏳️ Abandoned ${gameTitle}`;
      }

      const clientMessageId = `turn-${args.matchId}-${newTurnNumber}-${now}`;

      if (match.conversationId) {
        const conv = await ctx.db.get(match.conversationId);
        const isSelfVault = !!(
          conv &&
          conv.participant1 === args.userId &&
          conv.participant2 === args.userId
        );
        const initialStatus: "SENT" | "DELIVERED" = isSelfVault
          ? "DELIVERED"
          : "SENT";

        let validSenderId = args.userId;
        if (conv) {
          if (args.userId !== conv.participant1 && args.userId !== conv.participant2) {
            validSenderId = conv.participant1;
          }
        }

        await ctx.db.insert("messages", {
          conversationId: match.conversationId,
          senderId: validSenderId as any,
          clientMessageId,
          content: turnContent,
          message_type: "game_turn",
          match_id: args.matchId,
          status: initialStatus,
          createdAt: now,
        });

        await ctx.db.patch(match.conversationId, {
          lastMessageAt: now,
        });
      } else if (match.circleId) {
        let validSenderId = args.userId;
        if (args.userId === "solo_player_2") {
          validSenderId = match.players[0];
        }

        await ctx.db.insert("circleMessages", {
          circleId: match.circleId,
          senderId: validSenderId as any,
          clientMessageId,
          content: turnContent,
          message_type: "game_turn",
          match_id: args.matchId,
          createdAt: now,
        });

        await ctx.db.patch(match.circleId, {
          lastMessageAt: now,
        });
      }
    }

    const updatedMatch = await ctx.db.get(args.matchId);
    return await enrichMatchWithProfiles(ctx, updatedMatch);
  },
});

export const getMatch = query({
  args: {
    matchId: v.optional(v.id("game_matches")),
  },
  handler: async (ctx, args) => {
    if (!args.matchId) return null;
    const match = await ctx.db.get(args.matchId);
    if (!match) return null;
    return await enrichMatchWithProfiles(ctx, match);
  },
});

export const getMatchSyncMeta = query({
  args: {
    matchId: v.optional(v.id("game_matches")),
  },
  handler: async (ctx, args) => {
    if (!args.matchId) return null;
    const match = await ctx.db.get(args.matchId);
    if (!match) return null;
    return {
      _id: match._id,
      turn_number: match.turn_number,
      turn_user_id: match.turn_user_id,
      status: match.status,
      updated_at: match.updated_at,
    };
  },
});

export const getMatchTurns = query({
  args: {
    matchId: v.optional(v.id("game_matches")),
  },
  handler: async (ctx, args) => {
    if (!args.matchId) return [];
    const match = await ctx.db.get(args.matchId);
    if (!match) return [];

    let messages: any[] = [];
    if (match.conversationId) {
      messages = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) => q.eq("conversationId", match.conversationId!))
        .filter((q) => q.eq(q.field("match_id"), args.matchId))
        .collect();
    } else if (match.circleId) {
      messages = await ctx.db
        .query("circleMessages")
        .withIndex("by_circle", (q) => q.eq("circleId", match.circleId!))
        .filter((q) => q.eq(q.field("match_id"), args.matchId))
        .collect();
    }

    messages.sort((a, b) => a.createdAt - b.createdAt);

    return await Promise.all(
      messages.map(async (msg, index) => {
        let senderName = "Player";
        let avatarUrl: string | null = null;
        if (msg.senderId) {
          try {
            const user: any = await ctx.db.get(msg.senderId as any);
            if (user) {
              senderName = user.displayName || user.username || "Player";
              avatarUrl = user.avatarUrl || null;
            }
          } catch {}
        }
        return {
          id: msg._id,
          turnIndex: index,
          content: msg.content,
          senderId: msg.senderId,
          senderName,
          avatarUrl,
          createdAt: msg.createdAt,
        };
      })
    );
  },
});

export const rematch = mutation({
  args: {
    matchId: v.id("game_matches"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const prevMatch = await ctx.db.get(args.matchId);
    if (!prevMatch) throw new Error("Match not found");

    const otherPlayer =
      prevMatch.players.find((p: string) => p !== args.userId) || "solo_player_2";
    const players = [args.userId, otherPlayer];
    const isSolo = otherPlayer === "solo_player_2";
    const prevWasBot = Boolean(prevMatch.current_state?.vsBot || prevMatch.current_state?.matchMode === "bot");
    const prevDifficulty = prevMatch.current_state?.botDifficulty || "rookie";
    const initialState = getInitialGameState(
      prevMatch.game_type,
      players,
      isSolo
        ? {
            matchMode: prevWasBot ? "bot" : "pvp",
            botDifficulty: prevDifficulty,
          }
        : undefined
    );
    const now = Date.now();

    const newMatchId = await ctx.db.insert("game_matches", {
      chat_id: prevMatch.chat_id,
      conversationId: prevMatch.conversationId,
      circleId: prevMatch.circleId,
      game_type: prevMatch.game_type,
      players,
      turn_user_id: args.userId,
      turn_number: 0,
      status: "active",
      current_state: initialState,
      created_at: now,
      updated_at: now,
    });

    const gameTitle = GAME_TITLES[prevMatch.game_type] || prevMatch.game_type;
    const initialContent = `🎮 Rematch Started: ${gameTitle}`;
    const clientMessageId = `rematch-${newMatchId}-${now}`;

    if (prevMatch.conversationId) {
      await ctx.db.insert("messages", {
        conversationId: prevMatch.conversationId,
        senderId: args.userId,
        clientMessageId,
        content: initialContent,
        message_type: "game_turn",
        match_id: newMatchId,
        status: "SENT",
        createdAt: now,
      });

      await ctx.db.patch(prevMatch.conversationId, {
        lastMessageAt: now,
      });
    } else if (prevMatch.circleId) {
      await ctx.db.insert("circleMessages", {
        circleId: prevMatch.circleId,
        senderId: args.userId,
        clientMessageId,
        content: initialContent,
        message_type: "game_turn",
        match_id: newMatchId,
        createdAt: now,
      });

      await ctx.db.patch(prevMatch.circleId, {
        lastMessageAt: now,
      });
    }

    const newMatch = await ctx.db.get(newMatchId);
    return await enrichMatchWithProfiles(ctx, newMatch);
  },
});

export const syncBotUnlocks = mutation({
  args: {
    userId: v.id("users"),
    botUnlocks: v.record(v.string(), v.number()),
  },
  handler: async (ctx, args) => {
    const user: any = await ctx.db.get(args.userId);
    if (!user) return null;
    const merged: Record<string, number> = { ...(user.botUnlocks || {}) };
    let changed = false;
    for (const [gameType, tier] of Object.entries(args.botUnlocks || {})) {
      const clamped = Math.max(0, Math.min(BOT_DIFFICULTY_ORDER.length - 1, Math.floor(tier)));
      const prev = typeof merged[gameType] === "number" ? merged[gameType] : 0;
      if (clamped > prev) {
        merged[gameType] = clamped;
        changed = true;
      }
    }
    if (changed) {
      await ctx.db.patch(args.userId, { botUnlocks: merged });
    }
    return merged;
  },
});
