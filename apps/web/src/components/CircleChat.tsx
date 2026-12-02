import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { convex, api as convexApi } from '../convex.js';
import { useAuth } from '../hooks/useAuth.js';
import { uploadFileDirectly, DirectUploadResult } from '../services/uploader.js';
import { MAX_FILE_SIZE_BYTES } from '@chatso/shared';
import {
  Users,
  Send,
  Paperclip,
  Mic,
  Square,
  BellOff,
  Bell,
  BarChart3,
  Pin,
  ArrowLeft,
  X,
  FileText,
  Download,
  Trash2,
  Reply,
  Search,
  Smile,
  Plus,
  Gamepad2,
  Image as ImageIcon,
  MoreVertical,
  ChevronDown,
  Phone,
  Video,
  Lock,
} from 'lucide-react';
import { MarkdownText, isEmojiOnlyMessage } from './MarkdownText.js';
import { VoiceNotePlayer } from './VoiceNotePlayer.js';
import { PollCard } from './PollCard.js';
import { CreatePollModal } from './CreatePollModal.js';
import { CircleMembersModal } from './CircleMembersModal.js';
import { GroupCallOverlay } from './GroupCallOverlay.js';
import { useCircleCall } from '../hooks/useCircleCall.js';
import { Emoji } from './Emoji.js';
import { EmojiPickerDrawer } from './EmojiPickerDrawer.js';
import { TelegramStickerMessage } from './TelegramStickerMessage.js';
import { isStickerMessage, STICKER_MIME, StickerItem } from '../constants/stickerPacks.js';
import { useEmojiSet } from '../hooks/useEmojiSet.js';
import { useWallpaper } from '../hooks/useWallpaper.js';
import { ChatWallpaperLayer } from './ChatWallpaperLayer.js';
import { WallpaperModal } from './WallpaperModal.js';
import { GameLauncherTray } from './GameLauncherTray.js';
import { GameMessageCard } from './GameMessageCard.js';
import { GameModal } from './GameModal.js';
import { GameType } from '@chatso/shared';
import { api } from '../services/api.js';
import { offlineStore } from '../services/offlineStore.js';
import { isNetworkOnline } from '../services/offlineSync.js';
import { messageMemoryCache } from '../services/messageMemoryCache.js';
import { markCircleRead, getCircleEntryReadAt } from '../services/circleReadState.js';
import { SwipeableMessage } from './SwipeableMessage.js';
import { MessageActionSheet } from './MessageActionSheet.js';

interface CircleChatProps {
  circleId: string;
  onBack: () => void;
}

export const CircleChat: React.FC<CircleChatProps> = ({ circleId, onBack }) => {
  const { user: currentUser } = useAuth();
  const [circle, setCircle] = useState<any | null>(() => messageMemoryCache.getCircleDetails(circleId) || null);
  const [messages, setMessages] = useState<any[]>(() => messageMemoryCache.getCircleMessages(circleId) || []);
  const [inputText, setInputText] = useState('');
  const [isSilent, setIsSilent] = useState(false);
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [actionSheetMsg, setActionSheetMsg] = useState<any | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);
  const [isPollModalOpen, setIsPollModalOpen] = useState(false);
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [isOptionsMenuOpen, setIsOptionsMenuOpen] = useState(false);
  const optionsMenuRef = useRef<HTMLDivElement>(null);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [reactingMessageId, setReactingMessageId] = useState<string | null>(null);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const attachMenuRef = useRef<HTMLDivElement>(null);

  // Chat wallpaper
  const [isWallpaperModalOpen, setIsWallpaperModalOpen] = useState(false);
  const { getChatWallpaper, hasChatOverride } = useWallpaper();
  const chatKey = 'circle:' + circleId;
  const activeWallpaper = getChatWallpaper(chatKey);

  // iMessage GamePigeon Mini-Games
  const [isGameTrayOpen, setIsGameTrayOpen] = useState(false);
  const [activeGameMatchId, setActiveGameMatchId] = useState<string | null>(null);
  const [isCreatingGame, setIsCreatingGame] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() => isNetworkOnline());

  // Multi-peer Group Voice & Video Call
  const circleCall = useCircleCall(circleId, currentUser?.id);
  const canSendMessages = !circle?.onlyAdminsCanMessage || Boolean(circle?.isAdmin);
  const canEditTopic = !circle?.onlyAdminsCanEditInfo || Boolean(circle?.isAdmin);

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

  useEffect(() => {
    const handleOpenTray = () => setIsGameTrayOpen(true);
    window.addEventListener('chatso:open-game-tray', handleOpenTray);
    return () => window.removeEventListener('chatso:open-game-tray', handleOpenTray);
  }, []);

  const handleSelectGame = async (gameType: GameType) => {
    if (!currentUser?.id || !circleId || isCreatingGame || !isNetworkOnline()) return;
    try {
      setIsCreatingGame(true);
      const match = await api.createGameMatch({
        chatId: circleId,
        circleId: circleId,
        gameType,
        creatorId: currentUser.id,
        isSilent,
      });

      setIsGameTrayOpen(false);
      if (match && match._id) {
        setActiveGameMatchId(match._id);
      }
    } catch (err) {
      console.error('[CircleChat] Failed to start game:', err);
    } finally {
      setIsCreatingGame(false);
    }
  };

  // Close options menu on outside click or Escape
  useEffect(() => {
    if (!isOptionsMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target as Node)) {
        setIsOptionsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOptionsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOptionsMenuOpen]);

  // Close attach menu on outside click
  useEffect(() => {
    if (!isAttachMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setIsAttachMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isAttachMenuOpen]);

  // In-chat search state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Topic edit
  const [isEditingTopic, setIsEditingTopic] = useState(false);
  const [topicInput, setTopicInput] = useState('');

  // Voice recording state
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  // File upload state
  const [activeUpload, setActiveUpload] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const unreadBannerRef = useRef<HTMLDivElement>(null);
  const contentWrapperRef = useRef<HTMLDivElement>(null);
  const hasInitialPositionedRef = useRef(false);
  const hasCapturedUnreadRef = useRef(false);
  const userInteractedScrollRef = useRef(false);
  const settleUntilRef = useRef(0);
  const prevLastMsgIdRef = useRef<string | null>(null);
  const prevChatKeyRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const copiedToastTimerRef = useRef<number | null>(null);
  const [unreadDivider, setUnreadDivider] = useState<{ firstUnreadId: string; count: number } | null>(null);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const [newMessagesBelowCount, setNewMessagesBelowCount] = useState(0);

  useEffect(() => {
    return () => {
      if (copiedToastTimerRef.current !== null) {
        window.clearTimeout(copiedToastTimerRef.current);
      }
    };
  }, []);

  const startReply = (msg: any) => {
    setReplyingTo(msg);
    window.setTimeout(() => inputRef.current?.focus(), 30);
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedToast(true);
      if (copiedToastTimerRef.current !== null) {
        window.clearTimeout(copiedToastTimerRef.current);
      }
      copiedToastTimerRef.current = window.setTimeout(() => {
        setCopiedToast(false);
        copiedToastTimerRef.current = null;
      }, 1800);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  const getReplyPreviewText = (msg: any): string => {
    if (msg.isDeleted) return 'This message was deleted';
    if (msg.voiceDuration !== undefined) return `🎤 Voice note (${msg.voiceDuration}s)`;
    if (isStickerMessage(msg)) return `${msg.content || '🎭'} ${msg.attachmentName || 'Sticker'}`;
    if (msg.pollId) return `📊 ${msg.content || 'Poll'}`;
    if (msg.attachmentUrl) {
      if (msg.attachmentMime?.startsWith('image/')) {
        return msg.content && msg.content !== '📷 Photo' ? `📷 ${msg.content}` : `📷 ${msg.attachmentName || 'Photo'}`;
      }
      return msg.content && !msg.content.startsWith('Shared file: ') ? msg.content : `📎 ${msg.attachmentName || 'Attachment'}`;
    }
    return msg.content || 'Message';
  };

  // Hydrate cached circle details & messages immediately when circleId changes
  useEffect(() => {
    if (!circleId) {
      setCircle(null);
      setMessages([]);
      return;
    }

    let cancelled = false;
    const memCircle = messageMemoryCache.getCircleDetails(circleId);
    const memMessages = messageMemoryCache.getCircleMessages(circleId);

    if (memCircle) {
      setCircle(memCircle);
      setTopicInput(memCircle.pinnedTopic || '');
    } else {
      setCircle(null);
    }

    if (memMessages !== undefined) {
      setMessages(memMessages);
    } else {
      setMessages([]);
    }

    markCircleRead(circleId, Date.now());

    void offlineStore.getCircleDetails(circleId).then((cachedCircle) => {
      if (!cancelled && cachedCircle) {
        setCircle((prev: any) => {
          if (prev) return prev;
          messageMemoryCache.setCircleDetails(circleId, cachedCircle);
          return cachedCircle;
        });
        setTopicInput((prev) => prev || cachedCircle.pinnedTopic || '');
      }
    });

    void offlineStore.getMessages(`circle:${circleId}`).then((cachedMsgs) => {
      if (!cancelled && cachedMsgs.length > 0) {
        setMessages((prev) => {
          if (prev.length > 0) return prev;
          messageMemoryCache.setCircleMessages(circleId, cachedMsgs);
          return cachedMsgs;
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [circleId]);

  // Mark circle as read when new messages arrive while tab is visible
  useEffect(() => {
    if (!circleId || messages.length === 0 || document.hidden) return;
    markCircleRead(circleId, Date.now());
  }, [circleId, messages]);

  // Reactive subscription for circle details
  useEffect(() => {
    if (!circleId || !currentUser?.id) return;

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.circles.getCircleDetails, {
        circleId: circleId as any,
        currentUserId: currentUser.id as any,
      });

      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (res) {
          setCircle(res);
          setTopicInput(res.pinnedTopic || '');
          messageMemoryCache.setCircleDetails(circleId, res);
          void offlineStore.saveCircleDetails(circleId, res);
        }
      });
    } catch (err) {
      console.warn('Circle details watch error:', err);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [circleId, currentUser?.id]);

  // Reactive subscription for circle messages
  useEffect(() => {
    if (!circleId || !currentUser?.id) return;

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(convexApi.circles.listCircleMessages, {
        circleId: circleId as any,
        currentUserId: currentUser.id as any,
      });

      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        if (Array.isArray(res)) {
          setMessages(res);
          messageMemoryCache.setCircleMessages(circleId, res);
          void offlineStore.saveMessages(`circle:${circleId}`, res);
        }
      });
    } catch (err) {
      console.warn('Circle messages watch error:', err);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [circleId, currentUser?.id]);

  // Filter out older trailing game turns so circle chat stays clean
  const visibleMessages = useMemo(() => {
    const latestMessageIdByMatchId = new Map<string, string>();
    for (const m of messages) {
      const mMatchId = m.match_id || m.matchId;
      const mId = m._id || m.id;
      if (mMatchId && mId) {
        latestMessageIdByMatchId.set(mMatchId, mId);
      }
    }

    return messages.filter((m) => {
      const mMatchId = m.match_id || m.matchId;
      const isGame =
        m.message_type === 'game_turn' ||
        m.messageType === 'game_turn' ||
        !!mMatchId;
      if (isGame && mMatchId) {
        const mId = m._id || m.id;
        return latestMessageIdByMatchId.get(mMatchId) === mId;
      }
      return true;
    });
  }, [messages]);

  const snapToTarget = (container: HTMLDivElement) => {
    if (unreadBannerRef.current) {
      container.scrollTop = Math.max(0, unreadBannerRef.current.offsetTop - 20);
    } else {
      container.scrollTop = container.scrollHeight;
    }
    const dist = container.scrollHeight - container.scrollTop - container.clientHeight;
    setShowScrollBottomBtn(dist > 220);
  };

  const handleFeedScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottomBtn(dist > 220);
    if (dist <= 80) {
      setNewMessagesBelowCount(0);
    }
  };

  const handleJumpToBottom = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    userInteractedScrollRef.current = true;
    setNewMessagesBelowCount(0);
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  };

  // Instant first-unread OR very-bottom chat opening & smart auto-scroll on new messages
  useLayoutEffect(() => {
    const isNewChat = prevChatKeyRef.current !== circleId;
    if (isNewChat) {
      prevChatKeyRef.current = circleId;
      hasInitialPositionedRef.current = false;
      hasCapturedUnreadRef.current = false;
      userInteractedScrollRef.current = false;
      settleUntilRef.current = 0;
      prevLastMsgIdRef.current = null;
      setShowScrollBottomBtn(false);
      setNewMessagesBelowCount(0);
      setIsOptionsMenuOpen(false);
      if (visibleMessages.length === 0) {
        setUnreadDivider(null);
        return;
      }
    }

    const container = scrollContainerRef.current;
    if (!container) return;

    // Snapshot unread divider once per circle visit as soon as messages arrive
    if (visibleMessages.length > 0 && !hasCapturedUnreadRef.current) {
      hasCapturedUnreadRef.current = true;
      const entryReadAt = getCircleEntryReadAt(circleId);
      const unreadIncoming = visibleMessages.filter(
        (m) => m.senderId !== currentUser?.id && (m.createdAt ?? 0) > entryReadAt
      );
      let nextDivider: { firstUnreadId: string; count: number } | null = null;
      if (unreadIncoming.length > 0) {
        const firstId = unreadIncoming[0]._id || unreadIncoming[0].id || unreadIncoming[0].clientMessageId || '';
        if (firstId) {
          nextDivider = { firstUnreadId: firstId, count: unreadIncoming.length };
        }
      }

      if (nextDivider) {
        setUnreadDivider(nextDivider);
        if (unreadDivider?.firstUnreadId !== nextDivider.firstUnreadId) {
          return;
        }
      } else if (unreadDivider !== null) {
        setUnreadDivider(null);
        return;
      }
    }

    const lastMsg = visibleMessages.length > 0 ? visibleMessages[visibleMessages.length - 1] : null;
    const lastMsgId = lastMsg ? (lastMsg._id || lastMsg.id || lastMsg.clientMessageId || null) : null;

    if (visibleMessages.length > 0 && !hasInitialPositionedRef.current && hasCapturedUnreadRef.current) {
      snapToTarget(container);
      hasInitialPositionedRef.current = true;
      prevLastMsgIdRef.current = lastMsgId;
      settleUntilRef.current = Date.now() + 650;
      requestAnimationFrame(() => {
        if (!userInteractedScrollRef.current && scrollContainerRef.current) {
          snapToTarget(scrollContainerRef.current);
        }
      });
      return;
    }

    if (hasInitialPositionedRef.current && lastMsg && lastMsgId !== prevLastMsgIdRef.current) {
      prevLastMsgIdRef.current = lastMsgId;
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      if (lastMsg.senderId === currentUser?.id || distanceFromBottom < 220) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      } else {
        setNewMessagesBelowCount((c) => c + 1);
      }
    }
  }, [circleId, visibleMessages, unreadDivider, currentUser?.id]);

  // ResizeObserver settle guard: keeps chat pinned to target while images/emojis finish loading
  useEffect(() => {
    const wrapper = contentWrapperRef.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      const container = scrollContainerRef.current;
      if (
        container &&
        hasInitialPositionedRef.current &&
        !userInteractedScrollRef.current &&
        Date.now() < settleUntilRef.current
      ) {
        snapToTarget(container);
      }
    });

    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  // Auto-scroll on active upload only if already near bottom
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !hasInitialPositionedRef.current || !activeUpload) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 220) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [activeUpload]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !currentUser?.id || !isNetworkOnline()) return;

    const content = inputText.trim();
    const replyId = replyingTo?._id;
    const silent = isSilent;

    setInputText('');
    setReplyingTo(null);
    setIsEmojiPickerOpen(false);
    setUnreadDivider(null);
    setNewMessagesBelowCount(0);

    try {
      await (convex as any).mutation(convexApi.circles.sendCircleMessage, {
        circleId: circleId as any,
        senderId: currentUser.id as any,
        clientMessageId: crypto.randomUUID(),
        content,
        replyToId: replyId,
        isSilent: silent,
      });
    } catch (err: any) {
      console.error('Failed to send circle message:', err);
      setErrorMessage(err.message || 'Failed to send message');
    }
  };

  const handleSendSticker = async (sticker: StickerItem) => {
    if (!currentUser?.id || !isOnline || !isNetworkOnline()) return;

    const replyId = replyingTo?._id;
    const silent = isSilent;

    setReplyingTo(null);
    setIsEmojiPickerOpen(false);
    setUnreadDivider(null);
    setNewMessagesBelowCount(0);

    try {
      await (convex as any).mutation(convexApi.circles.sendCircleMessage, {
        circleId: circleId as any,
        senderId: currentUser.id as any,
        clientMessageId: crypto.randomUUID(),
        content: sticker.emoji,
        attachmentUrl: sticker.url,
        attachmentName: sticker.label,
        attachmentMime: STICKER_MIME,
        replyToId: replyId,
        isSilent: silent,
      });
    } catch (err: any) {
      console.error('Failed to send circle sticker:', err);
      setErrorMessage(err.message || 'Failed to send sticker');
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!currentUser?.id) return;
    try {
      await (convex as any).mutation(convexApi.circles.deleteCircleMessage, {
        messageId: messageId as any,
        userId: currentUser.id as any,
      });
    } catch (err) {
      console.error('Failed to delete circle message:', err);
    }
  };

  const handleReaction = async (messageId: string, emoji: string) => {
    if (!currentUser?.id) return;
    try {
      await (convex as any).mutation(convexApi.circles.toggleCircleReaction, {
        messageId: messageId as any,
        circleId: circleId as any,
        userId: currentUser.id as any,
        emoji,
      });
    } catch (err) {
      console.error('Failed to toggle reaction:', err);
    }
  };

  const handleSaveTopic = async () => {
    if (!currentUser?.id) return;
    try {
      await (convex as any).mutation(convexApi.circles.updateCircleTopic, {
        circleId: circleId as any,
        userId: currentUser.id as any,
        pinnedTopic: topicInput.trim(),
      });
      setIsEditingTopic(false);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update circle topic');
    }
  };

  // Jump to specific message
  const jumpToMessage = (messageId: string) => {
    const el = messageRefs.current[messageId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-purple-400', 'bg-purple-500/10');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-purple-400', 'bg-purple-500/10');
      }, 2000);
    }
  };

  // Search match computation
  const matchingMessageIds = searchKeyword.trim()
    ? messages
        .filter(
          (m) =>
            !m.isDeleted &&
            ((m.content && m.content.toLowerCase().includes(searchKeyword.toLowerCase())) ||
              (m.attachmentName && m.attachmentName.toLowerCase().includes(searchKeyword.toLowerCase())))
        )
        .map((m) => m._id)
    : [];

  const handleNextSearchMatch = () => {
    if (matchingMessageIds.length === 0) return;
    const next = (currentMatchIndex + 1) % matchingMessageIds.length;
    setCurrentMatchIndex(next);
    jumpToMessage(matchingMessageIds[next]);
  };

  const handlePrevSearchMatch = () => {
    if (matchingMessageIds.length === 0) return;
    const prev = (currentMatchIndex - 1 + matchingMessageIds.length) % matchingMessageIds.length;
    setCurrentMatchIndex(prev);
    jumpToMessage(matchingMessageIds[prev]);
  };

  // Voice recording
  const startRecording = async () => {
    if (!isNetworkOnline()) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : 'audio/ogg';

      const mediaRecorder = new MediaRecorder(
        stream,
        preferredMime ? { mimeType: preferredMime } : undefined
      );
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const mimeType = preferredMime || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        stream.getTracks().forEach((track) => track.stop());

        if (audioBlob.size > 0 && currentUser?.id) {
          try {
            const uploadUrl = await (convex as any).mutation(convexApi.files.generateUploadUrl, {
              fileSize: audioBlob.size,
            });
            const response = await fetch(uploadUrl, {
              method: 'POST',
              headers: { 'Content-Type': mimeType },
              body: audioBlob,
            });
            const json = await response.json();
            const storageId = json.storageId;
            const publicUrl = `${uploadUrl.split('/api')[0]}/api/storage/${storageId}`;
            const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

            await (convex as any).mutation(convexApi.circles.sendCircleMessage, {
              circleId: circleId as any,
              senderId: currentUser.id as any,
              clientMessageId: crypto.randomUUID(),
              content: '🎤 Voice note',
              attachmentUrl: publicUrl,
              attachmentName: `voice_note.${ext}`,
              attachmentSize: audioBlob.size,
              attachmentMime: mimeType,
              voiceDuration: recordingSeconds,
              replyToId: replyingTo?._id,
              isSilent,
            });
            setReplyingTo(null);
          } catch (err) {
            console.error('Failed to upload voice note:', err);
          }
        }
        setIsRecordingVoice(false);
        setRecordingSeconds(0);
      };

      mediaRecorder.start();
      setIsRecordingVoice(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Audio recording failed:', err);
    }
  };

  const stopRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && isRecordingVoice) {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
      mediaRecorderRef.current = null;
    }
    audioChunksRef.current = [];
    setIsRecordingVoice(false);
    setRecordingSeconds(0);
  };

  // Direct file select
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser?.id || !isNetworkOnline()) {
      e.target.value = '';
      return;
    }
    e.target.value = '';

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMessage(`File exceeds 50MB limit.`);
      return;
    }

    const abortController = new AbortController();
    setActiveUpload({
      fileName: file.name,
      progress: 0,
      controller: abortController,
    });

    try {
      const uploadResult: DirectUploadResult = await uploadFileDirectly(
        file,
        (progress) => {
          setActiveUpload((prev: any) => (prev ? { ...prev, progress } : null));
        },
        abortController.signal
      );

      await (convex as any).mutation(convexApi.circles.sendCircleMessage, {
        circleId: circleId as any,
        senderId: currentUser.id as any,
        clientMessageId: crypto.randomUUID(),
        content: `Shared file: ${uploadResult.fileName}`,
        attachmentUrl: uploadResult.publicUrl,
        attachmentName: uploadResult.fileName,
        attachmentSize: uploadResult.fileSize,
        attachmentMime: uploadResult.mimeType,
        replyToId: replyingTo?._id,
        isSilent,
      });

      setReplyingTo(null);
      setActiveUpload(null);
    } catch (err: any) {
      setErrorMessage(err.message || 'File upload failed');
      setActiveUpload(null);
    }
  };

  // Date divider helper
  const getDateLabel = (ts: number) => {
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Today';
    const y = new Date();
    y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const { currentSet } = useEmojiSet();
  const activeReactions = currentSet.emojis;

  return (
    <div className="chatso-main-chat flex-1 h-full flex flex-col dark:bg-[#09090b] bg-[#fbfbfa] relative overflow-hidden transition-colors duration-200">
      <ChatWallpaperLayer wallpaper={activeWallpaper} />

      {/* Top Bar */}
      <div className="chatso-header relative z-30 h-16 px-4 md:px-6 border-b dark:border-white/[0.08] border-slate-200/80 flex items-center justify-between dark:bg-[#121215]/80 bg-white/90 backdrop-blur-md shrink-0 transition-colors">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="md:hidden p-2 -ml-1.5 rounded-xl dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setIsMembersModalOpen(true)}
            title="View circle details & members"
            className="flex items-center gap-3 min-w-0 text-left rounded-xl py-1 px-1.5 -ml-1.5 hover:bg-slate-100/80 dark:hover:bg-white/5 active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-violet-500 flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-md ring-1 ring-white/10 overflow-hidden">
              {circle?.avatarUrl ? (
                <img src={circle.avatarUrl} alt={circle.name} className="w-full h-full object-cover" />
              ) : (
                <Users className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-sm font-semibold dark:text-white text-slate-900 truncate">
                {circle?.name || 'Circle'}
              </h2>
              <p className="text-[11px] dark:text-slate-400 text-slate-500 truncate">
                {circle?.description || circle?.pinnedTopic || 'Intimate quiet circle'}
              </p>
            </div>
          </button>
        </div>

        {/* Actions: Group Call Buttons + Options Menu (⋮) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!isOnline || circleCall.isConnecting || circleCall.isJoined}
            onClick={() => void circleCall.startCall(false)}
            title="Start Group Voice Call"
            aria-label="Start Group Voice Call"
            className="p-2 rounded-xl border dark:border-white/5 border-slate-200 dark:text-slate-400 text-slate-500 dark:hover:text-emerald-400 hover:text-emerald-600 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Phone className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={!isOnline || circleCall.isConnecting || circleCall.isJoined}
            onClick={() => void circleCall.startCall(true)}
            title="Start Group Video Call"
            aria-label="Start Group Video Call"
            className="p-2 rounded-xl border dark:border-white/5 border-slate-200 dark:text-slate-400 text-slate-500 dark:hover:text-purple-400 hover:text-purple-600 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Video className="w-4 h-4" />
          </button>

          <div ref={optionsMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsOptionsMenuOpen((prev) => !prev)}
              aria-label="Circle options"
              aria-expanded={isOptionsMenuOpen}
              title="Circle options"
              className={`p-2 rounded-xl border transition-colors ${
                isOptionsMenuOpen
                  ? 'dark:bg-white/10 dark:border-white/15 dark:text-white bg-slate-100 border-slate-300 text-slate-900'
                  : 'dark:hover:bg-white/5 dark:border-white/5 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-900'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {isOptionsMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-60 rounded-2xl dark:bg-[#121218]/95 bg-white/95 backdrop-blur-2xl border dark:border-white/15 border-slate-200 shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    setIsMembersModalOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  <Users className="w-4 h-4 text-purple-500 shrink-0" />
                  <span className="flex-1 truncate">Circle Info & Members</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  <Search className="w-4 h-4 dark:text-slate-400 text-slate-500 shrink-0" />
                  <span className="flex-1 truncate">Search Messages</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    setIsWallpaperModalOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  <ImageIcon className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span className="flex-1 truncate">Chat Wallpaper</span>
                  {hasChatOverride(chatKey) && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                      Custom
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    setIsPollModalOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  <BarChart3 className="w-4 h-4 text-blue-500 shrink-0" />
                  <span className="flex-1 truncate">Create Decision Poll</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Active Group Call Banner */}
      {circleCall.activeCall && !circleCall.isJoined && (
        <div className="relative z-10 px-4 py-2 dark:bg-emerald-950/35 bg-emerald-50/90 backdrop-blur-md border-b dark:border-emerald-500/25 border-emerald-200 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="font-medium dark:text-emerald-200 text-emerald-900 truncate">
              Group {circleCall.activeCall.isVideo ? 'Video' : 'Voice'} Call in progress ·{' '}
              {circleCall.activeCall.participants.length} joined
            </span>
          </div>
          <button
            type="button"
            disabled={!isOnline || circleCall.isConnecting}
            onClick={() => void circleCall.joinCall(circleCall.activeCall!.isVideo)}
            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shrink-0 shadow-sm transition-colors disabled:opacity-50"
          >
            {circleCall.isConnecting ? 'Joining...' : 'Join'}
          </button>
        </div>
      )}

      {/* In-Chat Search Bar */}
      {isSearchOpen && (
        <div className="relative z-10 px-4 py-2.5 dark:bg-[#121215] bg-slate-50 border-b dark:border-white/10 border-slate-200 flex items-center justify-between gap-3 text-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2 flex-1">
            <Search className="w-4 h-4 dark:text-slate-400 text-slate-500 shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value);
                setCurrentMatchIndex(0);
              }}
              placeholder="Search in circle..."
              className="w-full bg-transparent dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none"
            />
          </div>
          {searchKeyword.trim() && (
            <div className="flex items-center gap-2 dark:text-slate-400 text-slate-600 font-mono text-[11px] shrink-0">
              <span>
                {matchingMessageIds.length > 0 ? currentMatchIndex + 1 : 0} of {matchingMessageIds.length}
              </span>
              <button
                type="button"
                onClick={handlePrevSearchMatch}
                disabled={matchingMessageIds.length === 0}
                className="px-1.5 py-0.5 rounded dark:hover:bg-white/10 hover:bg-slate-200 disabled:opacity-30"
              >
                ▲
              </button>
              <button
                type="button"
                onClick={handleNextSearchMatch}
                disabled={matchingMessageIds.length === 0}
                className="px-1.5 py-0.5 rounded dark:hover:bg-white/10 hover:bg-slate-200 disabled:opacity-30"
              >
                ▼
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setIsSearchOpen(false);
              setSearchKeyword('');
            }}
            className="p-1 dark:hover:text-white hover:text-slate-900 dark:text-slate-400 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Circle Pinned Topic Banner */}
      <div className="relative z-10 px-4 py-2 dark:bg-purple-950/20 bg-purple-50/70 border-b dark:border-purple-500/20 border-purple-200/80 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Pin className="w-3.5 h-3.5 text-purple-500 shrink-0" />
          {isEditingTopic ? (
            <div className="flex items-center gap-2 flex-1">
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="Set current focus topic for this circle..."
                className="flex-1 px-2.5 py-1 rounded-lg dark:bg-slate-900 bg-white border dark:border-purple-500/40 border-purple-300 text-xs dark:text-white text-slate-900"
              />
              <button
                type="button"
                onClick={handleSaveTopic}
                className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-semibold text-[11px]"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setIsEditingTopic(false)}
                className="dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 text-[11px]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <p className="dark:text-slate-300 text-slate-700 truncate">
              <strong className="dark:text-purple-300 text-purple-700 mr-1.5 font-semibold">Circle Focus:</strong>
              {circle?.pinnedTopic || 'No topic pinned. Set one to keep discussion focused.'}
            </p>
          )}
        </div>
        {!isEditingTopic && canEditTopic && (
          <button
            type="button"
            onClick={() => setIsEditingTopic(true)}
            className="text-[11px] text-purple-600 dark:text-purple-400 hover:underline font-semibold shrink-0"
          >
            Edit Topic
          </button>
        )}
      </div>

      {/* Error notification banner */}
      {(errorMessage || circleCall.error) && (
        <div className="relative z-10 mx-4 mt-2 p-2.5 rounded-xl dark:bg-rose-500/10 bg-rose-50 border dark:border-rose-500/30 border-rose-200 text-rose-600 dark:text-rose-300 text-xs flex items-center justify-between">
          <span>{errorMessage || circleCall.error}</span>
          {errorMessage && (
            <button type="button" onClick={() => setErrorMessage(null)} className="dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Messages Feed */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={scrollContainerRef}
          onWheel={() => {
            userInteractedScrollRef.current = true;
          }}
          onTouchStart={() => {
            userInteractedScrollRef.current = true;
          }}
          onScroll={handleFeedScroll}
          className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6"
        >
          <div ref={contentWrapperRef} className={messages.length === 0 ? 'h-full' : 'space-y-3'}>
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500">
            <div className="w-12 h-12 rounded-2xl dark:bg-purple-600/10 bg-purple-50 border dark:border-purple-500/20 border-purple-200 flex items-center justify-center mb-3 text-purple-500">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold dark:text-slate-200 text-slate-800">Welcome to {circle?.name}</p>
            <p className="text-xs dark:text-slate-400 text-slate-500 mt-1 max-w-sm text-center">
              An intimate circle designed for thoughtful, asynchronous exchange without notification clutter.
            </p>
          </div>
        ) : (
          visibleMessages.map((msg, index) => {
            const isMe = msg.senderId === currentUser?.id;
            const isSticker = !msg.isDeleted && isStickerMessage(msg);
            const isImage = !isSticker && msg.attachmentMime?.startsWith('image/');
            const isJumboEmoji =
              !isSticker &&
              !msg.attachmentUrl &&
              !msg.pollId &&
              !msg.isDeleted &&
              Boolean(msg.content) &&
              isEmojiOnlyMessage(msg.content);
            const isBorderlessMedia = isSticker || isJumboEmoji;
            const prevMsg = visibleMessages[index - 1];
            const showDateDivider =
              !prevMsg || getDateLabel(msg.createdAt) !== getDateLabel(prevMsg.createdAt);
            const msgKey = msg._id || msg.id || msg.clientMessageId;

            const unreadBannerNode =
              unreadDivider && unreadDivider.firstUnreadId === msgKey ? (
                <div ref={unreadBannerRef} className="flex items-center gap-3 my-3 px-2 select-none">
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-purple-500/40 to-purple-500/40" />
                  <span className="px-3.5 py-1 rounded-full text-[11px] font-semibold tracking-wide bg-purple-500/15 dark:bg-purple-500/25 text-purple-700 dark:text-purple-200 border border-purple-500/30 shadow-xs backdrop-blur-sm">
                    {unreadDivider.count === 1 ? '1 Unread Message' : `${unreadDivider.count} Unread Messages`}
                  </span>
                  <div className="flex-1 h-px bg-gradient-to-l from-transparent via-purple-500/40 to-purple-500/40" />
                </div>
              ) : null;

            const mMatchId = msg.match_id || msg.matchId;
            const isGame =
              msg.message_type === 'game_turn' ||
              msg.messageType === 'game_turn' ||
              !!mMatchId;

            // iMessage GamePigeon Card (Only the current active turn)
            if (isGame && mMatchId) {
              const mId = msg._id || msg.id;

              return (
                <React.Fragment key={msgKey}>
                  {showDateDivider && (
                    <div className="flex items-center justify-center my-4">
                      <span className="px-3 py-1 rounded-full dark:bg-[#18181b] bg-slate-100 border dark:border-white/10 border-slate-200 text-[10px] font-semibold tracking-wider uppercase dark:text-slate-400 text-slate-500">
                        {getDateLabel(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  {unreadBannerNode}

                  <div className={`flex flex-col my-1.5 ${isMe ? 'items-end' : 'items-start'}`}>
                    {!isMe && msg.senderDisplayName && (
                      <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 ml-1 mb-1">
                        <span>{msg.senderDisplayName}</span>
                        {msg.senderDisplayRole && (
                          <span className="ml-1 font-normal opacity-75">({msg.senderDisplayRole})</span>
                        )}
                      </span>
                    )}
                    {isMe && msg.senderDisplayRole && (
                      <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 mr-1 mb-1">
                        You <span className="font-normal opacity-75">({msg.senderDisplayRole})</span>
                      </span>
                    )}

                    <GameMessageCard
                      matchId={mMatchId}
                      messageId={mId}
                      isLatestForMatch={true}
                      isMe={isMe}
                      currentUserId={currentUser?.id || ''}
                      onOpenModal={(mId) => setActiveGameMatchId(mId)}
                      onRematch={(newMId) => setActiveGameMatchId(newMId)}
                    />

                    <div
                      className={`flex items-center gap-1.5 text-[10px] mt-1 dark:text-slate-500 text-slate-400 select-none ${
                        isMe ? 'mr-1 justify-end' : 'ml-1 justify-start'
                      }`}
                    >
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            return (
              <React.Fragment key={msgKey}>
                {/* Date Divider Pill */}
                {showDateDivider && (
                  <div className="flex items-center justify-center my-4">
                    <span className="px-3 py-1 rounded-full dark:bg-[#18181b] bg-slate-100 border dark:border-white/10 border-slate-200 text-[10px] font-semibold tracking-wider uppercase dark:text-slate-400 text-slate-500">
                      {getDateLabel(msg.createdAt)}
                    </span>
                  </div>
                )}
                {unreadBannerNode}

                <div
                  ref={(el) => {
                    messageRefs.current[msg._id] = el;
                  }}
                  className={`flex flex-col group ${isMe ? 'items-end' : 'items-start'} transition-colors duration-300`}
                >
                  {/* Sender Display Name in Group Chat */}
                  {!isMe && (
                    <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 ml-1 mb-1">
                      <span>{msg.senderDisplayName}</span>
                      {msg.senderDisplayRole && (
                        <span className="ml-1 font-normal opacity-75">({msg.senderDisplayRole})</span>
                      )}
                    </span>
                  )}
                  {isMe && msg.senderDisplayRole && (
                    <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 mr-1 mb-1">
                      You <span className="font-normal opacity-75">({msg.senderDisplayRole})</span>
                    </span>
                  )}

                  <SwipeableMessage
                    onSwipeReply={() => startReply(msg)}
                    onLongPress={() => setActionSheetMsg(msg)}
                    disabled={Boolean(msg.isDeleted)}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                  {/* Message Bubble */}
                  <div
                    className={`chatso-bubble ${
                      isMe ? 'chatso-bubble-sent' : 'chatso-bubble-received'
                    } max-w-[85%] sm:max-w-[75%] rounded-2xl text-sm relative transition-all ${
                      isBorderlessMedia
                        ? 'bg-transparent border-transparent shadow-none px-1 py-0.5'
                        : isMe
                          ? 'p-3.5 bg-gradient-to-br from-purple-600 via-purple-700 to-indigo-700 text-white rounded-br-xs border border-purple-400/20 shadow-md'
                          : 'p-3.5 dark:bg-[#18181b] bg-white border dark:border-white/[0.08] border-slate-200/80 dark:text-slate-100 text-slate-800 rounded-bl-xs shadow-sm'
                    }`}
                  >
                    {/* Reply Quote Banner */}
                    {msg.replySnippet && (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          if (msg.replyToId) jumpToMessage(msg.replyToId);
                        }}
                        className={`mb-2 p-2 rounded-xl text-xs border-l-2 cursor-pointer transition-colors ${
                        isBorderlessMedia
                          ? isMe
                            ? 'bg-purple-700/90 border-purple-200 text-white shadow-sm backdrop-blur-md'
                            : 'dark:bg-[#18181b]/90 bg-white/95 border border-slate-200 dark:border-white/10 border-l-purple-500 dark:text-slate-200 text-slate-800 shadow-sm backdrop-blur-md'
                          : isMe
                            ? 'bg-black/25 border-purple-300 text-white'
                            : 'dark:bg-black/25 bg-purple-50/70 border-purple-500 dark:text-slate-300 text-slate-700'
                      }`}>
                        <span className={`font-semibold block text-[11px] ${isMe ? 'text-purple-200' : 'text-purple-600 dark:text-purple-300'}`}>
                          {msg.replySnippet.senderName}
                        </span>
                        <p className="truncate text-[11px] opacity-90">{msg.replySnippet.content}</p>
                      </div>
                    )}

                    {/* Inline Poll Card */}
                    {msg.pollId && (
                      <div className="my-1">
                        <PollCard pollId={msg.pollId} isMe={isMe} />
                      </div>
                    )}

                    {/* Voice Note Player */}
                    {msg.voiceDuration !== undefined && msg.attachmentUrl && (
                      <div className="my-1">
                        <VoiceNotePlayer
                          audioUrl={msg.attachmentUrl}
                          duration={msg.voiceDuration}
                          isMe={isMe}
                        />
                      </div>
                    )}

                    {/* Telegram Animated Sticker */}
                    {isSticker && msg.attachmentUrl && (
                      <div className="py-0.5">
                        <TelegramStickerMessage
                          src={msg.attachmentUrl}
                          emoji={msg.content || '🎭'}
                          label={msg.attachmentName || undefined}
                        />
                      </div>
                    )}

                    {/* Image Attachment */}
                    {msg.attachmentUrl && isImage && (
                      <div
                        onClick={() => setPreviewImageModal(msg.attachmentUrl)}
                        className="mb-2 rounded-xl overflow-hidden border border-white/10 cursor-pointer max-h-72"
                      >
                        <img src={msg.attachmentUrl} alt="attachment" className="w-full h-auto object-cover" />
                      </div>
                    )}

                    {/* File Attachment */}
                    {msg.attachmentUrl && !isSticker && !isImage && !msg.voiceDuration && (
                      <a
                        href={msg.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`flex items-center gap-3 p-2.5 rounded-xl text-xs mb-2 border transition-colors ${
                          isMe
                            ? 'bg-black/20 border-white/20 text-white hover:bg-black/30'
                            : 'dark:bg-black/20 bg-slate-50 border-slate-200 dark:border-white/10 dark:text-white text-slate-800 hover:bg-slate-100 dark:hover:bg-black/30'
                        }`}
                      >
                        <FileText className="w-5 h-5 text-purple-500 shrink-0" />
                        <span className="truncate flex-1 font-semibold">{msg.attachmentName || 'Download File'}</span>
                        <Download className="w-4 h-4 opacity-60" />
                      </a>
                    )}

                    {/* Message Text with Markdown */}
                    {msg.content && !msg.pollId && !isSticker && (
                      <MarkdownText content={msg.content} />
                    )}

                    {/* WhatsApp + Telegram Floating Glassy Reaction Capsule */}
                    <div
                      className={`absolute -top-9 sm:-top-10 ${
                        isMe ? 'right-0 sm:right-2' : 'left-0 sm:left-2'
                      } hidden md:group-hover:flex items-center gap-1 bg-slate-900/95 dark:bg-[#0f172a]/95 backdrop-blur-2xl border border-white/20 rounded-full px-2.5 py-1.5 shadow-[0_10px_35px_rgba(0,0,0,0.6)] ring-1 ring-white/10 z-30 transition-all animate-in fade-in zoom-in-95 duration-150 whitespace-nowrap`}
                    >
                      {activeReactions.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleReaction(msg._id, emoji)}
                          title={`React with ${emoji}`}
                          className="w-7 h-7 rounded-full hover:bg-white/20 hover:scale-130 active:scale-95 transition-all duration-150 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Emoji emoji={emoji} size={20} animated={true} className="w-5 h-5 drop-shadow-sm pointer-events-none" />
                        </button>
                      ))}

                      {/* Plus Button for full reaction picker */}
                      <button
                        type="button"
                        onClick={() => setReactingMessageId(reactingMessageId === msg._id ? null : msg._id)}
                        title="More emojis & reactions"
                        className="w-6 h-6 rounded-full hover:bg-white/20 text-slate-300 hover:text-white transition-all flex items-center justify-center shrink-0 cursor-pointer text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>

                      {/* Divider */}
                      <div className="h-4 w-px bg-white/20 mx-1 shrink-0" />

                      <button
                        type="button"
                        onClick={() => startReply(msg)}
                        title="Reply"
                        className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-purple-400 transition-colors shrink-0"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      {(isMe || circle?.isAdmin) && !msg.isDeleted && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg._id)}
                          title="Delete message"
                          className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-rose-400 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Anchored Full Reactions Drawer for this circle message */}
                    {reactingMessageId === msg._id && (
                      <EmojiPickerDrawer
                        variant="popover"
                        isOpen={true}
                        onClose={() => setReactingMessageId(null)}
                        onSelectEmoji={(emoji) => {
                          handleReaction(msg._id, emoji);
                          setReactingMessageId(null);
                        }}
                        title="React to message"
                      />
                    )}
                  </div>
                  </SwipeableMessage>

                  {/* Reactions Pill Display underneath Bubble */}
                  {msg.reactions && msg.reactions.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1 px-1">
                      {msg.reactions.map((r: any) => (
                        <button
                          key={r.emoji}
                          type="button"
                          onClick={() => handleReaction(msg._id, r.emoji)}
                          className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] border transition-all duration-150 ${
                            r.hasReacted
                              ? 'dark:bg-purple-600/30 dark:border-purple-500/50 bg-purple-100 border-purple-300 text-purple-700 dark:text-white font-bold shadow-sm shadow-purple-500/20'
                              : 'dark:bg-[#18181b] bg-white dark:border-white/10 border-slate-200 dark:text-slate-300 text-slate-700 hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          <Emoji emoji={r.emoji} size={14} animated={true} className="w-3.5 h-3.5" />
                          <span className="font-mono text-[10px] font-semibold">{r.count}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Metadata: Timestamp & Indicators */}
                  <div
                    className={`flex items-center gap-1.5 text-[10px] mt-1 select-none ${
                      isBorderlessMedia
                        ? 'bg-black/45 dark:bg-black/55 backdrop-blur-md text-white/90 px-2 py-0.5 rounded-full shadow-xs'
                        : 'dark:text-slate-400 text-slate-500 px-1'
                    }`}
                  >
                    <span className="font-mono tabular-numbers tracking-tight">
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {msg.isSilent && (
                      <span
                        className={`flex items-center gap-0.5 ${
                          isBorderlessMedia ? 'text-white/80' : 'text-slate-400'
                        }`}
                        title="Sent silently"
                      >
                        <BellOff className="w-3 h-3" />
                      </span>
                    )}
                    {msg.isEdited && <span>(edited)</span>}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Floating Jump-to-Bottom Button */}
        {showScrollBottomBtn && (
          <button
            type="button"
            onClick={handleJumpToBottom}
            aria-label="Jump to bottom"
            title="Jump to latest messages"
            className="absolute bottom-4 right-4 z-20 w-10 h-10 rounded-full dark:bg-[#18181b]/95 bg-white/95 dark:text-slate-200 text-slate-700 border dark:border-white/15 border-slate-200/90 shadow-lg backdrop-blur-md flex items-center justify-center hover:scale-105 active:scale-95 dark:hover:bg-[#27272a] hover:bg-slate-50 transition-all cursor-pointer"
          >
            <ChevronDown className="w-5 h-5" />
            {newMessagesBelowCount > 0 && (
              <span className="absolute -top-2 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-purple-600 text-white text-[10px] font-bold flex items-center justify-center shadow-md ring-2 dark:ring-[#09090b] ring-white tabular-nums">
                {newMessagesBelowCount > 99 ? '99+' : newMessagesBelowCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Reply Banner */}
      {replyingTo && (
        <div className="relative z-10 mx-3 md:mx-4 mb-1.5 px-3 py-2 rounded-2xl dark:bg-[#18181b]/95 bg-white/95 border dark:border-white/10 border-slate-200/90 shadow-md backdrop-blur-xl flex items-center gap-2.5 text-xs animate-in slide-in-from-bottom-2 duration-150">
          <div className="w-1 self-stretch rounded-full bg-indigo-500 shrink-0" />
          <div className="min-w-0 flex-1 py-0.5">
            <div className="flex items-center gap-1.5">
              <Reply className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="font-bold text-indigo-600 dark:text-indigo-400 truncate">
                {replyingTo.senderId === currentUser?.id ? 'You' : replyingTo.senderDisplayName || 'Member'}
              </span>
            </div>
            <p className="dark:text-slate-300 text-slate-600 truncate mt-0.5 text-[11px]">
              {getReplyPreviewText(replyingTo)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReplyingTo(null)}
            aria-label="Cancel reply"
            className="p-1.5 rounded-full dark:hover:bg-white/10 hover:bg-slate-100 dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Composer / Admin-Only Notice */}
      {!canSendMessages ? (
        <div className="relative z-20 px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] border-t dark:border-white/[0.08] border-slate-200/80 dark:bg-[#121215]/85 bg-white/90 backdrop-blur-md flex items-center justify-center gap-2 text-xs font-medium dark:text-slate-400 text-slate-600 shrink-0">
          <Lock className="w-3.5 h-3.5 text-purple-500 shrink-0" />
          <span>Only circle admins can send messages</span>
        </div>
      ) : isRecordingVoice ? (
        <div className="relative z-20 p-3 border-t dark:border-white/[0.08] border-slate-200/80 dark:bg-[#121215] bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-rose-500 text-xs font-semibold animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span>Recording voice note... ({recordingSeconds}s)</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelRecording}
              className="px-3 py-1.5 rounded-xl text-xs dark:text-slate-400 text-slate-600 dark:hover:text-white hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={stopRecording}
              className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-purple-600/30"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Send Voice</span>
            </button>
          </div>
        </div>
      ) : (
        /* Bottom Composer Region (Input Bar + Docked Emoji Drawer) */
        <div className="relative z-20 shrink-0">
          {/* Input Bar (Suspended Stitch Dock) */}
          <div
            className={`p-3 md:p-4 ${
              activeWallpaper
                ? 'bg-transparent'
                : 'border-t dark:border-white/[0.08] border-slate-200/80 dark:bg-[#121215]/85 bg-white/90 backdrop-blur-md'
            } ${
              isEmojiPickerOpen
                ? 'pb-2 md:pb-2.5'
                : 'pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]'
            }`}
          >
            {/* Game Launcher Tray Drawer */}
            <GameLauncherTray
              isOpen={isGameTrayOpen}
              onClose={() => setIsGameTrayOpen(false)}
              onSelectGame={handleSelectGame}
              isCreating={isCreatingGame}
            />

            <div
              className={
                activeWallpaper
                  ? 'chatso-input-dock p-2 md:p-2.5 rounded-2xl dark:bg-[#121215]/90 bg-white/95 border dark:border-white/10 border-slate-200/90 shadow-xl backdrop-blur-xl'
                  : 'chatso-input-dock'
              }
            >
              <form onSubmit={handleSendMessage} className="flex items-center gap-2 max-w-4xl mx-auto">
                <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" />

                {/* Telegram/WhatsApp Style Input Dock: [ 😊 | 🎮 | Message... | 🔕 | 📎 ] */}
                <div className="flex-1 flex items-center bg-slate-100/90 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-2xl px-2.5 py-1.5 focus-within:ring-1 focus-within:ring-purple-500 transition-all shadow-xs min-w-0">
                  {/* Emoji Picker Button */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsEmojiPickerOpen(!isEmojiPickerOpen)}
                      title="Emoji & Reactions Picker"
                      className={`p-1.5 rounded-xl transition-colors ${
                        isEmojiPickerOpen
                          ? 'text-amber-500 bg-amber-500/15'
                          : 'text-slate-400 hover:text-amber-500 dark:hover:text-amber-400'
                      }`}
                    >
                      <Smile className="w-5 h-5" />
                    </button>
                  </div>

                {/* GamePigeon Arcade Launcher Button */}
                <button
                  type="button"
                  onClick={() => setIsGameTrayOpen(!isGameTrayOpen)}
                  title="GamePigeon Mini-Games (8-Ball Pool, Connect 4, Chess, Archery, Wordle)"
                  className={`px-2.5 py-1.5 rounded-xl border transition-all shrink-0 flex items-center gap-1.5 text-xs font-semibold active:scale-[0.98] ${
                    isGameTrayOpen
                      ? 'text-emerald-500 dark:text-emerald-300 bg-emerald-500/25 border-emerald-500/40 shadow-xs'
                      : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12 hover:bg-emerald-500/20 border-emerald-500/25'
                  }`}
                >
                  <Gamepad2 className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Games</span>
                </button>

              {/* Silent Send Active Pill */}
              {isSilent && (
                <button
                  type="button"
                  onClick={() => setIsSilent(false)}
                  title="Silent mode active (click to turn off)"
                  className="mx-1 px-1.5 py-0.5 rounded-md bg-purple-500/15 text-purple-600 dark:text-purple-400 text-[10px] font-semibold flex items-center gap-1 shrink-0"
                >
                  <BellOff className="w-3 h-3" />
                  <span>Silent</span>
                  <X className="w-2.5 h-2.5 ml-0.5 opacity-60" />
                </button>
              )}

              {/* Text Input */}
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={!isOnline}
                placeholder={!isOnline ? 'Offline' : `Message ${circle?.name || 'circle'}...`}
                className="flex-1 bg-transparent px-2 py-1 text-sm dark:text-white text-slate-900 placeholder:text-slate-400 focus:outline-none min-w-0 disabled:opacity-60"
              />

              {/* Attachment / Action Plus Button */}
              <div ref={attachMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  disabled={!isOnline}
                  onClick={() => setIsAttachMenuOpen(!isAttachMenuOpen)}
                  title={!isOnline ? 'Offline' : 'Actions & Attachments'}
                  className={`p-1.5 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    isAttachMenuOpen
                      ? 'text-purple-600 dark:text-purple-400 bg-purple-500/15'
                      : 'text-slate-400 hover:text-purple-600 dark:hover:text-purple-400'
                  }`}
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                {/* Attachment Popup Sheet */}
                {isAttachMenuOpen && (
                  <div className="absolute bottom-full right-0 mb-3 w-52 rounded-2xl bg-slate-900/95 dark:bg-[#0f172a]/95 backdrop-blur-2xl border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-white space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAttachMenuOpen(false);
                        setIsGameTrayOpen(true);
                      }}
                      className="w-full p-2 rounded-xl flex items-center gap-2.5 text-xs hover:bg-white/10 transition-colors text-left font-medium text-slate-200 hover:text-white"
                    >
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                        <Gamepad2 className="w-4 h-4" />
                      </div>
                      <div>
                        <div>GamePigeon Arcade</div>
                        <div className="text-[10px] text-slate-400">Play 8-Ball, Chess, Connect 4...</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsAttachMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full p-2 rounded-xl flex items-center gap-2.5 text-xs hover:bg-white/10 transition-colors text-left font-medium text-slate-200 hover:text-white"
                    >
                      <div className="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                        <Paperclip className="w-4 h-4" />
                      </div>
                      <div>
                        <div>Share File</div>
                        <div className="text-[10px] text-slate-400">Photos, docs (up to 50MB)</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsAttachMenuOpen(false);
                        setIsPollModalOpen(true);
                      }}
                      className="w-full p-2 rounded-xl flex items-center gap-2.5 text-xs hover:bg-white/10 transition-colors text-left font-medium text-slate-200 hover:text-white"
                    >
                      <div className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                        <BarChart3 className="w-4 h-4" />
                      </div>
                      <div>
                        <div>Circle Decision Poll</div>
                        <div className="text-[10px] text-slate-400">Collect member votes</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsSilent(!isSilent);
                        setIsAttachMenuOpen(false);
                      }}
                      className="w-full p-2 rounded-xl flex items-center gap-2.5 text-xs hover:bg-white/10 transition-colors text-left font-medium text-slate-200 hover:text-white"
                    >
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isSilent ? 'bg-purple-500 text-white' : 'bg-amber-500/20 text-amber-400'}`}>
                        {isSilent ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                      </div>
                      <div>
                        <div>{isSilent ? 'Disable Silent Send' : 'Silent Send'}</div>
                        <div className="text-[10px] text-slate-400">{isSilent ? 'Sound alert active' : 'Quiet circle message'}</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Action Button: Morphs between Voice Note and Send */}
            {inputText.trim() ? (
              <button
                type="submit"
                disabled={!isOnline}
                className={`w-10 h-10 rounded-full bg-purple-600 hover:bg-purple-700 text-white flex items-center justify-center shrink-0 shadow-md shadow-purple-600/30 transition-all ${
                  !isOnline ? 'opacity-50 cursor-not-allowed' : 'active:scale-90 cursor-pointer'
                }`}
                title={!isOnline ? 'Offline' : 'Send Message'}
              >
                <Send className="w-4 h-4 ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!isOnline}
                onClick={startRecording}
                className={`w-10 h-10 rounded-full bg-slate-100 dark:bg-[#18181b] hover:bg-purple-50 dark:hover:bg-purple-600/20 text-slate-600 dark:text-slate-300 hover:text-purple-600 border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0 transition-all ${
                  !isOnline ? 'opacity-50 cursor-not-allowed' : 'active:scale-90 cursor-pointer'
                }`}
                title={!isOnline ? 'Offline' : 'Record Voice Note'}
              >
                <Mic className="w-4 h-4" />
              </button>
            )}
          </form>
            </div>
          </div>

          {/* WhatsApp-Style Docked Emoji & Sticker Drawer */}
          <EmojiPickerDrawer
            variant="docked"
            isOpen={isEmojiPickerOpen}
            onClose={() => setIsEmojiPickerOpen(false)}
            onSelectEmoji={(emoji) => setInputText((prev) => prev + emoji)}
            onSelectSticker={(sticker) => {
              handleSendSticker(sticker);
              setIsEmojiPickerOpen(false);
            }}
            onBackspace={() =>
              setInputText((prev) => {
                if (!prev) return '';
                if (typeof Intl !== 'undefined' && (Intl as any).Segmenter) {
                  const segs = Array.from(
                    new (Intl as any).Segmenter(undefined, { granularity: 'grapheme' }).segment(prev),
                    (s: any) => s.segment
                  );
                  segs.pop();
                  return segs.join('');
                }
                const arr = Array.from(prev);
                arr.pop();
                return arr.join('');
              })
            }
            title="Insert Emoji"
          />
        </div>
      )}

      {/* Decision Poll Modal */}
      <CreatePollModal
        isOpen={isPollModalOpen}
        onClose={() => setIsPollModalOpen(false)}
        circleId={circleId}
      />

      {/* GamePigeon Mini-Game Modal */}
      <GameModal
        matchId={activeGameMatchId}
        currentUserId={currentUser?.id || ''}
        onClose={() => setActiveGameMatchId(null)}
        onSwitchMatch={(newId) => setActiveGameMatchId(newId)}
      />

      {/* Circle Members & Invite Modal */}
      <CircleMembersModal
        isOpen={isMembersModalOpen}
        onClose={() => setIsMembersModalOpen(false)}
        circleId={circleId}
        circleName={circle?.name || 'Circle'}
        maxMembers={circle?.maxMembers || 25}
        members={circle?.members || []}
        isAdmin={circle?.isAdmin || false}
        createdById={circle?.createdById}
        onlyAdminsCanMessage={circle?.onlyAdminsCanMessage}
        onlyAdminsCanEditInfo={circle?.onlyAdminsCanEditInfo}
        description={circle?.description}
        pinnedTopic={circle?.pinnedTopic}
        createdAt={circle?.createdAt || circle?._creationTime}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenWallpaper={() => setIsWallpaperModalOpen(true)}
        onCreatePoll={() => setIsPollModalOpen(true)}
        onLeaveCircle={onBack}
      />

      {/* Copied to Clipboard Toast */}
      {copiedToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-slate-900/90 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-medium shadow-lg backdrop-blur-md pointer-events-none animate-in fade-in zoom-in-95 duration-150">
          Copied to clipboard
        </div>
      )}

      {/* Long-Press / Right-Click Message Action Sheet */}
      <MessageActionSheet
        isOpen={Boolean(actionSheetMsg)}
        onClose={() => setActionSheetMsg(null)}
        messagePreview={actionSheetMsg ? getReplyPreviewText(actionSheetMsg) : ''}
        senderLabel={
          actionSheetMsg
            ? actionSheetMsg.senderId === currentUser?.id
              ? 'You'
              : actionSheetMsg.senderDisplayName || 'Member'
            : undefined
        }
        reactions={activeReactions}
        onReact={(emoji) => {
          if (actionSheetMsg) {
            void handleReaction(actionSheetMsg._id, emoji);
          }
        }}
        onOpenMoreEmojis={() => {
          if (actionSheetMsg) {
            setReactingMessageId(actionSheetMsg._id);
          }
        }}
        onReply={() => {
          if (actionSheetMsg) {
            startReply(actionSheetMsg);
          }
        }}
        onCopy={
          actionSheetMsg && !actionSheetMsg.isDeleted && actionSheetMsg.content
            ? () => void handleCopyText(actionSheetMsg.content)
            : undefined
        }
        onDelete={
          actionSheetMsg &&
          (actionSheetMsg.senderId === currentUser?.id || circle?.isAdmin) &&
          !actionSheetMsg.isDeleted
            ? () => void handleDeleteMessage(actionSheetMsg._id)
            : undefined
        }
      />

      {/* Wallpaper Settings Modal */}
      <WallpaperModal
        isOpen={isWallpaperModalOpen}
        onClose={() => setIsWallpaperModalOpen(false)}
        chatKey={chatKey}
        chatName={circle?.name || 'Circle'}
      />

      {/* Image Lightbox Modal */}
      {previewImageModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setPreviewImageModal(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={previewImageModal} alt="Preview" className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl" />
            <button
              type="button"
              onClick={() => setPreviewImageModal(null)}
              className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Multi-Peer Group Voice & Video Call Overlay */}
      <GroupCallOverlay
        circleName={circle?.name || 'Circle'}
        activeCall={circleCall.activeCall}
        isJoined={circleCall.isJoined}
        currentUserId={currentUser?.id || ''}
        localStream={circleCall.localStream}
        remoteStreams={circleCall.remoteStreams}
        isAudioMuted={circleCall.isAudioMuted}
        isVideoOff={circleCall.isVideoOff}
        callDuration={circleCall.callDuration}
        onToggleAudio={circleCall.toggleAudio}
        onToggleVideo={circleCall.toggleVideo}
        onLeaveCall={() => void circleCall.leaveCall()}
      />
    </div>
  );
};
