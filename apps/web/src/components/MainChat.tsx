import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { UserProfile, MessageDto, MAX_FILE_SIZE_BYTES } from '@chatso/shared';
import { useAuth } from '../hooks/useAuth.js';
import { StatusTicks } from './StatusTicks.js';
import { uploadFileDirectly, DirectUploadResult } from '../services/uploader.js';
import { api } from '../services/api.js';
import { convex, api as convexApi } from '../convex.js';
import { isNetworkOnline } from '../services/offlineSync.js';
import {
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Video,
  Paperclip,
  Send,
  FileText,
  Download,
  X,
  AlertCircle,
  ExternalLink,
  ArrowLeft,
  Reply,
  Edit2,
  Trash2,
  Bookmark,
  Pin,
  Search,
  Mic,
  Square,
  BellOff,
  Bell,
  BarChart3,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Plus,
  Gamepad2,
  Image as ImageIcon,
  MoreVertical,
  User,
  ChevronDown,
} from 'lucide-react';
import { MarkdownText, isEmojiOnlyMessage } from './MarkdownText.js';
import { VoiceNotePlayer } from './VoiceNotePlayer.js';
import { PollCard } from './PollCard.js';
import { ContextDrawer } from './ContextDrawer.js';
import { CreatePollModal } from './CreatePollModal.js';
import { Emoji } from './Emoji.js';
import { EmojiPickerDrawer } from './EmojiPickerDrawer.js';
import { TelegramStickerMessage } from './TelegramStickerMessage.js';
import { isStickerMessage, STICKER_MIME, StickerItem } from '../constants/stickerPacks.js';
import { useEmojiSet } from '../hooks/useEmojiSet.js';
import { useWallpaper } from '../hooks/useWallpaper.js';
import { ChatWallpaperLayer } from './ChatWallpaperLayer.js';
import { WallpaperModal } from './WallpaperModal.js';
import { GameLauncherTray, GameLaunchOptions } from './GameLauncherTray.js';
import { GameMessageCard } from './GameMessageCard.js';
import { GameModal } from './GameModal.js';
import { GameType } from '@chatso/shared';
import { offlineStore } from '../services/offlineStore.js';
import { SwipeableMessage } from './SwipeableMessage.js';
import { MessageActionSheet } from './MessageActionSheet.js';

interface MainChatProps {
  peer: UserProfile;
  conversationId?: string;
  conversationStatus?: 'ACCEPTED' | 'PENDING' | 'DECLINED';
  initiatorId?: string;
  isSelfVault?: boolean;
  pinnedMessageId?: string;
  initialUnreadCount?: number;
  messages: MessageDto[];
  isPeerTyping: boolean;
  onSendMessage: (params: {
    content: string;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentSize?: number;
    attachmentMime?: string;
    replyToId?: string;
    isSilent?: boolean;
    voiceDuration?: number;
    pollId?: string;
  }) => void;
  onSendTyping: (isTyping: boolean) => void;
  onStartCall: (isVideo: boolean) => void;
  onBack?: () => void;
}

export const MainChat: React.FC<MainChatProps> = ({
  peer,
  conversationId,
  conversationStatus = 'ACCEPTED',
  initiatorId,
  isSelfVault = false,
  pinnedMessageId,
  initialUnreadCount = 0,
  messages,
  isPeerTyping,
  onSendMessage,
  onSendTyping,
  onStartCall,
  onBack,
}) => {
  const { user: currentUser } = useAuth();
  const [inputText, setInputText] = useState('');
  const [isSilent, setIsSilent] = useState(false);
  const [replyingTo, setReplyingTo] = useState<MessageDto | null>(null);
  const [actionSheetMsg, setActionSheetMsg] = useState<MessageDto | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);

  // In-chat search
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);

  // Context drawer & header options menu
  const [isContextDrawerOpen, setIsContextDrawerOpen] = useState(false);
  const [contextDrawerTab, setContextDrawerTab] = useState<'media' | 'files' | 'voice' | 'links' | 'pinned'>('media');
  const [isOptionsMenuOpen, setIsOptionsMenuOpen] = useState(false);
  const optionsMenuRef = useRef<HTMLDivElement>(null);

  // Poll modal
  const [isPollModalOpen, setIsPollModalOpen] = useState(false);

  // Emoji picker drawers
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [reactingMessageId, setReactingMessageId] = useState<string | null>(null);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const attachMenuRef = useRef<HTMLDivElement>(null);

  // Chat wallpaper
  const [isWallpaperModalOpen, setIsWallpaperModalOpen] = useState(false);
  const { getChatWallpaper, hasChatOverride } = useWallpaper();
  const activeWallpaper = getChatWallpaper(peer.id);

  // iMessage GamePigeon Mini-Games
  const [isGameTrayOpen, setIsGameTrayOpen] = useState(false);
  const [activeGameMatchId, setActiveGameMatchId] = useState<string | null>(null);
  const [isCreatingGame, setIsCreatingGame] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() => isNetworkOnline());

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

  const handleSelectGame = async (gameType: GameType, options?: GameLaunchOptions) => {
    if (!currentUser?.id || !peer?.id || isCreatingGame || !isNetworkOnline()) return;
    try {
      setIsCreatingGame(true);
      let targetConvId = conversationId;
      if (!targetConvId) {
        const conv = await api.getOrCreateConversation(currentUser.id, peer.id);
        targetConvId = (conv as any)?._id || (conv as any)?.id;
      }
      if (!targetConvId) {
        throw new Error('Conversation could not be established');
      }

      const match = await api.createGameMatch({
        chatId: targetConvId,
        conversationId: targetConvId,
        gameType,
        creatorId: currentUser.id,
        opponentId: peer.id,
        isSilent,
        matchMode: isSelfVault ? (options?.matchMode || 'pvp') : undefined,
        botDifficulty: isSelfVault && options?.matchMode === 'bot' ? options.botDifficulty : undefined,
      });

      setIsGameTrayOpen(false);
      if (match && match._id) {
        setActiveGameMatchId(match._id);
      }
    } catch (err) {
      console.error('[MainChat] Failed to start game:', err);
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

  // Editing message
  const [editingMessage, setEditingMessage] = useState<MessageDto | null>(null);
  const [editText, setEditText] = useState('');

  // Voice recording
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  // File upload state
  const [activeUpload, setActiveUpload] = useState<{
    fileName: string;
    progress: number;
    loadedBytes: number;
    totalBytes: number;
    controller?: AbortController;
  } | null>(null);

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
  const typingTimeoutRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const copiedToastTimerRef = useRef<number | null>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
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

  const startReply = (msg: MessageDto) => {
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

  const getReplyPreviewText = (msg: MessageDto): string => {
    if (msg.isDeleted) return 'This message was deleted';
    if (msg.voiceDuration !== undefined) return `🎤 Voice note (${msg.voiceDuration}s)`;
    if (isStickerMessage(msg)) return `${msg.content || '🎭'} ${msg.attachmentName || 'Sticker'}`;
    if (msg.pollId) return `📊 ${msg.content || 'Poll'}`;
    if (msg.attachmentUrl) {
      if (msg.attachmentMime?.startsWith('image/')) {
        return msg.content && msg.content !== '📷 Photo' ? `📷 ${msg.content}` : `📷 ${msg.attachmentName || 'Photo'}`;
      }
      return msg.content && !msg.content.startsWith('📎 ') ? msg.content : `📎 ${msg.attachmentName || 'Attachment'}`;
    }
    return msg.content || 'Message';
  };

  // Filter out older trailing game turns so the chat interface stays clean
  const visibleMessages = useMemo(() => {
    const latestMessageIdByMatchId = new Map<string, string>();
    for (const m of messages) {
      if (m.matchId) {
        latestMessageIdByMatchId.set(m.matchId, m.id);
      }
    }
    return messages.filter((m) => {
      if (m.messageType === 'game_turn' || m.matchId) {
        return latestMessageIdByMatchId.get(m.matchId!) === m.id;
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
    const isNewChat = prevChatKeyRef.current !== peer.id;
    if (isNewChat) {
      prevChatKeyRef.current = peer.id;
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

    // Snapshot unread divider once per chat visit as soon as messages arrive
    if (visibleMessages.length > 0 && !hasCapturedUnreadRef.current) {
      hasCapturedUnreadRef.current = true;
      const unreadIncoming = visibleMessages.filter(
        (m) => m.senderId !== currentUser?.id && m.status !== 'READ'
      );
      let nextDivider: { firstUnreadId: string; count: number } | null = null;

      if (unreadIncoming.length > 0) {
        const firstId = unreadIncoming[0].id || unreadIncoming[0].clientMessageId || '';
        if (firstId) {
          nextDivider = { firstUnreadId: firstId, count: unreadIncoming.length };
        }
      } else if (initialUnreadCount > 0) {
        const incoming = visibleMessages.filter((m) => m.senderId !== currentUser?.id);
        if (incoming.length > 0) {
          const slice = incoming.slice(-initialUnreadCount);
          const firstId = slice[0].id || slice[0].clientMessageId || '';
          if (firstId) {
            nextDivider = { firstUnreadId: firstId, count: slice.length };
          }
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
    const lastMsgId = lastMsg ? (lastMsg.id || lastMsg.clientMessageId || null) : null;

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
  }, [peer.id, visibleMessages, unreadDivider, currentUser?.id, initialUnreadCount]);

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

  // Auto-scroll on typing indicator or active upload only if already near bottom
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !hasInitialPositionedRef.current) return;
    if (!isPeerTyping && !activeUpload) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 220) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [isPeerTyping, activeUpload]);

  // Handle typing debounce
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    if (currentUser?.sendTypingIndicators !== false) {
      onSendTyping(true);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        onSendTyping(false);
      }, 1500);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) return;
    if (!inputText.trim() && !activeUpload) return;

    if (inputText.trim()) {
      onSendMessage({
        content: inputText.trim(),
        replyToId: replyingTo?.id,
        isSilent,
      });
      setInputText('');
      setReplyingTo(null);
      setIsEmojiPickerOpen(false);
      setUnreadDivider(null);
      setNewMessagesBelowCount(0);
      if (currentUser?.sendTypingIndicators !== false) {
        onSendTyping(false);
      }
    }
  };

  const handleSendSticker = (sticker: StickerItem) => {
    if (!isOnline) return;
    onSendMessage({
      content: sticker.emoji,
      attachmentUrl: sticker.url,
      attachmentName: sticker.label,
      attachmentMime: STICKER_MIME,
      replyToId: replyingTo?.id,
      isSilent,
    });
    setReplyingTo(null);
    setIsEmojiPickerOpen(false);
    setUnreadDivider(null);
    setNewMessagesBelowCount(0);
  };

  // Editing message handlers
  const handleStartEdit = (msg: MessageDto) => {
    setEditingMessage(msg);
    setEditText(msg.content);
  };

  const handleSaveEdit = async () => {
    if (!editingMessage || !editText.trim()) return;
    try {
      await api.editMessage(editingMessage.id, editText.trim());
      setEditingMessage(null);
      setEditText('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to edit message');
    }
  };

  // Deleting message handler
  const handleDeleteMessage = async (msgId: string) => {
    try {
      await api.deleteMessage(msgId);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete message');
    }
  };

  // Reaction handler
  const handleReaction = async (messageId: string, emoji: string) => {
    try {
      await api.toggleReaction(messageId, emoji);
    } catch (err: any) {
      console.error('Failed to toggle reaction:', err);
    }
  };

  // Bookmark / save message handler
  const handleSaveMessage = async (messageId: string) => {
    try {
      await api.saveMessage(messageId);
    } catch (err: any) {
      console.error('Failed to save message:', err);
    }
  };

  // Pin message handler
  const handleTogglePin = async (messageId: string) => {
    if (!conversationId) return;
    try {
      await api.togglePinMessage(conversationId, messageId);
    } catch (err: any) {
      console.error('Failed to toggle pin:', err);
    }
  };

  // Handshake response handler
  const handleHandshake = async (action: 'ACCEPT' | 'DECLINE') => {
    if (!conversationId) return;
    try {
      await api.respondToHandshake(conversationId, action);
    } catch (err: any) {
      console.error('Failed to respond to handshake:', err);
    }
  };

  // Jump to specific message
  const jumpToMessage = (messageId: string) => {
    const el = messageRefs.current[messageId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-indigo-500', 'transition-all');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-indigo-500');
      }, 2000);
    }
  };

  // Search matches
  const matchingMessageIds = searchKeyword.trim()
    ? messages
        .filter((m) => m.content?.toLowerCase().includes(searchKeyword.toLowerCase().trim()))
        .map((m) => m.id)
    : [];

  const handleNextSearchMatch = () => {
    if (matchingMessageIds.length === 0) return;
    const nextIndex = (currentMatchIndex + 1) % matchingMessageIds.length;
    setCurrentMatchIndex(nextIndex);
    jumpToMessage(matchingMessageIds[nextIndex]);
  };

  const handlePrevSearchMatch = () => {
    if (matchingMessageIds.length === 0) return;
    const prevIndex = (currentMatchIndex - 1 + matchingMessageIds.length) % matchingMessageIds.length;
    setCurrentMatchIndex(prevIndex);
    jumpToMessage(matchingMessageIds[prevIndex]);
  };

  // File upload handler
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isOnline) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMessage(`File exceeds 50MB limit (${(file.size / (1024 * 1024)).toFixed(1)}MB)`);
      return;
    }

    setErrorMessage(null);
    const controller = new AbortController();

    setActiveUpload({
      fileName: file.name,
      progress: 0,
      loadedBytes: 0,
      totalBytes: file.size,
      controller,
    });

    try {
      const result: DirectUploadResult = await uploadFileDirectly(
        file,
        (progress: number, loadedBytes: number, totalBytes: number) => {
          setActiveUpload((prev) =>
            prev
              ? {
                  ...prev,
                  progress,
                  loadedBytes,
                  totalBytes,
                }
              : null
          );
        },
        controller.signal
      );

      onSendMessage({
        content: file.type.startsWith('image/') ? '📷 Photo' : `📎 ${file.name}`,
        attachmentUrl: result.publicUrl,
        attachmentName: result.fileName,
        attachmentSize: result.fileSize,
        attachmentMime: result.mimeType,
        replyToId: replyingTo?.id,
        isSilent,
      });

      setReplyingTo(null);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setErrorMessage(err.message || 'File upload failed');
      }
    } finally {
      setActiveUpload(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Voice note handlers
  const startRecording = async () => {
    if (!isOnline) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/ogg';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        stream.getTracks().forEach((track) => track.stop());

        if (audioBlob.size > 0 && recordingSeconds > 0) {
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

            onSendMessage({
              content: '🎤 Voice note',
              attachmentUrl: publicUrl,
              attachmentName: `voice_note.${ext}`,
              attachmentSize: audioBlob.size,
              attachmentMime: mimeType,
              voiceDuration: recordingSeconds,
              replyToId: replyingTo?.id,
              isSilent,
            });
          } catch (err) {
            console.error('Failed to send voice note:', err);
          }
        }
        setIsRecordingVoice(false);
        setRecordingSeconds(0);
        setReplyingTo(null);
      };

      mediaRecorder.start();
      setIsRecordingVoice(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Microphone access denied:', err);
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

  // Date divider calculation
  const getDateLabel = (ts: string | number | Date) => {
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

  // Check social battery state
  const isPeerLowBattery = peer.status === 'LOW_BATTERY';
  const isPeerDeepFocus = peer.status === 'DEEP_FOCUS';
  const isPeerCallsMuted = isPeerLowBattery || isPeerDeepFocus || peer.allowCalls === false;

  const isPendingHandshake = conversationStatus === 'PENDING' && initiatorId !== currentUser?.id;
  const pinnedMessage = messages.find((m) => m.isPinned || (pinnedMessageId && m.id === pinnedMessageId));

  return (
    <div className="chatso-main-chat flex-1 h-full flex flex-col dark:bg-[#09090b] bg-[#fbfbfa] relative overflow-hidden transition-colors">
      <ChatWallpaperLayer wallpaper={activeWallpaper} />

      {/* Top Bar (Stitch Precision Header) */}
      <div className="chatso-header relative z-30 h-16 px-3.5 md:px-6 border-b dark:border-white/[0.08] border-slate-200 flex items-center justify-between dark:bg-[#121215]/80 bg-white/90 backdrop-blur-md shrink-0 transition-colors">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to chats"
              className="md:hidden p-2 -ml-1.5 rounded-xl dark:text-slate-400 text-slate-500 hover:dark:text-white hover:text-slate-900 transition-colors shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setContextDrawerTab('media');
              setIsContextDrawerOpen(true);
            }}
            title="View contact info & shared media"
            className="flex items-center gap-3 min-w-0 text-left rounded-xl py-1 px-1.5 -ml-1.5 hover:bg-slate-100/80 dark:hover:bg-white/5 active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="relative shrink-0">
              {isSelfVault ? (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center font-bold text-white text-sm shadow-md">
                  <Bookmark className="w-5 h-5 fill-current" />
                </div>
              ) : peer.avatarUrl ? (
                <img
                  src={peer.avatarUrl}
                  alt={peer.displayName}
                  className="w-10 h-10 rounded-xl object-cover ring-1 dark:ring-white/10 ring-slate-200"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white text-sm shadow-md">
                  {peer.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              {!isSelfVault && (
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 dark:border-[#121215] border-white ${
                    peer.status === 'ONLINE'
                      ? 'bg-emerald-500 presence-pulse'
                      : peer.status === 'LOW_BATTERY'
                      ? 'bg-amber-400'
                      : peer.status === 'DEEP_FOCUS'
                      ? 'bg-purple-500'
                      : peer.status === 'BUSY'
                      ? 'bg-rose-500'
                      : 'bg-slate-400'
                  }`}
                />
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-sm font-semibold dark:text-white text-slate-900 truncate">
                {isSelfVault ? 'My Space (Personal Vault)' : peer.displayName}
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] dark:text-slate-400 text-slate-500 truncate">
                {isSelfVault ? (
                  <span>Notes, ideas & cross-device file transfer</span>
                ) : (
                  <>
                    <span>@{peer.username}</span>
                    <span>·</span>
                    <span
                      className={`font-medium ${
                        peer.status === 'LOW_BATTERY'
                          ? 'text-amber-500'
                          : peer.status === 'DEEP_FOCUS'
                          ? 'text-purple-500'
                          : peer.status === 'ONLINE'
                          ? 'text-emerald-500'
                          : 'dark:text-slate-400 text-slate-500'
                      }`}
                    >
                      {peer.status === 'LOW_BATTERY'
                        ? 'Low Battery (Async Only)'
                        : peer.status === 'DEEP_FOCUS'
                        ? 'Deep Focus (Quiet Hours)'
                        : peer.status.toLowerCase()}
                    </span>
                  </>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Action Controls (Voice Call, Video Call, Options Menu) */}
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {/* WebRTC Calling Buttons */}
          {!isSelfVault && (
            <>
              <button
                type="button"
                onClick={() => onStartCall(false)}
                disabled={isPeerCallsMuted || !isOnline}
                title={
                  !isOnline
                    ? 'Offline'
                    : isPeerCallsMuted
                    ? `${peer.displayName} is in quiet/focus mode (calls muted)`
                    : 'Start Voice Call'
                }
                className="p-2.5 rounded-xl dark:hover:bg-white/5 dark:border-white/10 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent shadow-sm"
              >
                <Phone className="w-4 h-4 text-emerald-500" />
              </button>
              <button
                type="button"
                onClick={() => onStartCall(true)}
                disabled={isPeerCallsMuted || !isOnline}
                title={
                  !isOnline
                    ? 'Offline'
                    : isPeerCallsMuted
                    ? `${peer.displayName} is in quiet/focus mode (calls muted)`
                    : 'Start Video Call'
                }
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center gap-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm shadow-indigo-600/30"
              >
                <Video className="w-4 h-4" />
                <span className="hidden sm:inline">Video Call</span>
              </button>
            </>
          )}

          {/* Options (⋮) Dropdown Menu */}
          <div ref={optionsMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsOptionsMenuOpen((prev) => !prev)}
              aria-label="Chat options"
              aria-expanded={isOptionsMenuOpen}
              title="Chat options"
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
                    setContextDrawerTab('media');
                    setIsContextDrawerOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  <User className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span className="flex-1 truncate">Contact Info & Media</span>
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
                  <span className="flex-1 truncate">Search in Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    setIsWallpaperModalOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  <ImageIcon className="w-4 h-4 text-purple-500 shrink-0" />
                  <span className="flex-1 truncate">Chat Wallpaper</span>
                  {hasChatOverride(peer.id) && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                      Custom
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    setContextDrawerTab('pinned');
                    setIsContextDrawerOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  <Pin className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="flex-1 truncate">Pinned Messages</span>
                </button>

                <div className="my-1 border-t dark:border-white/10 border-slate-200" />

                <button
                  type="button"
                  onClick={() => {
                    setIsSilent((prev) => !prev);
                    setIsOptionsMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium dark:text-slate-200 text-slate-800 dark:hover:bg-white/10 hover:bg-slate-100 transition-colors text-left"
                >
                  {isSilent ? (
                    <BellOff className="w-4 h-4 text-indigo-500 shrink-0" />
                  ) : (
                    <Bell className="w-4 h-4 dark:text-slate-400 text-slate-500 shrink-0" />
                  )}
                  <span className="flex-1 truncate">Silent Send Mode</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                      isSilent
                        ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25'
                        : 'dark:bg-white/5 bg-slate-100 dark:text-slate-400 text-slate-500'
                    }`}
                  >
                    {isSilent ? 'On' : 'Off'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* In-Chat Search Bar */}
      {isSearchOpen && (
        <div className="relative z-10 px-4 py-2.5 dark:bg-[#18181b] bg-slate-100 border-b dark:border-white/10 border-slate-200 flex items-center justify-between gap-3 text-xs animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2 flex-1">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value);
                setCurrentMatchIndex(0);
              }}
              placeholder="Search in conversation..."
              className="w-full bg-transparent dark:text-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          {searchKeyword.trim() && (
            <div className="flex items-center gap-2 dark:text-slate-400 text-slate-500 font-mono text-[11px] shrink-0">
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
            className="p-1 dark:text-slate-400 text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pinned Message Sticky Banner (Stitch Spec) */}
      {pinnedMessage && (
        <div
          onClick={() => jumpToMessage(pinnedMessage.id)}
          className="relative z-10 px-4 py-2 dark:bg-[#18181b] bg-amber-50/80 border-b dark:border-white/10 border-amber-200/80 flex items-center justify-between gap-3 text-xs cursor-pointer dark:hover:bg-[#201f22] hover:bg-amber-100/80 transition-colors shadow-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-semibold text-amber-600 dark:text-amber-400 shrink-0">Pinned Message:</span>
            <span className="dark:text-slate-300 text-slate-700 truncate">{pinnedMessage.content}</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleTogglePin(pinnedMessage.id);
            }}
            title="Unpin message"
            className="p-1 dark:text-slate-400 text-slate-500 hover:text-slate-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Handshake Gatekeeper Request Banner */}
      {isPendingHandshake && (
        <div className="relative z-10 m-4 p-3.5 rounded-2xl dark:bg-[#18181b] bg-indigo-50/70 border dark:border-indigo-500/30 border-indigo-200 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 text-indigo-500 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold dark:text-white text-slate-900">Quiet Handshake Gatekeeper</p>
              <p className="dark:text-slate-400 text-slate-600 text-[11px] mt-0.5">
                {peer.displayName} wants to connect with you. Until you accept, they cannot call you or view your social battery presence.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={() => handleHandshake('DECLINE')}
              className="px-3 py-1.5 rounded-xl border dark:border-white/10 border-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 dark:text-slate-300 text-slate-700 text-xs font-semibold"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => handleHandshake('ACCEPT')}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Accept Handshake</span>
            </button>
          </div>
        </div>
      )}

      {/* Social Battery Notice for Caller */}
      {!isSelfVault && isPeerCallsMuted && (
        <div className="relative z-10 mx-4 mt-2 p-2.5 rounded-xl dark:bg-amber-500/10 dark:border-amber-500/20 bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {peer.displayName} has set their status to{' '}
            <strong>{peer.status === 'LOW_BATTERY' ? 'Low Battery' : 'Deep Focus'}</strong>. Audio and video calls are silenced to respect their focus.
          </span>
        </div>
      )}

      {/* Message Feed */}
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
          <div className="h-full flex flex-col items-center justify-center dark:text-slate-500 text-slate-400">
            <div className="w-12 h-12 rounded-2xl dark:bg-white/5 bg-slate-100 border dark:border-white/10 border-slate-200 flex items-center justify-center mb-3">
              <Paperclip className="w-6 h-6 text-indigo-500" />
            </div>
            <p className="text-sm font-semibold dark:text-slate-200 text-slate-800">
              {isSelfVault ? 'Your Personal Vault' : 'Start the conversation'}
            </p>
            <p className="text-xs dark:text-slate-500 text-slate-500 mt-1 max-w-xs text-center">
              {isSelfVault
                ? 'Send notes, snippets, and files to yourself. Fully synced across all your devices.'
                : 'Send a quiet message, share a file, or send a voice note.'}
            </p>
          </div>
        ) : (
          visibleMessages.map((msg, index) => {
            const isMe = msg.senderId === currentUser?.id;
            const isSticker = !msg.isDeleted && isStickerMessage(msg);
            const isImage = !isSticker && msg.attachmentMime?.startsWith('image/');
            const isCallLog = msg.attachmentMime?.startsWith('call/');
            const isVideoCall = msg.attachmentMime === 'call/video';
            const isJumboEmoji =
              !isSticker &&
              !msg.attachmentUrl &&
              !msg.pollId &&
              !msg.isDeleted &&
              Boolean(msg.content) &&
              isEmojiOnlyMessage(msg.content);
            const isBorderlessMedia = isSticker || isJumboEmoji;
            const isMissed = msg.content?.toLowerCase().includes('missed');
            const isDeclined = msg.content?.toLowerCase().includes('declined');
            const msgKey = msg.id || msg.clientMessageId;

            // Date divider check (calculated across visible messages only)
            const prevMsg = visibleMessages[index - 1];
            const showDateDivider =
              !prevMsg || getDateLabel(msg.createdAt) !== getDateLabel(prevMsg.createdAt);

            const unreadBannerNode =
              unreadDivider && unreadDivider.firstUnreadId === msgKey ? (
                <div ref={unreadBannerRef} className="flex items-center gap-3 my-3 px-2 select-none">
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-indigo-500/40 to-indigo-500/40" />
                  <span className="px-3.5 py-1 rounded-full text-[11px] font-semibold tracking-wide bg-indigo-500/15 dark:bg-indigo-500/25 text-indigo-700 dark:text-indigo-200 border border-indigo-500/30 shadow-xs backdrop-blur-sm">
                    {unreadDivider.count === 1 ? '1 Unread Message' : `${unreadDivider.count} Unread Messages`}
                  </span>
                  <div className="flex-1 h-px bg-gradient-to-l from-transparent via-indigo-500/40 to-indigo-500/40" />
                </div>
              ) : null;

            // iMessage GamePigeon Card (Only the current active turn is displayed)
            if (msg.messageType === 'game_turn' || msg.matchId) {
              return (
                <React.Fragment key={msgKey}>
                  {showDateDivider && (
                    <div className="flex items-center justify-center my-4">
                      <span className="px-3 py-1 rounded-full dark:bg-[#18181b] bg-white border dark:border-white/10 border-slate-200 text-[10px] font-semibold tracking-wider uppercase dark:text-slate-400 text-slate-500 shadow-xs">
                        {getDateLabel(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  {unreadBannerNode}

                  <div className={`flex flex-col my-1.5 ${isMe ? 'items-end' : 'items-start'}`}>
                    <GameMessageCard
                      matchId={msg.matchId!}
                      messageId={msg.id}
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
                      {isMe && <StatusTicks status={msg.status} />}
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            if (isCallLog) {
              return (
                <React.Fragment key={msgKey}>
                  {showDateDivider && (
                    <div className="flex items-center justify-center my-4">
                      <span className="px-3 py-1 rounded-full dark:bg-[#18181b] bg-white border dark:border-white/10 border-slate-200 text-[10px] font-semibold tracking-wider uppercase dark:text-slate-400 text-slate-500 shadow-xs">
                        {getDateLabel(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  {unreadBannerNode}

                  <div className={`flex flex-col my-1.5 ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-3 p-3 rounded-2xl dark:bg-[#18181b] bg-white border dark:border-white/10 border-slate-200 shadow-md max-w-[85%] sm:max-w-[75%] transition-all">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isMissed
                            ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                            : isDeclined
                            ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                            : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                        }`}
                      >
                        {isVideoCall ? (
                          <Video className="w-5 h-5" />
                        ) : isMissed ? (
                          <PhoneMissed className="w-5 h-5" />
                        ) : isMe ? (
                          <PhoneOutgoing className="w-5 h-5" />
                        ) : (
                          <PhoneIncoming className="w-5 h-5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold dark:text-white text-slate-900">
                          {isVideoCall ? 'Video Call' : 'Voice Call'}
                        </p>
                        <p className="text-[11px] dark:text-slate-400 text-slate-500 mt-0.5">
                          {isMissed ? (
                            <span className="text-rose-500 font-medium">
                              {isMe ? 'Unanswered' : 'Missed call'}
                            </span>
                          ) : isDeclined ? (
                            <span>Declined</span>
                          ) : (
                            <span>
                              {isMe ? 'Outgoing' : 'Incoming'}
                            </span>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onStartCall(isVideoCall)}
                        title="Call back"
                        className="p-2.5 rounded-xl dark:bg-white/5 dark:hover:bg-indigo-600 dark:text-slate-300 dark:hover:text-white bg-slate-100 hover:bg-indigo-600 text-slate-700 hover:text-white border dark:border-white/10 border-slate-200 transition-all shrink-0 active:scale-95 shadow-sm"
                      >
                        {isVideoCall ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                      </button>
                    </div>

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
                    <span className="px-3 py-1 rounded-full dark:bg-[#18181b] bg-white border dark:border-white/10 border-slate-200 text-[10px] font-semibold tracking-wider uppercase dark:text-slate-400 text-slate-500 shadow-xs">
                      {getDateLabel(msg.createdAt)}
                    </span>
                  </div>
                )}
                {unreadBannerNode}

                <div
                  ref={(el) => {
                    messageRefs.current[msg.id] = el;
                  }}
                  className={`flex flex-col group ${isMe ? 'items-end' : 'items-start'} transition-colors duration-300`}
                >
                  <SwipeableMessage
                    onSwipeReply={() => startReply(msg)}
                    onLongPress={() => setActionSheetMsg(msg)}
                    disabled={Boolean(msg.isDeleted)}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                  {/* Message Bubble (Stitch Architecture) */}
                  <div
                    className={`chatso-bubble ${isMe ? 'chatso-bubble-sent' : 'chatso-bubble-received'} max-w-[85%] sm:max-w-[75%] rounded-2xl text-sm relative transition-all ${
                      isBorderlessMedia
                        ? 'bg-transparent border-transparent shadow-none px-1 py-0.5'
                        : isMe
                          ? 'px-4 py-2.5 sm:px-4 sm:py-3 bg-indigo-600 text-white rounded-br-xs shadow-md shadow-indigo-600/20'
                          : 'px-4 py-2.5 sm:px-4 sm:py-3 shadow-md dark:bg-[#18181b] bg-white border dark:border-white/[0.08] border-slate-200 dark:text-[#fafafa] text-slate-900 rounded-bl-xs'
                    }`}
                  >
                    {/* Reply Quote Banner inside bubble */}
                    {msg.replySnippet && (
                      <div
                        onClick={() => msg.replyToId && jumpToMessage(msg.replyToId)}
                        className={`mb-2 p-2 rounded-xl text-xs cursor-pointer transition-colors ${
                          isBorderlessMedia
                            ? isMe
                              ? 'bg-indigo-600/90 text-white border-l-2 border-white/70 shadow-sm backdrop-blur-md'
                              : 'dark:bg-[#18181b]/90 bg-white/95 border dark:border-white/10 border-slate-200 border-l-2 border-l-indigo-500 dark:text-slate-200 text-slate-800 shadow-sm backdrop-blur-md'
                            : isMe
                              ? 'bg-black/20 border-l-2 border-white/60 text-white/90'
                              : 'dark:bg-white/5 bg-slate-100 border-l-2 border-indigo-500 dark:text-slate-300 text-slate-700'
                        }`}
                      >
                        <span className="font-semibold block text-[11px]">
                          {msg.replySnippet.senderName}
                        </span>
                        <p className="truncate text-[11px] opacity-80">
                          {msg.replySnippet.content}
                        </p>
                      </div>
                    )}

                    {/* Inline Poll Card */}
                    {msg.pollId && (
                      <div className="my-1">
                        <PollCard pollId={msg.pollId} isMe={isMe} />
                      </div>
                    )}

                    {/* Inline Voice Note Player */}
                    {msg.voiceDuration !== undefined && msg.attachmentUrl && (
                      <div className="my-1">
                        <VoiceNotePlayer
                          audioUrl={msg.attachmentUrl}
                          duration={msg.voiceDuration}
                          isMe={isMe}
                        />
                      </div>
                    )}

                    {/* Image Attachment */}
                    {msg.attachmentUrl && isImage && (
                      <div className="mb-2">
                        <div
                          onClick={() => setPreviewImageModal(msg.attachmentUrl || null)}
                          className="cursor-pointer rounded-xl overflow-hidden border dark:border-white/10 border-slate-200 max-h-72"
                        >
                          <img
                            src={msg.attachmentUrl}
                            alt={msg.attachmentName || 'Attachment'}
                            className="w-full h-auto object-cover hover:scale-105 transition-transform"
                          />
                        </div>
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

                    {/* Document / Direct Cloud File Attachment (Stitch Card) */}
                    {msg.attachmentUrl && !isSticker && !isImage && !msg.voiceDuration && (
                      <div className="mb-2">
                        <a
                          href={msg.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          download={msg.attachmentName || true}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                            isMe
                              ? 'bg-black/20 hover:bg-black/30 border-white/15 text-white'
                              : 'dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                          }`}
                        >
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isMe ? 'bg-white/20 text-white' : 'bg-indigo-600/10 text-indigo-600'
                          }`}>
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">
                              {msg.attachmentName || 'Download File'}
                            </p>
                            <p className="text-[10px] opacity-75 tabular-numbers">
                              {(msg.attachmentSize || 0) < 1024 * 1024
                                ? `${((msg.attachmentSize || 0) / 1024).toFixed(1)} KB`
                                : `${((msg.attachmentSize || 0) / (1024 * 1024)).toFixed(1)} MB`}
                            </p>
                          </div>
                          <Download className="w-4 h-4 opacity-80 shrink-0" />
                        </a>
                      </div>
                    )}

                    {/* Text Content with Markdown */}
                    {msg.content && !msg.pollId && !isSticker && (
                      <MarkdownText content={msg.content} />
                    )}

                    {/* WhatsApp + Telegram Floating Glassy Reaction Capsule */}
                    <div
                      className={`absolute -top-9 sm:-top-10 ${
                        isMe ? 'right-0 sm:right-2' : 'left-0 sm:left-2'
                      } hidden md:group-hover:flex items-center gap-1 bg-slate-900/95 dark:bg-[#0f172a]/95 backdrop-blur-2xl border border-white/20 rounded-full px-2.5 py-1.5 shadow-[0_10px_35px_rgba(0,0,0,0.6)] ring-1 ring-white/10 z-30 transition-all animate-in fade-in zoom-in-95 duration-150 whitespace-nowrap`}
                    >
                      {/* Active Quick Reactions */}
                      {activeReactions.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleReaction(msg.id, emoji)}
                          title={`React with ${emoji}`}
                          className="w-7 h-7 rounded-full hover:bg-white/20 hover:scale-130 active:scale-95 transition-all duration-150 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Emoji emoji={emoji} size={20} animated={true} className="w-5 h-5 drop-shadow-sm pointer-events-none" />
                        </button>
                      ))}

                      {/* Plus Button for full reaction picker */}
                      <button
                        type="button"
                        onClick={() => setReactingMessageId(reactingMessageId === msg.id ? null : msg.id)}
                        title="More emojis & reactions"
                        className="w-6 h-6 rounded-full hover:bg-white/20 text-slate-300 hover:text-white transition-all flex items-center justify-center shrink-0 cursor-pointer text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>

                      {/* Divider */}
                      <div className="h-4 w-px bg-white/20 mx-1 shrink-0" />

                      {/* Reply Button */}
                      <button
                        type="button"
                        onClick={() => startReply(msg)}
                        title="Reply to message"
                        className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors shrink-0"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>

                      {/* Bookmark / Vault Button */}
                      <button
                        type="button"
                        onClick={() => handleSaveMessage(msg.id)}
                        title="Save to Personal Vault"
                        className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-amber-400 transition-colors shrink-0"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>

                      {/* Pin Button */}
                      <button
                        type="button"
                        onClick={() => handleTogglePin(msg.id)}
                        title={msg.isPinned ? 'Unpin message' : 'Pin message'}
                        className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-amber-400 transition-colors shrink-0"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit Button for own messages */}
                      {isMe && !msg.isDeleted && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(msg)}
                          title="Edit message"
                          className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-blue-400 transition-colors shrink-0"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Delete Button for own messages */}
                      {isMe && !msg.isDeleted && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          title="Delete message"
                          className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-rose-400 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Anchored Full Reactions Drawer for this message */}
                    {reactingMessageId === msg.id && (
                      <EmojiPickerDrawer
                        variant="popover"
                        isOpen={true}
                        onClose={() => setReactingMessageId(null)}
                        onSelectEmoji={(emoji) => {
                          handleReaction(msg.id, emoji);
                          setReactingMessageId(null);
                        }}
                        title="React to message"
                      />
                    )}
                  </div>
                  </SwipeableMessage>

                  {/* Reaction Badges Display */}
                  {msg.reactions && msg.reactions.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1 px-1">
                      {msg.reactions.map((r) => (
                        <button
                          key={r.emoji}
                          type="button"
                          onClick={() => handleReaction(msg.id, r.emoji)}
                          className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] border transition-all duration-150 ${
                            r.hasReacted
                              ? 'bg-blue-600/25 border-blue-500/50 text-blue-300 font-bold shadow-sm shadow-blue-500/20'
                              : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/25 hover:bg-slate-900'
                          }`}
                        >
                          <Emoji emoji={r.emoji} size={14} animated={true} className="w-3.5 h-3.5" />
                          <span className="font-mono text-[10px] font-semibold">{r.count}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Message Bottom Metadata */}
                  <div
                    className={`flex items-center gap-1.5 text-[10px] mt-1 select-none ${
                      isBorderlessMedia
                        ? `bg-black/45 dark:bg-black/55 backdrop-blur-md text-white/90 px-2 py-0.5 rounded-full shadow-xs ${
                            isMe ? 'mr-1 justify-end' : 'ml-1 justify-start'
                          }`
                        : `dark:text-slate-400 text-slate-500 px-1 ${
                            isMe ? 'mr-1 justify-end' : 'ml-1 justify-start'
                          }`
                    }`}
                  >
                    <span className="font-mono tabular-numbers text-[10px] tracking-tight">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {msg.isSilent && (
                      <span
                        className={`flex items-center gap-0.5 ${
                          isBorderlessMedia ? 'text-white/80' : 'dark:text-slate-400 text-slate-500'
                        }`}
                        title="Sent silently"
                      >
                        <BellOff className="w-3 h-3" />
                      </span>
                    )}
                    {msg.isEdited && <span>(edited)</span>}
                    {msg.isPinned && (
                      <span className="text-amber-500 flex items-center gap-0.5">
                        <Pin className="w-3 h-3" />
                      </span>
                    )}
                    {isMe && (
                      <StatusTicks status={msg.status} size="md" />
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}

        {/* Live Typing Indicator */}
        {isPeerTyping && (
          <div className="flex items-center gap-2 text-xs dark:text-slate-400 text-slate-500 pl-2 animate-pulse">
            <span className="font-medium dark:text-slate-300 text-slate-700">{peer.displayName}</span>
            <span>is typing</span>
            <span className="flex gap-0.5">
              <span className="w-1 h-1 rounded-full bg-slate-400 animate-bounce" />
              <span className="w-1 h-1 rounded-full bg-slate-400 animate-bounce [animation-delay:0.2s]" />
              <span className="w-1 h-1 rounded-full bg-slate-400 animate-bounce [animation-delay:0.4s]" />
            </span>
          </div>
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
              <span className="absolute -top-2 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shadow-md ring-2 dark:ring-[#09090b] ring-white tabular-nums">
                {newMessagesBelowCount > 99 ? '99+' : newMessagesBelowCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Editing Message Banner */}
      {editingMessage && (
        <div className="relative z-10 px-4 py-2.5 dark:bg-[#18181b] bg-slate-100 border-t dark:border-indigo-500/30 border-indigo-200 flex items-center gap-2 text-xs">
          <Edit2 className="w-4 h-4 text-indigo-500 shrink-0" />
          <input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-lg dark:bg-[#121215] bg-white border dark:border-white/10 border-slate-200 dark:text-white text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={handleSaveEdit}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold shadow-sm"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditingMessage(null)}
            className="p-1 dark:text-slate-400 text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* In-Chat Reply Quote Banner */}
      {replyingTo && (
        <div className="relative z-10 mx-3 md:mx-4 mb-1.5 px-3 py-2 rounded-2xl dark:bg-[#18181b]/95 bg-white/95 border dark:border-white/10 border-slate-200/90 shadow-md backdrop-blur-xl flex items-center gap-2.5 text-xs animate-in slide-in-from-bottom-2 duration-150">
          <div className="w-1 self-stretch rounded-full bg-indigo-500 shrink-0" />
          <div className="min-w-0 flex-1 py-0.5">
            <div className="flex items-center gap-1.5">
              <Reply className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="font-bold text-indigo-600 dark:text-indigo-400 truncate">
                {replyingTo.senderId === currentUser?.id ? 'You' : peer.displayName}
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

      {/* Error Message */}
      {errorMessage && (
        <div className="relative z-10 mx-4 mb-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="p-1 hover:text-red-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Cloud Upload Progress Card */}
      {activeUpload && (
        <div className="relative z-10 mx-4 mb-3 p-3 rounded-xl dark:bg-[#18181b] bg-white border dark:border-indigo-500/30 border-indigo-200 shadow-lg flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-500 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold dark:text-white text-slate-900 truncate max-w-[200px]">
                {activeUpload.fileName}
              </span>
              <span className="text-indigo-500 font-mono text-[11px] tabular-numbers font-medium">
                {activeUpload.progress}%
              </span>
            </div>
            <div className="w-full h-1.5 dark:bg-slate-800 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-150"
                style={{ width: `${activeUpload.progress}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              activeUpload.controller?.abort();
              setActiveUpload(null);
            }}
            title="Cancel upload"
            className="p-1.5 rounded-lg dark:hover:bg-white/10 hover:bg-slate-100 dark:text-slate-400 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Voice Recording Control Bar */}
      {isRecordingVoice ? (
        <div className="relative z-20 p-3 border-t dark:border-white/10 border-slate-200 dark:bg-[#121215] bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-rose-500 text-xs font-semibold animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span>Recording voice note... ({recordingSeconds}s)</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelRecording}
              className="px-3 py-1.5 rounded-xl text-xs dark:text-slate-400 text-slate-500 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={stopRecording}
              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-indigo-600/30"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Send Voice</span>
            </button>
          </div>
        </div>
      ) : (
        /* Bottom Composer Region (Floating Dock + Docked Emoji Drawer) */
        <div className="relative z-20 shrink-0">
          {/* Floating Suspended Composer Dock (Stitch Design Specification) */}
          <div
            className={`p-3 md:p-4 ${
              activeWallpaper
                ? 'bg-transparent'
                : 'bg-gradient-to-t dark:from-[#09090b] dark:via-[#09090b]/90 from-[#fbfbfa] via-[#fbfbfa]/95 to-transparent'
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
              isSelfVault={isSelfVault}
              botUnlocks={offlineStore.getBotUnlocks(currentUser?.id || '', currentUser?.botUnlocks)}
            />

            <div className="chatso-input-dock p-2 md:p-2.5 rounded-2xl dark:bg-[#121215]/90 bg-white/95 border dark:border-white/10 border-slate-200/90 shadow-xl backdrop-blur-xl">
              <form onSubmit={handleSend} className="flex items-center gap-2 max-w-4xl mx-auto">
                <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" />

                {/* Telegram/WhatsApp Style Input Dock: [ 😊 | 🎮 | Message... | 🔕 | 📎 ] */}
                <div className="flex-1 flex items-center bg-slate-100/90 dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-2xl px-2.5 py-1.5 focus-within:ring-1 focus-within:ring-indigo-500 transition-all shadow-xs min-w-0">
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

                {/* Silent Send Active Pill inside input */}
                {isSilent && (
                  <button
                    type="button"
                    onClick={() => setIsSilent(false)}
                    title="Silent mode active (click to turn off)"
                    className="mx-1 px-1.5 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 text-[10px] font-semibold flex items-center gap-1 shrink-0"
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
                  onChange={handleInputChange}
                  disabled={!isOnline}
                  placeholder={
                    !isOnline
                      ? 'Offline'
                      : isSelfVault
                      ? 'Note to self, paste code...'
                      : isSilent
                      ? `Silent message to @${peer.username}...`
                      : `Message @${peer.username}...`
                  }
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
                        ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/15'
                        : 'text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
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
                          <div>Decision Poll</div>
                          <div className="text-[10px] text-slate-400">Create interactive poll</div>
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
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isSilent ? 'bg-indigo-500 text-white' : 'bg-amber-500/20 text-amber-400'}`}>
                          {isSilent ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                        </div>
                        <div>
                          <div>{isSilent ? 'Disable Silent Send' : 'Silent Send'}</div>
                          <div className="text-[10px] text-slate-400">{isSilent ? 'Sound alert active' : 'No sound on recipient'}</div>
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
                  className={`w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-600/30 transition-all ${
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
                  className={`w-10 h-10 rounded-full bg-slate-100 dark:bg-[#18181b] hover:bg-indigo-50 dark:hover:bg-indigo-600/20 text-slate-600 dark:text-slate-300 hover:text-indigo-600 border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0 transition-all ${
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

      {/* Context Drawer Panel (Contact Info & Shared Media) */}
      <ContextDrawer
        conversationId={conversationId}
        peer={peer}
        isSelfVault={isSelfVault}
        isOpen={isContextDrawerOpen}
        initialTab={contextDrawerTab}
        onClose={() => setIsContextDrawerOpen(false)}
        onJumpToMessage={jumpToMessage}
        onStartCall={!isSelfVault ? onStartCall : undefined}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenWallpaper={() => setIsWallpaperModalOpen(true)}
        onPreviewImage={(url) => setPreviewImageModal(url)}
      />

      {/* Create Poll Modal */}
      <CreatePollModal
        isOpen={isPollModalOpen}
        onClose={() => setIsPollModalOpen(false)}
        conversationId={conversationId}
      />

      {/* GamePigeon Mini-Game Modal */}
      <GameModal
        matchId={activeGameMatchId}
        currentUserId={currentUser?.id || ''}
        onClose={() => setActiveGameMatchId(null)}
        onSwitchMatch={(newId) => setActiveGameMatchId(newId)}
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
              : peer.displayName
            : undefined
        }
        reactions={activeReactions}
        onReact={(emoji) => {
          if (actionSheetMsg) {
            void handleReaction(actionSheetMsg.id, emoji);
          }
        }}
        onOpenMoreEmojis={() => {
          if (actionSheetMsg) {
            setReactingMessageId(actionSheetMsg.id);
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
        onBookmark={
          actionSheetMsg && !actionSheetMsg.isDeleted
            ? () => void handleSaveMessage(actionSheetMsg.id)
            : undefined
        }
        onPin={
          actionSheetMsg && !actionSheetMsg.isDeleted && conversationId
            ? () => void handleTogglePin(actionSheetMsg.id)
            : undefined
        }
        isPinned={Boolean(
          actionSheetMsg?.isPinned || (pinnedMessageId && actionSheetMsg?.id === pinnedMessageId)
        )}
        onEdit={
          actionSheetMsg &&
          actionSheetMsg.senderId === currentUser?.id &&
          !actionSheetMsg.isDeleted &&
          !actionSheetMsg.pollId &&
          !isStickerMessage(actionSheetMsg)
            ? () => handleStartEdit(actionSheetMsg)
            : undefined
        }
        onDelete={
          actionSheetMsg && actionSheetMsg.senderId === currentUser?.id && !actionSheetMsg.isDeleted
            ? () => void handleDeleteMessage(actionSheetMsg.id)
            : undefined
        }
      />

      {/* Wallpaper Settings Modal */}
      <WallpaperModal
        isOpen={isWallpaperModalOpen}
        onClose={() => setIsWallpaperModalOpen(false)}
        chatKey={peer.id}
        chatName={peer.displayName || peer.username}
      />

      {/* Image Zoom Modal */}
      {previewImageModal && (
        <div
          onClick={() => setPreviewImageModal(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img
              src={previewImageModal}
              alt="Preview"
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
            <a
              href={previewImageModal}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="absolute top-4 right-4 p-2.5 rounded-xl dark:bg-slate-900/80 bg-white hover:bg-slate-100 text-slate-900 dark:text-white border dark:border-white/10 border-slate-200 shadow-lg flex items-center gap-1.5 text-xs font-semibold"
            >
              <ExternalLink className="w-4 h-4" />
              Open Original
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
