import React, { useState, useEffect, useCallback, useRef } from 'react';
import { UserProfile, MessageDto, SOCKET_EVENTS } from '@chatso/shared';
import { useAuth } from './hooks/useAuth.js';
import { useSocket } from './hooks/useSocket.js';
import { useWebRTC } from './hooks/useWebRTC.js';
import { api, formatConvexMessage } from './services/api.js';
import { AuthScreen } from './components/AuthScreen.js';
import { Sidebar } from './components/Sidebar.js';
import { NavigationRail } from './components/NavigationRail.js';
import { MainChat } from './components/MainChat.js';
import { CircleChat } from './components/CircleChat.js';
import { VideoCallOverlay } from './components/VideoCallOverlay.js';
import { IncomingCallDialog } from './components/IncomingCallDialog.js';
import { MessageSquare, Gamepad2, WifiOff } from 'lucide-react';
import { convex, api as convexApi } from './convex.js';
import { NotificationService, sound } from './services/notifications.js';
import { NotificationsPanel } from './components/NotificationsPanel.js';
import { ThemeProvider } from './hooks/useTheme.js';
import { offlineStore } from './services/offlineStore.js';
import { initOfflineSync, isNetworkOnline } from './services/offlineSync.js';
import { messageMemoryCache } from './services/messageMemoryCache.js';
import { isCircleUnread, markCircleRead, useCircleReadVersion } from './services/circleReadState.js';

export const AppContent: React.FC = () => {
  const { user: currentUser, isAuthenticated, isLoading } = useAuth();
  const { socket } = useSocket();
  const webrtc = useWebRTC(socket);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);

  const [activeConvInfo, setActiveConvInfo] = useState<{
    conversationId?: string;
    status?: 'ACCEPTED' | 'PENDING' | 'DECLINED';
    initiatorId?: string;
    isSelfVault?: boolean;
    pinnedMessageId?: string;
  }>({});

  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [peerTypingMap, setPeerTypingMap] = useState<Record<string, boolean>>({});
  const [isNotificationsPanelOpen, setIsNotificationsPanelOpen] = useState(false);
  const [unreadMap, setUnreadMap] = useState<Record<string, number>>({});
  const [lastMessageMap, setLastMessageMap] = useState<
    Record<string, { content?: string; attachmentName?: string; createdAt: number; senderId?: string; status?: any }>
  >({});
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'chats' | 'circles' | 'requests' | 'calls' | 'settings'>('chats');
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [myCircles, setMyCircles] = useState<any[]>([]);
  useCircleReadVersion();
  const [isOnline, setIsOnline] = useState<boolean>(() => isNetworkOnline());
  const notifiedMsgIdsRef = useRef<Set<string>>(new Set());
  const isInitialSummariesLoadRef = useRef(true);
  const lastMessageMapRef = useRef<Record<string, any>>({});
  const selectedUserRef = useRef<UserProfile | null>(null);
  const usersRef = useRef<UserProfile[]>([]);
  const prevPeerIdRef = useRef<string | null>(null);
  const sendReadReceiptsRef = useRef<boolean>(currentUser?.sendReadReceipts !== false);
  const deepLinkHandledRef = useRef(false);

  useEffect(() => {
    lastMessageMapRef.current = lastMessageMap;
  }, [lastMessageMap]);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  useEffect(() => {
    sendReadReceiptsRef.current = currentUser?.sendReadReceipts !== false;
  }, [currentUser?.sendReadReceipts]);

  // Track online/offline network transitions
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initialize background offline game-turn sync engine when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;
    return initOfflineSync();
  }, [isAuthenticated]);

  // Immediately hydrate contacts & conversation summaries from local cache on login/boot
  useEffect(() => {
    if (!currentUser?.id) return;
    const cachedContacts = offlineStore.getContacts(currentUser.id);
    if (cachedContacts.length > 0) {
      setUsers((prev) => {
        if (prev.length === 0) return cachedContacts;
        const byId = new Map<string, UserProfile>();
        for (const c of cachedContacts) byId.set(c.id, c);
        for (const u of prev) byId.set(u.id, u);
        return Array.from(byId.values());
      });
    }

    const cachedSummaries = offlineStore.getSummaries(currentUser.id);
    if (cachedSummaries) {
      setUnreadMap((prev) => ({ ...cachedSummaries.unreadMap, ...prev }));
      setLastMessageMap((prev) => ({ ...cachedSummaries.lastMessageMap, ...prev }));
    }
  }, [currentUser?.id]);

  // Watch pending handshake requests count for notification badge
  useEffect(() => {
    if (!currentUser?.id) return;
    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.messages.listPendingRequests, {
        currentUserId: currentUser.id as any,
      });
      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (Array.isArray(res)) setPendingRequestsCount(res.length);
      });
    } catch (err) {
      console.warn('Pending requests count watch error:', err);
    }
    return () => {
      if (unsub) unsub();
    };
  }, [currentUser?.id]);

  const totalUnreadChats = Object.values(unreadMap).reduce((acc, curr) => acc + (curr || 0), 0);
  const unreadCirclesCount = myCircles.filter(
    (circle) => circle._id !== selectedCircleId && isCircleUnread(circle, currentUser?.id)
  ).length;

  // Watch Circles for real unread badge count
  useEffect(() => {
    if (!currentUser?.id) {
      setMyCircles([]);
      return;
    }
    const cachedCircles = offlineStore.getCircles(currentUser.id);
    if (cachedCircles.length > 0) {
      setMyCircles((prev) => (prev.length > 0 ? prev : cachedCircles));
    }

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.circles.listMyCircles, {
        userId: currentUser.id as any,
      });
      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (Array.isArray(res)) {
          if (res.length > 0 || isNetworkOnline()) {
            setMyCircles(res);
          }
          if (res.length > 0) {
            offlineStore.saveCircles(currentUser.id, res);
          }
        }
      });
    } catch (err) {
      console.warn('Circles nav watch error:', err);
    }
    return () => {
      if (unsub) unsub();
    };
  }, [currentUser?.id]);

  // Keep active circle marked as read while viewing it
  useEffect(() => {
    if (selectedCircleId) {
      markCircleRead(selectedCircleId, Date.now());
    }
  }, [selectedCircleId, myCircles]);

  // Synchronize browser history and handle hardware/browser Back button
  const handleSelectUser = useCallback((u: UserProfile | null) => {
    setSelectedCircleId(null);
    setSelectedUser(u);
    if (u) {
      void NotificationService.dismissNotificationsForChat(u.id);
      setUsers((prev) => {
        if (!prev.some((existing) => existing.id === u.id)) {
          return [u, ...prev];
        }
        return prev;
      });
      if (window.history.state?.chatUserId !== u.id) {
        window.history.pushState({ view: 'chat', chatUserId: u.id }, '', `#chat=${u.id}`);
      }
    } else {
      if (window.history.state?.chatUserId || window.location.hash.startsWith('#chat')) {
        window.history.back();
      }
    }
  }, []);

  // Auto-dismiss notifications whenever an active chat is open
  useEffect(() => {
    if (selectedUser?.id) {
      void NotificationService.dismissNotificationsForChat(selectedUser.id);
    }
  }, [selectedUser?.id]);

  // Deep-link to `#chat=<id>` on initial launch from a notification
  useEffect(() => {
    if (deepLinkHandledRef.current || selectedUser || users.length === 0) return;
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    if (!hash.startsWith('#chat=')) {
      deepLinkHandledRef.current = true;
      return;
    }
    const targetId = decodeURIComponent(hash.slice('#chat='.length));
    const target = users.find((u) => u.id === targetId);
    if (target) {
      deepLinkHandledRef.current = true;
      handleSelectUser(target);
    }
  }, [users, selectedUser, handleSelectUser]);

  // Suppress native browser context menus across installed app chrome (except text inputs)
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          !!target.closest('[contenteditable="true"]'))
      ) {
        return;
      }
      e.preventDefault();
    };

    document.addEventListener('contextmenu', handleContextMenu);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  const handleSelectCircle = useCallback((circleId: string | null) => {
    setSelectedUser(null);
    setSelectedCircleId(circleId);
    if (circleId) {
      markCircleRead(circleId, Date.now());
      if (window.history.state?.circleId !== circleId) {
        window.history.pushState({ view: 'circle', circleId }, '', `#circle=${circleId}`);
      }
    } else {
      if (window.history.state?.circleId || window.location.hash.startsWith('#circle')) {
        window.history.back();
      }
    }
  }, []);

  const handleBackFromChat = useCallback(() => {
    if (window.history.state?.chatUserId || window.location.hash.startsWith('#chat')) {
      window.history.back();
    } else {
      setSelectedUser(null);
    }
  }, []);

  const handleOpenNotificationsPanel = useCallback(() => {
    window.history.pushState({ view: 'modal', modal: 'notifications' }, '', '#notifications');
    setIsNotificationsPanelOpen(true);
  }, []);

  const handleCloseNotificationsPanel = useCallback(() => {
    setIsNotificationsPanelOpen(false);
    if (window.location.hash === '#notifications') {
      window.history.back();
    }
  }, []);

  // Listen to popstate
  useEffect(() => {
    if (!window.history.state) {
      window.history.replaceState(
        { view: 'root' },
        '',
        window.location.pathname + window.location.search + window.location.hash
      );
    }

    const handlePopState = (event: PopStateEvent) => {
      if (isNotificationsPanelOpen) {
        setIsNotificationsPanelOpen(false);
        return;
      }

      if (isNotificationsPanelOpen) {
        setIsNotificationsPanelOpen(false);
        return;
      }

      const state = event.state;
      if (state?.circleId) {
        markCircleRead(state.circleId, Date.now());
        setSelectedCircleId(state.circleId);
        setSelectedUser(null);
      } else if (state?.chatUserId) {
        setSelectedCircleId(null);
        const u = users.find((user) => user.id === state.chatUserId);
        if (u) setSelectedUser(u);
      } else {
        setSelectedUser(null);
        setSelectedCircleId(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isNotificationsPanelOpen, users]);

  // Sync in-app notification center unread count
  useEffect(() => {
    const unsub = NotificationService.subscribe((list) => {
      setUnreadNotificationsCount(list.filter((n) => !n.read).length);
    });
    return () => unsub();
  }, []);

  // Watch conversation summaries
  useEffect(() => {
    if (!currentUser?.id) return;

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(
        convexApi.messages.getUserChatSummaries,
        { userId: currentUser.id }
      );

      unsub = watch.onUpdate(() => {
        const summaries = watch.localQueryResult();
        if (Array.isArray(summaries)) {
          const newUnreadMap: Record<string, number> = {};
          const newLastMsgMap: Record<string, any> = {};
          let totalUnread = 0;

          summaries.forEach((s: any) => {
            if (s.otherUserId) {
              const count = s.otherUserId === selectedUserRef.current?.id ? 0 : (s.unreadCount || 0);
              newUnreadMap[s.otherUserId] = count;
              totalUnread += count;
              if (s.lastMessage) {
                newLastMsgMap[s.otherUserId] = s.lastMessage;

                const msgId = s.lastMessage.id || s.lastMessage._id;
                if (isInitialSummariesLoadRef.current) {
                  if (msgId) notifiedMsgIdsRef.current.add(msgId);
                } else if (msgId && !notifiedMsgIdsRef.current.has(msgId)) {
                  notifiedMsgIdsRef.current.add(msgId);
                  // If from someone else and user is not currently in active chat
                  if (s.lastMessage.senderId !== currentUser?.id) {
                    const isLookingAtChat = typeof document !== 'undefined' && !document.hidden && selectedUserRef.current?.id === s.otherUserId;
                    if (!isLookingAtChat) {
                      const peerName = s.otherUser?.displayName || s.otherUser?.username || 'New Message';
                      const isQuiet = s.lastMessage.isSilent || currentUser?.status === 'LOW_BATTERY' || currentUser?.status === 'DEEP_FOCUS';
                      NotificationService.notify(peerName, {
                        body: s.lastMessage.content || (s.lastMessage.attachmentName ? `Attachment: ${s.lastMessage.attachmentName}` : 'Sent an attachment'),
                        tag: `chat-${s.otherUserId}`,
                        senderId: s.otherUserId,
                        conversationId: s.conversationId,
                        targetUserId: currentUser?.id,
                        messageId: msgId,
                        silent: isQuiet,
                        onClick: () => {
                          if (s.otherUser) {
                            handleSelectUser(s.otherUser);
                          }
                        },
                      });
                    }
                  }
                }
              }
            }
          });

          if (isInitialSummariesLoadRef.current) {
            isInitialSummariesLoadRef.current = false;
          }

          setUnreadMap(newUnreadMap);
          setLastMessageMap(newLastMsgMap);
          NotificationService.updateBadge(totalUnread);
          offlineStore.saveSummaries(currentUser.id, newUnreadMap, newLastMsgMap);

          // If unreadMap / summaries reveal a peer not currently in users, restore them safely from summary or cache
          const cachedContacts = offlineStore.getContacts(currentUser.id);
          const summaryUsersById = new Map<string, UserProfile>();
          for (const s of summaries) {
            if (s.otherUserId && s.otherUser && s.otherUserId !== currentUser.id) {
              summaryUsersById.set(s.otherUserId, {
                id: s.otherUser._id || s.otherUser.id || s.otherUserId,
                username: s.otherUser.username,
                email: s.otherUser.email || '',
                phoneNumber: s.otherUser.phoneNumber || undefined,
                displayName: s.otherUser.displayName,
                avatarUrl: s.otherUser.avatarUrl || undefined,
                status: s.otherUser.status || 'OFFLINE',
                bio: s.otherUser.bio || undefined,
                sendReadReceipts: s.otherUser.sendReadReceipts !== false,
                sendTypingIndicators: s.otherUser.sendTypingIndicators !== false,
                allowCalls: s.otherUser.allowCalls !== false,
                lastSeenAt: new Date(s.otherUser.lastSeenAt || Date.now()).toISOString(),
                createdAt: new Date(s.otherUser._creationTime || s.otherUser.createdAt || Date.now()).toISOString(),
              });
            }
          }

          setUsers((prev) => {
            const existingIds = new Set(prev.map((u) => u.id));
            const additions: UserProfile[] = [];
            for (const uid of Object.keys(newUnreadMap)) {
              if (!existingIds.has(uid) && uid !== currentUser.id) {
                const resolved =
                  summaryUsersById.get(uid) ||
                  cachedContacts.find((c) => c.id === uid);
                if (resolved) {
                  additions.push(resolved);
                  existingIds.add(uid);
                }
              }
            }
            if (additions.length === 0) return prev;
            const next = [...prev, ...additions];
            offlineStore.saveContacts(currentUser.id, next);
            return next;
          });

          // Deliveries acknowledgement: If any message sent by someone else is pending delivery ('SENT'), mark DELIVERED
          if (currentUser?.id && isNetworkOnline()) {
            const hasPendingSent = summaries.some(
              (s: any) => s.lastMessage && s.lastMessage.senderId !== currentUser.id && s.lastMessage.status === 'SENT'
            );
            if (hasPendingSent) {
              api.markMessagesDelivered(currentUser.id);
            }
          }
        }
      });
    } catch (err) {
      console.warn('Convex summaries subscription error:', err);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [currentUser?.id]);

  // Watch contacted users list
  useEffect(() => {
    if (!currentUser?.id) return;

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(
        convexApi.users.listContactedUsers,
        { currentUserId: currentUser.id }
      );

      unsub = watch.onUpdate(() => {
        const contacted = watch.localQueryResult();
        if (Array.isArray(contacted)) {
          const formatted = contacted.map((u: any): UserProfile => ({
            id: u._id,
            username: u.username,
            email: u.email,
            phoneNumber: u.phoneNumber || undefined,
            displayName: u.displayName,
            avatarUrl: u.avatarUrl || undefined,
            status: u.status,
            bio: u.bio || undefined,
            sendReadReceipts: u.sendReadReceipts !== false,
            sendTypingIndicators: u.sendTypingIndicators !== false,
            allowCalls: u.allowCalls !== false,
            lastSeenAt: new Date(u.lastSeenAt || Date.now()).toISOString(),
            createdAt: new Date(u._creationTime || u.createdAt || Date.now()).toISOString(),
          }));

          const cachedContacts = offlineStore.getContacts(currentUser.id);
          const mergedMap = new Map<string, UserProfile>();
          const activePeer = selectedUserRef.current;
          if (activePeer) {
            mergedMap.set(activePeer.id, activePeer);
          }
          for (const u of formatted) {
            mergedMap.set(u.id, u);
          }
          const currentLastMsgMap = lastMessageMapRef.current;
          for (const cached of cachedContacts) {
            if (!mergedMap.has(cached.id) && currentLastMsgMap[cached.id]) {
              mergedMap.set(cached.id, cached);
            }
          }
          const merged = Array.from(mergedMap.values());

          if (merged.length > 0) {
            setUsers(merged);
            offlineStore.saveContacts(currentUser.id, merged);
          } else if (isNetworkOnline()) {
            setUsers((prev) => (prev.length > 0 && cachedContacts.length > 0 ? prev : merged));
          }
        }
      });
    } catch (err) {
      console.warn('Convex contacted users watch error:', err);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [currentUser?.id]);

  // Fetch contacted users on login
  const loadUsers = useCallback(async () => {
    if (!isNetworkOnline()) return;
    try {
      const res = await api.getContactedUsers();
      if (res.users.length > 0) {
        const mergedMap = new Map<string, UserProfile>();
        const activePeer = selectedUserRef.current;
        if (activePeer) {
          mergedMap.set(activePeer.id, activePeer);
        }
        for (const u of res.users) {
          mergedMap.set(u.id, u);
        }
        if (currentUser?.id) {
          const cached = offlineStore.getContacts(currentUser.id);
          const currentLastMsgMap = lastMessageMapRef.current;
          for (const c of cached) {
            if (!mergedMap.has(c.id) && currentLastMsgMap[c.id]) {
              mergedMap.set(c.id, c);
            }
          }
        }
        const merged = Array.from(mergedMap.values());
        setUsers(merged);
        if (currentUser?.id) {
          offlineStore.saveContacts(currentUser.id, merged);
        }
        if (
          !activePeer &&
          typeof window !== 'undefined' &&
          !window.location.hash.startsWith('#chat=') &&
          window.innerWidth >= 768
        ) {
          setSelectedUser(res.users[0]);
        }
      }
    } catch (err) {
      console.error('[App] Failed to load contacted users:', err);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    if (isAuthenticated) {
      loadUsers();
    }
  }, [isAuthenticated, loadUsers]);

  const currentUserIdRef = useRef<string | undefined>(currentUser?.id);
  const currentUserStatusRef = useRef<string | undefined>(currentUser?.status);

  useEffect(() => {
    currentUserIdRef.current = currentUser?.id;
    currentUserStatusRef.current = currentUser?.status;
  }, [currentUser?.id, currentUser?.status]);

  // Presence Lifecycle: Heartbeat while open + immediate OFFLINE on browser/tab close
  useEffect(() => {
    const userId = currentUser?.id;
    if (!userId) return;

    const isVisible = typeof document === 'undefined' || document.visibilityState !== 'hidden';

    // 1. Initial presence on mount: if user was marked OFFLINE, bring them to ONLINE
    if (isNetworkOnline() && isVisible) {
      if (currentUser?.status === 'OFFLINE') {
        api.setPresence('ONLINE', userId);
      } else {
        api.heartbeat(currentUser?.status as any, userId);
      }
      api.markMessagesDelivered(userId);
    }

    // 2. Regular heartbeat every 45 seconds to keep presence fresh while conserving mobile data
    const interval = setInterval(() => {
      if (!isNetworkOnline() || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
        return;
      }
      const uid = currentUserIdRef.current;
      const st = currentUserStatusRef.current;
      if (uid) {
        api.heartbeat(st as any, uid);
        api.markMessagesDelivered(uid);
      }
    }, 45000);

    // 3. Mark OFFLINE immediately when user closes the app, tab, or navigates away
    const handleClose = () => {
      const uid = currentUserIdRef.current;
      if (uid) {
        try {
          (convex as any).mutation(convexApi.users.setPresence, {
            userId: uid,
            status: 'OFFLINE',
          }).catch(() => {});
        } catch {}
      }
    };

    const handleVisibility = () => {
      if (!isNetworkOnline()) return;
      const uid = currentUserIdRef.current;
      const st = currentUserStatusRef.current;
      if (document.visibilityState === 'visible' && uid) {
        api.heartbeat(st as any, uid);
        api.markMessagesDelivered(uid);
      }
    };

    window.addEventListener('beforeunload', handleClose);
    window.addEventListener('pagehide', handleClose);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleClose);
      window.removeEventListener('pagehide', handleClose);
      document.removeEventListener('visibilitychange', handleVisibility);
      // NOTE: Do not invoke handleClose() here during React re-renders or navigation!
      // handleClose is solely for window beforeunload / pagehide events.
    };
  }, [currentUser?.id]);

  // Listen for Service Worker notification clicks (background wakeups)
  useEffect(() => {
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTIFICATION_CLICK' && event.data.senderId) {
        const target = users.find((u) => u.id === event.data.senderId);
        if (target) {
          handleSelectUser(target);
        } else {
          api.getContactedUsers().then((res) => {
            const found = res.users.find((u) => u.id === event.data.senderId);
            if (found) handleSelectUser(found);
          });
        }
      }
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      };
    }
  }, [users, handleSelectUser]);

  // Load message history and watch messages reactively when selectedUser changes
  // Register Web Push subscription for background texts and calls when user is logged in
  useEffect(() => {
    if (currentUser?.id) {
      NotificationService.registerPushSubscription(currentUser.id);
    }
  }, [currentUser?.id]);

  // Window focus & visibility handler: Marks active conversation as read and dismisses notifications when receiver returns/opens text
  useEffect(() => {
    const handleActive = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (selectedUser?.id) {
        void NotificationService.dismissNotificationsForChat(selectedUser.id);
      }
      if (selectedUser?.id && currentUser?.id && currentUser?.sendReadReceipts !== false) {
        if (activeConvInfo.conversationId) {
          (convex as any).mutation(convexApi.messages.markAsRead, {
            conversationId: activeConvInfo.conversationId,
            currentUserId: currentUser.id,
          }).catch(() => {});
        } else {
          (convex as any).mutation(convexApi.messages.markConversationAsRead, {
            currentUserId: currentUser.id,
            peerId: selectedUser.id,
          }).catch(() => {});
        }
        setUnreadMap((prev) => ({ ...prev, [selectedUser.id]: 0 }));
      }
    };

    window.addEventListener('visibilitychange', handleActive);
    window.addEventListener('focus', handleActive);
    return () => {
      window.removeEventListener('visibilitychange', handleActive);
      window.removeEventListener('focus', handleActive);
    };
  }, [selectedUser?.id, currentUser?.id, currentUser?.sendReadReceipts, activeConvInfo.conversationId]);

  useEffect(() => {
    const peerId = selectedUser?.id || null;
    if (!peerId) {
      prevPeerIdRef.current = null;
      setMessages([]);
      setActiveConvInfo({});
      return;
    }

    const isPeerSwitch = prevPeerIdRef.current !== peerId;
    prevPeerIdRef.current = peerId;

    const uid = currentUser?.id;
    const cacheKey = uid ? `peer:${uid}:${peerId}` : '';
    const isVisibleAndActive = typeof document !== 'undefined' && !document.hidden;

    // Only mark as read if the recipient has actively opened the tab/window while online
    if (isVisibleAndActive && isNetworkOnline() && uid && peerId && sendReadReceiptsRef.current) {
      (convex as any).mutation(convexApi.messages.markConversationAsRead, {
        currentUserId: uid,
        peerId,
      }).catch(() => {});
    }

    setUnreadMap((prev) => ({ ...prev, [peerId]: 0 }));

    let cancelled = false;
    let unsubWatch: (() => void) | null = null;
    let watchedConvId: string | null = null;

    const attachWatch = (convId: string) => {
      if (!convId || !uid || watchedConvId === convId) return;
      if (unsubWatch) {
        unsubWatch();
        unsubWatch = null;
      }
      watchedConvId = convId;
      try {
        const watch = (convex as any).watchQuery(convexApi.messages.listMessages, {
          conversationId: convId,
          currentUserId: uid,
        });
        unsubWatch = watch.onUpdate(() => {
          if (cancelled) return;
          const currentMsgs = watch.localQueryResult();
          if (Array.isArray(currentMsgs)) {
            const formatted = currentMsgs.map(formatConvexMessage);
            setMessages((prev) => {
              const pendingOptimistic = prev.filter(
                (m) =>
                  m.clientMessageId &&
                  !formatted.some(
                    (f) =>
                      (f.clientMessageId && f.clientMessageId === m.clientMessageId) ||
                      f.id === m.id
                  )
              );
              const next = [...formatted, ...pendingOptimistic];
              if (cacheKey) {
                messageMemoryCache.setDmMessages(cacheKey, next);
              }
              return next;
            });

            void offlineStore.saveMessages(`conv:${convId}`, formatted);
            void offlineStore.saveMessages(`peer:${uid}:${peerId}`, formatted);

            // Acknowledge delivery if peer sent any messages currently marked as SENT
            if (isNetworkOnline()) {
              const hasIncomingSent = currentMsgs.some(
                (m: any) => m.senderId !== uid && m.status === 'SENT'
              );
              if (hasIncomingSent) {
                api.markMessagesDelivered(uid, convId);
              }

              // Turn to READ ONLY if the user is actively viewing and focused on the chat window!
              const isActivelyViewing =
                typeof document !== 'undefined' &&
                !document.hidden &&
                (typeof document.hasFocus === 'function' ? document.hasFocus() : true);
              if (isActivelyViewing && sendReadReceiptsRef.current) {
                (convex as any).mutation(convexApi.messages.markAsRead, {
                  conversationId: convId,
                  currentUserId: uid,
                }).catch(() => {});
              }
            }
          }
        });
      } catch (err) {
        console.warn('[App] Failed to attach message watch:', err);
      }
    };

    const loadHistory = async () => {
      // 1. Hydrate cached conversation info and messages immediately when switching chats
      const memMsgs = cacheKey ? messageMemoryCache.getDmMessages(cacheKey) : undefined;
      const memConv = cacheKey ? messageMemoryCache.getDmConvInfo(cacheKey) : undefined;
      let hasCachedMessages = Boolean(memMsgs && memMsgs.length > 0);

      if (isPeerSwitch) {
        if (memMsgs && memMsgs.length > 0) {
          setMessages(memMsgs);
        } else {
          setMessages([]);
        }
        if (memConv) {
          setActiveConvInfo(memConv);
        } else {
          setActiveConvInfo({});
        }
      }
      if (memConv?.conversationId) {
        attachWatch(memConv.conversationId);
      }

      if (uid) {
        try {
          const cachedConv = await offlineStore.getConversationInfo(uid, peerId);
          if (cancelled) return;

          if (cachedConv) {
            setActiveConvInfo(cachedConv);
            if (cacheKey) {
              messageMemoryCache.setDmConvInfo(cacheKey, cachedConv);
            }
            if (cachedConv.conversationId) {
              attachWatch(cachedConv.conversationId);
            }
          }

          const peerMsgs = await offlineStore.getMessages(`peer:${uid}:${peerId}`);
          const convMsgs = cachedConv?.conversationId
            ? await offlineStore.getMessages(`conv:${cachedConv.conversationId}`)
            : [];
          const cachedMsgs = convMsgs.length >= peerMsgs.length ? convMsgs : peerMsgs;

          if (!cancelled && cachedMsgs.length > 0) {
            hasCachedMessages = true;
            setMessages(cachedMsgs);
            if (cacheKey) {
              messageMemoryCache.setDmMessages(cacheKey, cachedMsgs);
            }
          }
        } catch (cacheErr) {
          console.warn('[App] Failed to hydrate cached messages:', cacheErr);
        }
      }

      if (!isNetworkOnline()) return;

      // 2. Fetch fresh messages when online, keeping cached messages intact on transient errors
      try {
        if (uid) {
          api.markMessagesDelivered(uid);
        }
        const res = await api.getMessages(peerId);
        if (cancelled) return;

        const convInfo = {
          conversationId: res.conversationId,
          status: res.conversationStatus,
          initiatorId: res.initiatorId,
          isSelfVault: res.isSelfVault,
          pinnedMessageId: res.pinnedMessageId,
        };
        setActiveConvInfo(convInfo);
        if (cacheKey) {
          messageMemoryCache.setDmConvInfo(cacheKey, convInfo);
        }
        if (res.messages.length > 0 || !hasCachedMessages) {
          setMessages(res.messages);
          if (cacheKey) {
            messageMemoryCache.setDmMessages(cacheKey, res.messages);
          }
        }

        if (uid) {
          void offlineStore.saveConversationInfo(uid, peerId, convInfo);
          if (res.conversationId) {
            void offlineStore.saveMessages(`conv:${res.conversationId}`, res.messages);
          }
          void offlineStore.saveMessages(`peer:${uid}:${peerId}`, res.messages);
        }

        if (res.conversationId) {
          attachWatch(res.conversationId);
        }

        const isUserFocused =
          typeof document !== 'undefined' &&
          !document.hidden &&
          (typeof document.hasFocus === 'function' ? document.hasFocus() : true);
        if (isUserFocused && res.conversationId && uid && sendReadReceiptsRef.current) {
          (convex as any).mutation(convexApi.messages.markAsRead, {
            conversationId: res.conversationId,
            currentUserId: uid,
          }).catch(() => {});
        }
      } catch (err) {
        console.error('[App] Failed to load messages (keeping cached view):', err);
      }
    };

    void loadHistory();

    return () => {
      cancelled = true;
      if (unsubWatch) unsubWatch();
    };
  }, [selectedUser?.id, currentUser?.id]);

  // Socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handlePresence = (payload: { userId: string; status: any; lastSeenAt: any }) => {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === payload.userId
            ? { ...u, status: payload.status, lastSeenAt: payload.lastSeenAt }
            : u
        )
      );
      if (selectedUserRef.current?.id === payload.userId) {
        setSelectedUser((prev) => (prev ? { ...prev, status: payload.status } : null));
      }
    };

    const handleChatReceive = (msg: MessageDto) => {
      const sender = usersRef.current.find((u) => u.id === msg.senderId);
      const senderName = sender?.displayName || 'Chat.SO Message';
      const myStatus = currentUserStatusRef.current;

      // Quiet social check: suppress chime if msg isSilent or if current user is in LOW_BATTERY or DEEP_FOCUS
      const isSilent = msg.isSilent || myStatus === 'LOW_BATTERY' || myStatus === 'DEEP_FOCUS';

      // Only suppress desktop pop-up if user is currently looking at this exact chat window
      const isActivelyChatting =
        typeof document !== 'undefined' &&
        !document.hidden &&
        selectedUserRef.current?.id === msg.senderId;

      if (!isActivelyChatting) {
        NotificationService.notify(senderName, {
          body: msg.content || (msg.attachmentName ? `Attachment: ${msg.attachmentName}` : 'Sent an attachment'),
          tag: `chat-${msg.senderId}`,
          senderId: msg.senderId,
          conversationId: msg.conversationId,
          targetUserId: currentUserIdRef.current,
          messageId: msg.id,
          silent: isSilent,
          onClick: () => {
            if (sender) {
              handleSelectUser(sender);
            } else {
              api.getContactedUsers().then((res) => {
                const found = res.users.find((u) => u.id === msg.senderId);
                if (found) handleSelectUser(found);
              });
            }
          },
        });
      } else if (!isSilent) {
        sound.playMessageChime();
      }

      if (selectedUserRef.current?.id === msg.senderId) {
        const peerId = msg.senderId;
        const uid = currentUserIdRef.current;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id || (m.clientMessageId && m.clientMessageId === msg.clientMessageId))) {
            return prev;
          }
          const next = [...prev, msg];
          if (uid) {
            messageMemoryCache.setDmMessages(`peer:${uid}:${peerId}`, next);
          }
          return next;
        });

        if (sendReadReceiptsRef.current) {
          socket.emit(SOCKET_EVENTS.CHAT_READ, {
            peerId: msg.senderId,
            lastReadMessageId: msg.id,
          });
        }
      }
    };

    const handleChatDelivered = (payload: { clientMessageId: string; messageId: string }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.clientMessageId === payload.clientMessageId ? { ...m, status: 'DELIVERED' } : m
        )
      );
    };

    const handleChatRead = (payload: { readerId: string; lastReadMessageId?: string }) => {
      if (selectedUserRef.current?.id === payload.readerId) {
        const myUid = currentUserIdRef.current;
        setMessages((prev) =>
          prev.map((m) =>
            m.senderId === myUid ? { ...m, status: 'READ' } : m
          )
        );
      }
    };

    const handleChatTyping = (payload: { senderId: string; isTyping: boolean }) => {
      setPeerTypingMap((prev) => ({ ...prev, [payload.senderId]: payload.isTyping }));
    };

    socket.on(SOCKET_EVENTS.PRESENCE_CHANGED, handlePresence);
    socket.on(SOCKET_EVENTS.CHAT_RECEIVE, handleChatReceive);
    socket.on(SOCKET_EVENTS.CHAT_DELIVERED, handleChatDelivered);
    socket.on(SOCKET_EVENTS.CHAT_READ, handleChatRead);
    socket.on(SOCKET_EVENTS.CHAT_TYPING, handleChatTyping);

    return () => {
      socket.off(SOCKET_EVENTS.PRESENCE_CHANGED, handlePresence);
      socket.off(SOCKET_EVENTS.CHAT_RECEIVE, handleChatReceive);
      socket.off(SOCKET_EVENTS.CHAT_DELIVERED, handleChatDelivered);
      socket.off(SOCKET_EVENTS.CHAT_READ, handleChatRead);
      socket.off(SOCKET_EVENTS.CHAT_TYPING, handleChatTyping);
    };
  }, [socket, handleSelectUser]);

  // Handle incoming call ringtone and OS notification
  useEffect(() => {
    if (webrtc.incomingCall) {
      if (currentUser?.status !== 'LOW_BATTERY' && currentUser?.status !== 'DEEP_FOCUS' && currentUser?.allowCalls !== false) {
        sound.startRingtone();
      }
      NotificationService.notifyCall({
        callId: webrtc.incomingCall.callerId,
        callerName: webrtc.incomingCall.callerName || 'Someone',
        callerId: webrtc.incomingCall.callerId,
        isVideo: webrtc.incomingCall.isVideo,
        onAnswer: () => webrtc.acceptCall(),
        onDecline: () => webrtc.rejectCall(),
      });
    } else {
      sound.stopRingtone();
      NotificationService.closeCallNotification();
    }
    return () => {
      sound.stopRingtone();
      NotificationService.closeCallNotification();
    };
  }, [webrtc.incomingCall, currentUser?.status, currentUser?.allowCalls, webrtc]);

  // Send message
  const handleSendMessage = async (params: {
    content: string;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentSize?: number;
    attachmentMime?: string;
    replyToId?: string;
    isSilent?: boolean;
    voiceDuration?: number;
    pollId?: string;
  }) => {
    if (!selectedUser || !currentUser || !isNetworkOnline()) return;

    const clientMessageId = crypto.randomUUID();
    const optimisticMessage: MessageDto = {
      id: clientMessageId,
      conversationId: activeConvInfo.conversationId || '',
      senderId: currentUser.id,
      clientMessageId,
      content: params.content,
      attachmentUrl: params.attachmentUrl || null,
      attachmentName: params.attachmentName || null,
      attachmentSize: params.attachmentSize || null,
      attachmentMime: params.attachmentMime || null,
      replyToId: params.replyToId,
      isSilent: params.isSilent,
      voiceDuration: params.voiceDuration,
      pollId: params.pollId,
      status: 'SENT',
      createdAt: new Date().toISOString(),
    };

    const dmCacheKey = `peer:${currentUser.id}:${selectedUser.id}`;

    setMessages((prev) => {
      if (prev.some((m) => m.clientMessageId === clientMessageId || m.id === clientMessageId)) {
        return prev;
      }
      const next = [...prev, optimisticMessage];
      messageMemoryCache.setDmMessages(dmCacheKey, next);
      return next;
    });

    // Send via Convex backend directly for instant multi-device sync
    let targetConvId = activeConvInfo.conversationId;
    if (!targetConvId && selectedUser && currentUser) {
      try {
        const conv = await api.getOrCreateConversation(currentUser.id, selectedUser.id);
        if (conv?._id) {
          targetConvId = conv._id;
          const nextConvInfo = {
            conversationId: conv._id,
            status: conv.status || 'PENDING',
            initiatorId: conv.initiatorId,
            isSelfVault: !!conv.isSelfVault,
            pinnedMessageId: conv.pinnedMessageId,
          };
          setActiveConvInfo(nextConvInfo);
          messageMemoryCache.setDmConvInfo(dmCacheKey, nextConvInfo);
        }
      } catch (err) {
        console.error('Failed to get or create conversation on send:', err);
      }
    }

    if (targetConvId) {
      try {
        const sent: any = await api.sendMessage({
          conversationId: targetConvId,
          senderId: currentUser.id,
          clientMessageId,
          content: params.content,
          attachmentUrl: params.attachmentUrl,
          attachmentName: params.attachmentName,
          attachmentSize: params.attachmentSize,
          attachmentMime: params.attachmentMime,
          replyToId: params.replyToId,
          isSilent: params.isSilent,
          voiceDuration: params.voiceDuration,
          pollId: params.pollId,
        });
        if (sent) {
          setMessages((prev) => {
            const next = prev.map((m) =>
              m.clientMessageId === clientMessageId || m.id === clientMessageId
                ? { ...m, id: sent._id || m.id, status: sent.status || m.status }
                : m
            );
            messageMemoryCache.setDmMessages(dmCacheKey, next);
            return next;
          });

          // Mark incoming messages as read when the user replies
          if (currentUser?.sendReadReceipts !== false) {
            (convex as any).mutation(convexApi.messages.markAsRead, {
              conversationId: targetConvId,
              currentUserId: currentUser.id,
            }).catch(() => {});
          }
        }
      } catch (err) {
        console.error('Failed to send via Convex:', err);
      }
    }
  };

  const handleSendTyping = (isTyping: boolean) => {
    if (!selectedUser || !socket || currentUser?.sendTypingIndicators === false) return;
    socket.emit(SOCKET_EVENTS.CHAT_TYPING, {
      recipientId: selectedUser.id,
      isTyping,
    });
  };

  const handleStartCall = (isVideo: boolean) => {
    if (!selectedUser || !isNetworkOnline()) return;
    webrtc.startCall(selectedUser.id, selectedUser.displayName, isVideo);
  };

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center dark:bg-[#09090b] bg-[#fbfbfa] select-none">
        <div className="relative flex flex-col items-center">
          <div className="w-24 h-24 rounded-3xl p-1 bg-gradient-to-tr from-blue-500 via-purple-500 to-pink-500 shadow-2xl shadow-indigo-500/30 ring-1 ring-white/20 animate-pulse">
            <img
              src="/icons/launch-icon.png"
              alt="Chat.SO"
              className="w-full h-full rounded-[20px] object-cover"
            />
          </div>
          <h1 className="mt-5 text-xl font-bold tracking-tight dark:from-white dark:via-slate-200 dark:to-slate-400 from-slate-900 via-slate-800 to-slate-600 bg-gradient-to-r bg-clip-text text-transparent">
            Chat.SO
          </h1>
          <div className="mt-4 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.3s]" />
            <span className="w-2 h-2 rounded-full bg-purple-500 animate-bounce [animation-delay:-0.15s]" />
            <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  return (
    <div className="chatso-app-root h-[100dvh] w-screen flex flex-col dark:bg-[#09090b] bg-[#fbfbfa] dark:text-slate-100 text-slate-900 overflow-hidden font-sans transition-colors duration-200">
      {!isOnline && (
        <div className="px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-2 shrink-0 border-b dark:bg-amber-950/70 bg-amber-50 dark:border-amber-500/25 border-amber-200 dark:text-amber-200 text-amber-900">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline</span>
        </div>
      )}

      <div className="flex-1 min-h-0 flex overflow-hidden">
      {/* Desktop Navigation Rail (Stitch 64px Slim Bar) */}
      <NavigationRail
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'settings' || tab === 'calls' || tab === 'requests') {
            setSelectedUser(null);
            setSelectedCircleId(null);
          }
        }}
        unreadChatsCount={totalUnreadChats}
        unreadCirclesCount={unreadCirclesCount}
        pendingRequestsCount={pendingRequestsCount}
        onOpenArcade={() => {
          setActiveTab('chats');
          if (!selectedUser && !selectedCircleId && currentUser) {
            handleSelectUser({
              id: currentUser.id,
              username: currentUser.username,
              email: currentUser.email,
              displayName: 'My Space (Personal Vault)',
              avatarUrl: currentUser.avatarUrl,
              status: 'ONLINE',
              lastSeenAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            });
          }
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('chatso:open-game-tray'));
          }, 150);
        }}
      />

      {/* Left Sidebar (Contacts, Circles, Vault, Calls, Settings) */}
      <div className={`h-full ${selectedUser || selectedCircleId ? 'hidden md:flex' : 'flex w-full'} md:w-80 shrink-0`}>
        <Sidebar
          users={users}
          selectedUser={selectedUser}
          onSelectUser={handleSelectUser}
          selectedCircleId={selectedCircleId}
          onSelectCircle={handleSelectCircle}
          unreadMap={unreadMap}
          lastMessageMap={lastMessageMap}
          onOpenNotificationsPanel={handleOpenNotificationsPanel}
          unreadNotificationsCount={unreadNotificationsCount}
          onStartCall={(user, isVideo) => {
            if (!isNetworkOnline()) return;
            webrtc.startCall(user.id, user.displayName, isVideo);
          }}
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'settings' || tab === 'calls' || tab === 'requests') {
              setSelectedUser(null);
              setSelectedCircleId(null);
            }
          }}
        />
      </div>

      {/* Main Content Area */}
      {selectedCircleId ? (
        <div className="h-full flex-1 flex flex-col flex w-full">
          <CircleChat
            circleId={selectedCircleId}
            onBack={() => setSelectedCircleId(null)}
          />
        </div>
      ) : selectedUser ? (
        <div className={`h-full flex-1 flex flex-col ${selectedUser ? 'flex w-full' : 'hidden md:flex'}`}>
          <MainChat
            peer={selectedUser}
            conversationId={activeConvInfo.conversationId}
            conversationStatus={activeConvInfo.status}
            initiatorId={activeConvInfo.initiatorId}
            isSelfVault={activeConvInfo.isSelfVault || selectedUser.id === currentUser?.id}
            pinnedMessageId={activeConvInfo.pinnedMessageId}
            messages={messages}
            isPeerTyping={!!peerTypingMap[selectedUser.id]}
            onSendMessage={handleSendMessage}
            onSendTyping={handleSendTyping}
            onStartCall={handleStartCall}
            onBack={handleBackFromChat}
          />
        </div>
      ) : (
        <div className="hidden md:flex flex-1 flex-col items-center justify-center dark:text-slate-500 text-slate-400 dark:bg-[#09090b] bg-[#fbfbfa] p-6 text-center select-none transition-colors duration-200">
          <div className="w-16 h-16 rounded-2xl dark:bg-blue-600/10 bg-blue-50 border dark:border-blue-500/20 border-blue-200/60 flex items-center justify-center mb-4 text-blue-500 shadow-sm">
            <MessageSquare className="w-8 h-8 opacity-75" />
          </div>
          <p className="text-base font-bold dark:text-slate-200 text-slate-800">Chat.SO Quiet Social</p>
          <p className="text-xs dark:text-slate-400 text-slate-500 mt-1 max-w-sm">
            Select a quiet conversation, visit your Personal Vault, or join an Intimate Circle.
          </p>
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                handleSelectUser({
                  id: currentUser.id,
                  username: currentUser.username,
                  email: currentUser.email,
                  displayName: 'My Space (Personal Vault)',
                  avatarUrl: currentUser.avatarUrl,
                  status: 'ONLINE',
                  lastSeenAt: new Date().toISOString(),
                  createdAt: new Date().toISOString(),
                });
                setTimeout(() => {
                  window.dispatchEvent(new CustomEvent('chatso:open-game-tray'));
                }, 150);
              }}
              className="mt-5 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-500 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2 transition-all active:scale-[0.98] shadow-xs cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Launch GamePigeon Arcade</span>
            </button>
          )}
        </div>
      )}

      {/* In-App Notifications Panel */}
      <NotificationsPanel
        isOpen={isNotificationsPanelOpen}
        onClose={handleCloseNotificationsPanel}
        onSelectUser={(userId) => {
          const target = users.find((u) => u.id === userId);
          if (target) handleSelectUser(target);
        }}
        permission={NotificationService.getPermission()}
        onRequestPermission={async () => {
          await NotificationService.requestPermission(currentUser?.id);
        }}
      />

      {/* WebRTC Video Call Overlay */}
      <VideoCallOverlay
        callState={webrtc.callState}
        activePeer={webrtc.activePeer}
        localStream={webrtc.localStream}
        remoteStream={webrtc.remoteStream}
        isAudioMuted={webrtc.isAudioMuted}
        isVideoOff={webrtc.isVideoOff}
        onToggleAudio={webrtc.toggleAudio}
        onToggleVideo={webrtc.toggleVideo}
        onEndCall={webrtc.endCall}
      />

      {/* Incoming Call Dialog */}
      <IncomingCallDialog
        incomingCall={webrtc.incomingCall}
        onAccept={webrtc.acceptCall}
        onReject={webrtc.rejectCall}
      />
      </div>
    </div>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
