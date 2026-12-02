import {
  RegisterInput,
  LoginInput,
  UpdateProfileInput,
  SignUploadUrlInput,
  SignUploadUrlResponse,
  UserProfile,
  MessageDto,
  GameType,
} from '@chatso/shared';
import { convex, api as convexApi } from '../convex.js';
import { offlineStore } from './offlineStore.js';

let currentToken = localStorage.getItem('chatso_token') || '';

export const setAuthToken = (token: string | null) => {
  if (token) {
    currentToken = token;
    localStorage.setItem('chatso_token', token);
  } else {
    currentToken = '';
    localStorage.removeItem('chatso_token');
  }
};

export const getAuthToken = () => currentToken;

export function formatConvexUser(user: any): UserProfile {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    phoneNumber: user.phoneNumber || undefined,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl || undefined,
    status: user.status,
    bio: user.bio || undefined,
    sendReadReceipts: user.sendReadReceipts !== false,
    sendTypingIndicators: user.sendTypingIndicators !== false,
    allowCalls: user.allowCalls !== false,
    botUnlocks: user.botUnlocks || {},
    wallpaperSettings: user.wallpaperSettings || null,
    lastSeenAt: new Date(user.lastSeenAt || Date.now()).toISOString(),
    createdAt: new Date(user._creationTime || user.createdAt || Date.now()).toISOString(),
  };
}

export function formatConvexMessage(m: any): MessageDto {
  return {
    id: m._id,
    conversationId: m.conversationId,
    circleId: m.circleId,
    senderId: m.senderId,
    clientMessageId: m.clientMessageId,
    content: m.content,
    attachmentUrl: m.attachmentUrl,
    attachmentName: m.attachmentName,
    attachmentSize: m.attachmentSize,
    attachmentMime: m.attachmentMime,
    status: m.status,
    replyToId: m.replyToId,
    replySnippet: m.replySnippet,
    isEdited: m.isEdited,
    editedAt: m.editedAt,
    isDeleted: m.isDeleted,
    deletedAt: m.deletedAt,
    isSilent: m.isSilent,
    isPinned: m.isPinned,
    voiceDuration: m.voiceDuration,
    pollId: m.pollId,
    messageType: m.message_type || m.messageType || undefined,
    matchId: m.match_id || m.matchId || undefined,
    reactions: m.reactions || [],
    createdAt: new Date(m.createdAt).toISOString(),
  };
}

/** Fetches contacted users from Convex and falls back to offlineStore on network failure. */
async function fetchContactedUsersWithFallback(throwWhenUncached: boolean): Promise<{ users: UserProfile[] }> {
  const cachedUser = offlineStore.getUser();
  let userId = cachedUser?.id || '';
  try {
    const me = await api.getMe();
    userId = me.user.id;
    const users = await convex.query(convexApi.users.listContactedUsers, {
      currentUserId: userId as any,
    });
    const formatted = users.map(formatConvexUser);
    offlineStore.saveContacts(userId, formatted);
    return { users: formatted };
  } catch (err) {
    const cached = userId ? offlineStore.getContacts(userId) : [];
    if (!throwWhenUncached || cached.length > 0 || cachedUser) {
      return { users: cached };
    }
    throw err;
  }
}

export const api = {
  register: async (data: RegisterInput) => {
    const res = await convex.mutation(convexApi.users.register, {
      username: data.username,
      email: data.email,
      password: data.password,
      displayName: data.displayName || data.username,
      deviceName: typeof navigator !== 'undefined' ? (navigator.userAgent.includes('Mobile') ? 'Mobile Device' : 'Desktop Browser') : 'Browser',
    });
    setAuthToken(res.sessionToken);
    return { token: res.sessionToken, user: formatConvexUser(res.user) };
  },

  login: async (data: LoginInput) => {
    const res = await convex.mutation(convexApi.users.login, {
      usernameOrEmail: data.usernameOrEmail,
      password: data.password,
      deviceName: typeof navigator !== 'undefined' ? (navigator.userAgent.includes('Mobile') ? 'Mobile Device' : 'Desktop Browser') : 'Browser',
    });
    setAuthToken(res.sessionToken);
    return { token: res.sessionToken, user: formatConvexUser(res.user) };
  },

  requestSignupVerification: async (data: {
    username: string;
    email: string;
    displayName?: string;
    password?: string;
  }) => {
    return await convex.action(convexApi.auth_email.requestSignupVerification, {
      username: data.username,
      email: data.email,
      displayName: data.displayName,
      password: data.password,
    });
  },

  verifySignupByLink: async (data: { email: string; code: string }) => {
    const res = await convex.mutation(convexApi.auth_email.verifySignupByLink, {
      email: data.email,
      code: data.code,
    });
    setAuthToken(res.sessionToken);
    return { token: res.sessionToken, user: formatConvexUser(res.user) };
  },

  verifyAndRegister: async (data: RegisterInput & { code: string }) => {
    const res = await convex.mutation(convexApi.auth_email.verifyAndRegister, {
      username: data.username,
      email: data.email,
      password: data.password,
      displayName: data.displayName || data.username,
      code: data.code,
    });
    setAuthToken(res.sessionToken);
    return { token: res.sessionToken, user: formatConvexUser(res.user) };
  },

  requestPasswordReset: async (data: { email: string }) => {
    return await convex.action(convexApi.auth_email.requestPasswordReset, {
      email: data.email,
    });
  },

  resetPasswordWithCode: async (data: { email: string; code: string; newPassword: string }) => {
    const res = await convex.mutation(convexApi.auth_email.resetPasswordWithCode, {
      email: data.email,
      code: data.code,
      newPassword: data.newPassword,
    });
    setAuthToken(res.sessionToken);
    return { token: res.sessionToken, user: formatConvexUser(res.user) };
  },

  getMe: async () => {
    if (!currentToken) throw new Error('Not logged in');
    let user: any;
    try {
      user = await convex.query(convexApi.users.getMe, { sessionToken: currentToken });
    } catch (err) {
      const cachedUser = offlineStore.getUser();
      if (cachedUser) {
        return { user: cachedUser };
      }
      throw err;
    }
    if (!user) {
      offlineStore.saveUser(null);
      throw new Error('User not found');
    }
    const formatted = formatConvexUser(user);
    offlineStore.saveUser(formatted);
    return { user: formatted };
  },

  logout: async () => {
    if (currentToken) {
      try {
        await convex.mutation(convexApi.users.logout, { sessionToken: currentToken });
      } catch {}
      setAuthToken(null);
    }
  },

  getUsers: async () => fetchContactedUsersWithFallback(false),

  getContactedUsers: async () => fetchContactedUsersWithFallback(true),

  searchUsers: async (queryStr: string) => {
    try {
      const me = await api.getMe();
      const users = await convex.query(convexApi.users.searchUsers, {
        query: queryStr,
        currentUserId: me.user.id as any,
      });
      return { users: users.map(formatConvexUser) };
    } catch {
      return { users: [] };
    }
  },

  updateProfile: async (data: UpdateProfileInput & { bio?: string; sendReadReceipts?: boolean; sendTypingIndicators?: boolean; allowCalls?: boolean; clearAvatar?: boolean; wallpaperSettings?: string | null }) => {
    const me = await api.getMe();
    const shouldClearAvatar = data.clearAvatar === true || data.avatarUrl === null;
    const updated = await convex.mutation(convexApi.users.updateProfile, {
      userId: me.user.id as any,
      displayName: data.displayName,
      avatarUrl: shouldClearAvatar ? undefined : (data.avatarUrl || undefined),
      clearAvatar: shouldClearAvatar ? true : undefined,
      status: data.status,
      phoneNumber: data.phoneNumber || undefined,
      bio: data.bio,
      sendReadReceipts: data.sendReadReceipts,
      sendTypingIndicators: data.sendTypingIndicators,
      allowCalls: data.allowCalls,
      wallpaperSettings: data.wallpaperSettings ?? undefined,
    });
    return { user: formatConvexUser(updated) };
  },

  updateWallpaperSettings: async (userId: string, wallpaperSettings: string) => {
    return await convex.mutation(convexApi.users.updateWallpaperSettings, {
      userId: userId as any,
      wallpaperSettings,
    });
  },

  setPresence: async (status: 'ONLINE' | 'BUSY' | 'OFFLINE' | 'LOW_BATTERY' | 'DEEP_FOCUS', userId?: string) => {
    try {
      const targetUserId = userId || (await api.getMe()).user.id;
      await convex.mutation(convexApi.users.setPresence, {
        userId: targetUserId as any,
        status,
      });
    } catch (err) {
      console.warn('[API] setPresence failed:', err);
    }
  },

  heartbeat: async (status?: 'ONLINE' | 'BUSY' | 'OFFLINE' | 'LOW_BATTERY' | 'DEEP_FOCUS', userId?: string) => {
    try {
      const targetUserId = userId || (await api.getMe()).user.id;
      await convex.mutation(convexApi.users.heartbeat, {
        userId: targetUserId as any,
        status,
      });
    } catch {
      // Background heartbeat failures are non-blocking
    }
  },

  getMessages: async (peerId: string) => {
    const me = await api.getMe();
    const conv = await convex.mutation(convexApi.messages.getOrCreateConversation, {
      userId1: me.user.id as any,
      userId2: peerId as any,
    });
    if (!conv) throw new Error('Failed to load conversation');

    const msgs = await convex.query(convexApi.messages.listMessages, {
      conversationId: conv._id,
      currentUserId: me.user.id as any,
    });
    return {
      conversationId: conv._id,
      conversationStatus: conv.status || 'ACCEPTED',
      initiatorId: conv.initiatorId,
      isSelfVault: !!conv.isSelfVault,
      pinnedMessageId: conv.pinnedMessageId,
      messages: msgs.map(formatConvexMessage),
      nextCursor: null,
    };
  },

  getOrCreateConversation: async (userId1: string, userId2: string) => {
    return await convex.mutation(convexApi.messages.getOrCreateConversation, {
      userId1: userId1 as any,
      userId2: userId2 as any,
    });
  },

  getOrCreatePersonalVault: async () => {
    const me = await api.getMe();
    const vault = await convex.mutation(convexApi.messages.getOrCreatePersonalVault, {
      userId: me.user.id as any,
    });
    return vault;
  },

  sendMessage: async (params: {
    conversationId: string;
    senderId: string;
    clientMessageId: string;
    content: string;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentSize?: number;
    attachmentMime?: string;
    replyToId?: string;
    isSilent?: boolean;
    voiceDuration?: number;
    pollId?: string;
    messageType?: 'text' | 'game_turn' | string;
    matchId?: string;
  }) => {
    return await convex.mutation(convexApi.messages.sendMessage, {
      conversationId: params.conversationId as any,
      senderId: params.senderId as any,
      clientMessageId: params.clientMessageId,
      content: params.content,
      attachmentUrl: params.attachmentUrl,
      attachmentName: params.attachmentName,
      attachmentSize: params.attachmentSize,
      attachmentMime: params.attachmentMime,
      replyToId: params.replyToId as any,
      isSilent: params.isSilent,
      voiceDuration: params.voiceDuration,
      pollId: params.pollId as any,
      message_type: params.messageType,
      match_id: params.matchId as any,
    });
  },

  editMessage: async (messageId: string, newContent: string) => {
    const me = await api.getMe();
    return await convex.mutation(convexApi.messages.editMessage, {
      messageId: messageId as any,
      userId: me.user.id as any,
      newContent,
    });
  },

  deleteMessage: async (messageId: string) => {
    const me = await api.getMe();
    return await convex.mutation(convexApi.messages.deleteMessage, {
      messageId: messageId as any,
      userId: me.user.id as any,
    });
  },

  toggleReaction: async (messageId: string, emoji: string) => {
    const me = await api.getMe();
    return await convex.mutation(convexApi.messages.toggleReaction, {
      messageId: messageId as any,
      userId: me.user.id as any,
      emoji,
    });
  },

  togglePinMessage: async (conversationId: string, messageId: string) => {
    const me = await api.getMe();
    return await convex.mutation(convexApi.messages.togglePinMessage, {
      conversationId: conversationId as any,
      messageId: messageId as any,
      userId: me.user.id as any,
    });
  },

  saveMessage: async (messageId: string) => {
    const me = await api.getMe();
    return await convex.mutation(convexApi.messages.saveMessage, {
      userId: me.user.id as any,
      messageId: messageId as any,
    });
  },

  unsaveMessage: async (messageId: string) => {
    const me = await api.getMe();
    return await convex.mutation(convexApi.messages.unsaveMessage, {
      userId: me.user.id as any,
      messageId: messageId as any,
    });
  },

  respondToHandshake: async (conversationId: string, action: 'ACCEPT' | 'DECLINE') => {
    const me = await api.getMe();
    return await convex.mutation(convexApi.messages.respondToHandshake, {
      conversationId: conversationId as any,
      currentUserId: me.user.id as any,
      action,
    });
  },

  markMessagesDelivered: async (userId: string, conversationId?: string) => {
    try {
      await convex.mutation(convexApi.messages.markMessagesDelivered, {
        userId: userId as any,
        conversationId: conversationId as any,
      });
    } catch (err) {
      console.warn('[API] markMessagesDelivered failed:', err);
    }
  },

  signUploadUrl: async (data: SignUploadUrlInput): Promise<SignUploadUrlResponse> => {
    const uploadUrl = await convex.mutation(convexApi.files.generateUploadUrl, {
      fileSize: data.fileSize,
    });
    return {
      uploadUrl,
      publicUrl: uploadUrl,
      expiresInSeconds: 900,
      fileName: data.fileName,
      sanitizedKey: data.fileName,
    };
  },

  getIceServers: async () => ({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  }),

  // Mini-Games
  createGameMatch: async (params: {
    chatId: string;
    conversationId?: string;
    circleId?: string;
    gameType: GameType;
    creatorId: string;
    opponentId?: string;
    isSilent?: boolean;
    matchMode?: 'pvp' | 'bot';
    botDifficulty?: string;
  }) => {
    return await convex.mutation(convexApi.games.createMatch, {
      chatId: params.chatId,
      conversationId: params.conversationId as any,
      circleId: params.circleId as any,
      gameType: params.gameType,
      creatorId: params.creatorId as any,
      opponentId: params.opponentId,
      isSilent: params.isSilent,
      matchMode: params.matchMode,
      botDifficulty: params.botDifficulty,
    });
  },

  syncBotUnlocks: async (userId: string, botUnlocks: Record<string, number>) => {
    try {
      return await convex.mutation(convexApi.games.syncBotUnlocks, {
        userId: userId as any,
        botUnlocks,
      });
    } catch {
      return null;
    }
  },

  submitGameTurn: async (params: {
    matchId: string;
    userId: string;
    lastMove: any;
    currentState: any;
    nextTurnUserId?: string | null;
    status?: 'active' | 'completed' | 'abandoned';
    winnerId?: string | null;
    previewImage?: string | null;
    postMessageToChat?: boolean;
    expectedTurnNumber?: number;
  }) => {
    return await convex.mutation(convexApi.games.submitTurn, {
      matchId: params.matchId as any,
      userId: params.userId,
      lastMove: params.lastMove,
      currentState: params.currentState,
      nextTurnUserId: params.nextTurnUserId ?? undefined,
      status: params.status,
      winnerId: params.winnerId ?? undefined,
      previewImage: params.previewImage ?? undefined,
      postMessageToChat: params.postMessageToChat,
      expectedTurnNumber: params.expectedTurnNumber,
    });
  },

  getGameMatch: async (matchId?: string) => {
    if (!matchId) return null;
    return await convex.query(convexApi.games.getMatch, {
      matchId: matchId as any,
    });
  },

  rematchGame: async (matchId: string, userId: string) => {
    return await convex.mutation(convexApi.games.rematch, {
      matchId: matchId as any,
      userId: userId as any,
    });
  },
};
