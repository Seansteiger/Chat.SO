import { useState, useRef, useEffect, useCallback } from 'react';
import { convex, api as convexApi } from '../convex.js';
import { api } from '../services/api.js';

export interface CircleCallParticipant {
  userId: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  displayRole?: string | null;
  isMuted: boolean;
  isCameraOff: boolean;
  joinedAt: number;
}

export interface ActiveCircleCall {
  id: string;
  circleId: string;
  startedById: string;
  isVideo: boolean;
  status: string;
  startedAt: number;
  participants: CircleCallParticipant[];
}

interface CircleCallSignal {
  _id: string;
  callId: string;
  fromUserId: string;
  toUserId: string;
  type: 'offer' | 'answer' | 'ice_candidate';
  payload: string;
  createdAt: number;
}

const FALLBACK_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useCircleCall(circleId: string | null, currentUserId?: string) {
  const [activeCall, setActiveCall] = useState<ActiveCircleCall | null>(null);
  const [isJoined, setIsJoined] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(true);
  const [callDuration, setCallDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const processedSignalIdsRef = useRef<Set<string>>(new Set());
  const lastSignalTsRef = useRef<number>(0);
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamsMapRef = useRef<Map<string, MediaStream>>(new Map());
  const isJoinedRef = useRef<boolean>(false);
  const activeCallIdRef = useRef<string | null>(null);
  const iceConfigRef = useRef<RTCConfiguration | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const pollingInFlightRef = useRef<boolean>(false);

  const circleCallsApi = (convexApi as any).circleCalls;

  const getIceConfig = useCallback(async (): Promise<RTCConfiguration> => {
    if (iceConfigRef.current) return iceConfigRef.current;
    try {
      const res = await api.getIceServers();
      if (res?.iceServers && res.iceServers.length > 0) {
        iceConfigRef.current = { iceServers: res.iceServers as RTCIceServer[] };
        return iceConfigRef.current;
      }
    } catch (err) {
      console.warn('[CircleCall] Using fallback Google STUN:', err);
    }
    return FALLBACK_ICE_CONFIG;
  }, []);

  const syncRemoteStreamsState = useCallback(() => {
    const next: Record<string, MediaStream> = {};
    remoteStreamsMapRef.current.forEach((stream, peerId) => {
      next[peerId] = stream;
    });
    setRemoteStreams(next);
  }, []);

  const cleanupPeerResources = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    pcsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {}
    });
    pcsRef.current.clear();
    pendingIceRef.current.clear();
    processedSignalIdsRef.current.clear();
    remoteStreamsMapRef.current.clear();
    lastSignalTsRef.current = 0;
    pollingInFlightRef.current = false;

    setLocalStream(null);
    setRemoteStreams({});
  }, []);

  const setupLocalMedia = useCallback(async (video: boolean): Promise<{ stream: MediaStream; hasVideo: boolean }> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: video ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } : false,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return { stream, hasVideo: stream.getVideoTracks().length > 0 };
    } catch (err) {
      console.warn('[CircleCall] Camera/mic access fallback:', err);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = stream;
        setLocalStream(stream);
        return { stream, hasVideo: false };
      } catch (audioErr) {
        console.warn('[CircleCall] Microphone unavailable, using silent audio fallback:', audioErr);
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const ctx: AudioContext = new AudioContextClass();
          audioContextRef.current = ctx;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          gain.gain.value = 0;
          const dst = ctx.createMediaStreamDestination();
          osc.connect(gain);
          gain.connect(dst);
          osc.start();
          const dummyStream = dst.stream;
          localStreamRef.current = dummyStream;
          setLocalStream(dummyStream);
          return { stream: dummyStream, hasVideo: false };
        }
        throw audioErr;
      }
    }
  }, []);

  const leaveCall = useCallback(async () => {
    const callIdToLeave = activeCallIdRef.current || activeCall?.id || null;
    isJoinedRef.current = false;
    activeCallIdRef.current = null;
    setIsJoined(false);
    setIsConnecting(false);
    setCallDuration(0);
    setIsAudioMuted(false);
    setIsVideoOff(true);

    cleanupPeerResources();

    if (callIdToLeave && currentUserId && circleCallsApi?.leaveCircleCall) {
      try {
        await (convex as any).mutation(circleCallsApi.leaveCircleCall, {
          callId: callIdToLeave as any,
          userId: currentUserId as any,
        });
      } catch (err) {
        console.warn('[CircleCall] leaveCircleCall error:', err);
      }
    }
  }, [activeCall?.id, circleCallsApi?.leaveCircleCall, cleanupPeerResources, currentUserId]);

  // Always watch active circle call so CircleChat immediately sees ongoing calls
  useEffect(() => {
    if (!circleId || !circleCallsApi?.getActiveCircleCall) {
      setActiveCall(null);
      return;
    }

    let unsub: (() => void) | null = null;
    try {
      const watch = (convex as any).watchQuery(circleCallsApi.getActiveCircleCall, {
        circleId: circleId as any,
      });

      const initial = watch.localQueryResult?.();
      if (initial !== undefined) {
        setActiveCall(initial || null);
      }

      unsub = watch.onUpdate(() => {
        const res = watch.localQueryResult();
        setActiveCall(res || null);
      });
    } catch (err) {
      console.warn('[CircleCall] watchQuery getActiveCircleCall error:', err);
    }

    return () => {
      if (unsub) unsub();
    };
  }, [circleId, circleCallsApi?.getActiveCircleCall]);

  // Leave call cleanly if circleId changes while joined, or on unmount / beforeunload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isJoinedRef.current && activeCallIdRef.current && currentUserId && circleCallsApi?.leaveCircleCall) {
        try {
          void (convex as any).mutation(circleCallsApi.leaveCircleCall, {
            callId: activeCallIdRef.current as any,
            userId: currentUserId as any,
          });
        } catch {}
      }
      cleanupPeerResources();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (isJoinedRef.current) {
        void leaveCall();
      }
    };
  }, [circleId, currentUserId, circleCallsApi?.leaveCircleCall, cleanupPeerResources, leaveCall]);

  // Live duration timer while joined
  useEffect(() => {
    if (!isJoined) {
      setCallDuration(0);
      return;
    }

    const startedMs = Date.now();
    setCallDuration(0);
    const timer = window.setInterval(() => {
      setCallDuration(Math.floor((Date.now() - startedMs) / 1000));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isJoined]);

  const flushPendingIce = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(peerId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.delete(peerId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn('[CircleCall] Failed to add queued ICE candidate:', err);
      }
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    async (peerId: string, callId: string): Promise<RTCPeerConnection> => {
      const existing = pcsRef.current.get(peerId);
      if (existing) return existing;

      const iceConfig = await getIceConfig();
      const pc = new RTCPeerConnection(iceConfig);
      pcsRef.current.set(peerId, pc);

      // Attach all local tracks
      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }

      // Prepare remote MediaStream container
      const remoteStream = remoteStreamsMapRef.current.get(peerId) || new MediaStream();
      remoteStreamsMapRef.current.set(peerId, remoteStream);

      pc.ontrack = (event) => {
        const targetStream = remoteStreamsMapRef.current.get(peerId) || new MediaStream();
        const incomingTracks =
          event.streams && event.streams[0] ? event.streams[0].getTracks() : [event.track];
        incomingTracks.forEach((track) => {
          const alreadyHas = targetStream.getTracks().some((t) => t.id === track.id);
          if (!alreadyHas) {
            targetStream.addTrack(track);
          }
        });
        // Clone MediaStream reference so React updates <video>/<audio> srcObject
        remoteStreamsMapRef.current.set(peerId, new MediaStream(targetStream.getTracks()));
        syncRemoteStreamsState();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && currentUserId && circleCallsApi?.sendCircleSignal) {
          void (convex as any)
            .mutation(circleCallsApi.sendCircleSignal, {
              callId: callId as any,
              fromUserId: currentUserId as any,
              toUserId: peerId as any,
              type: 'ice_candidate',
              payload: JSON.stringify(event.candidate.toJSON()),
            })
            .catch((err: unknown) => {
              console.warn('[CircleCall] ICE signal send failed:', err);
            });
        }
      };

      return pc;
    },
    [circleCallsApi?.sendCircleSignal, currentUserId, getIceConfig, syncRemoteStreamsState]
  );

  // Sync peer connections whenever activeCall.participants changes while joined
  useEffect(() => {
    if (!isJoined || !activeCall?.id || !currentUserId) return;

    const callId = activeCall.id;
    activeCallIdRef.current = callId;
    const otherParticipants = (activeCall.participants || []).filter(
      (p) => p.userId !== currentUserId
    );
    const activePeerIds = new Set(otherParticipants.map((p) => p.userId));

    // Prune departed peers
    let removedAny = false;
    Array.from(pcsRef.current.keys()).forEach((peerId) => {
      if (!activePeerIds.has(peerId)) {
        const pc = pcsRef.current.get(peerId);
        try {
          pc?.close();
        } catch {}
        pcsRef.current.delete(peerId);
        pendingIceRef.current.delete(peerId);
        remoteStreamsMapRef.current.delete(peerId);
        removedAny = true;
      }
    });
    if (removedAny) {
      syncRemoteStreamsState();
    }

    // Connect to new peers using deterministic glare-free initiation
    otherParticipants.forEach((participant) => {
      const peerId = participant.userId;
      if (!pcsRef.current.has(peerId)) {
        void (async () => {
          try {
            const pc = await getOrCreatePeerConnection(peerId, callId);
            if (!isJoinedRef.current || activeCallIdRef.current !== callId) return;

            if (currentUserId > peerId && pc.signalingState === 'stable') {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              if (circleCallsApi?.sendCircleSignal) {
                await (convex as any).mutation(circleCallsApi.sendCircleSignal, {
                  callId: callId as any,
                  fromUserId: currentUserId as any,
                  toUserId: peerId as any,
                  type: 'offer',
                  payload: JSON.stringify(offer),
                });
              }
            }
          } catch (err) {
            console.warn('[CircleCall] Failed to initialize peer connection:', err);
          }
        })();
      }
    });
  }, [
    isJoined,
    activeCall?.id,
    activeCall?.participants,
    currentUserId,
    circleCallsApi?.sendCircleSignal,
    getOrCreatePeerConnection,
    syncRemoteStreamsState,
  ]);

  // Poll signaling messages every 250ms while joined
  useEffect(() => {
    const callId = activeCall?.id || activeCallIdRef.current;
    if (!isJoined || !callId || !currentUserId || !circleCallsApi?.getCircleCallSignals) {
      return;
    }

    let cancelled = false;

    const pollSignals = async () => {
      if (cancelled || pollingInFlightRef.current || !isJoinedRef.current) return;
      pollingInFlightRef.current = true;

      try {
        const afterTs = lastSignalTsRef.current > 0 ? Math.max(0, lastSignalTsRef.current - 1) : 0;
        const signals: CircleCallSignal[] = await (convex as any).query(
          circleCallsApi.getCircleCallSignals,
          {
            callId: callId as any,
            userId: currentUserId as any,
            afterTimestamp: afterTs,
          }
        );

        if (!Array.isArray(signals) || cancelled || !isJoinedRef.current) return;

        for (const sig of signals) {
          if (processedSignalIdsRef.current.has(sig._id)) continue;
          processedSignalIdsRef.current.add(sig._id);
          if (sig.createdAt && sig.createdAt > lastSignalTsRef.current) {
            lastSignalTsRef.current = sig.createdAt;
          }

          let parsed: any;
          try {
            parsed = JSON.parse(sig.payload);
          } catch {
            continue;
          }

          if (sig.type === 'offer') {
            try {
              const pc = await getOrCreatePeerConnection(sig.fromUserId, callId);
              await pc.setRemoteDescription(new RTCSessionDescription(parsed));
              await flushPendingIce(sig.fromUserId, pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              if (circleCallsApi?.sendCircleSignal) {
                await (convex as any).mutation(circleCallsApi.sendCircleSignal, {
                  callId: callId as any,
                  fromUserId: currentUserId as any,
                  toUserId: sig.fromUserId as any,
                  type: 'answer',
                  payload: JSON.stringify(answer),
                });
              }
            } catch (err) {
              console.warn('[CircleCall] Error handling offer:', err);
            }
          } else if (sig.type === 'answer') {
            const pc = pcsRef.current.get(sig.fromUserId);
            if (pc) {
              try {
                await pc.setRemoteDescription(new RTCSessionDescription(parsed));
                await flushPendingIce(sig.fromUserId, pc);
              } catch (err) {
                console.warn('[CircleCall] Error handling answer:', err);
              }
            }
          } else if (sig.type === 'ice_candidate') {
            const pc = pcsRef.current.get(sig.fromUserId);
            if (pc && pc.remoteDescription && pc.remoteDescription.type) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(parsed));
              } catch (err) {
                console.warn('[CircleCall] Error adding ICE candidate:', err);
              }
            } else {
              const existingQueue = pendingIceRef.current.get(sig.fromUserId) || [];
              existingQueue.push(parsed);
              pendingIceRef.current.set(sig.fromUserId, existingQueue);
            }
          }
        }
      } catch (err) {
        console.warn('[CircleCall] Signal polling error:', err);
      } finally {
        pollingInFlightRef.current = false;
      }
    };

    void pollSignals();
    const interval = window.setInterval(() => {
      void pollSignals();
    }, 250);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    isJoined,
    activeCall?.id,
    currentUserId,
    circleCallsApi?.getCircleCallSignals,
    circleCallsApi?.sendCircleSignal,
    flushPendingIce,
    getOrCreatePeerConnection,
  ]);

  const startCall = useCallback(
    async (isVideo: boolean) => {
      if (!circleId || !currentUserId || isJoinedRef.current || isConnecting) return;
      if (!circleCallsApi?.startCircleCall) {
        setError('Group calling backend is not available yet.');
        return;
      }

      setError(null);
      setIsConnecting(true);

      try {
        const { hasVideo } = await setupLocalMedia(isVideo);
        const res = await (convex as any).mutation(circleCallsApi.startCircleCall, {
          circleId: circleId as any,
          userId: currentUserId as any,
          isVideo,
        });

        const callId = res?.callId;
        if (!callId) {
          throw new Error('Failed to start circle call');
        }

        processedSignalIdsRef.current.clear();
        lastSignalTsRef.current = 0;
        pendingIceRef.current.clear();
        activeCallIdRef.current = callId;
        isJoinedRef.current = true;

        setIsJoined(true);
        setIsAudioMuted(false);
        const cameraOff = !hasVideo;
        setIsVideoOff(cameraOff);

        if (isVideo && cameraOff && circleCallsApi?.updateParticipantMedia) {
          void (convex as any)
            .mutation(circleCallsApi.updateParticipantMedia, {
              callId: callId as any,
              userId: currentUserId as any,
              isCameraOff: true,
            })
            .catch(() => {});
        }
      } catch (err: any) {
        console.error('[CircleCall] startCall failed:', err);
        setError(err?.message || 'Unable to start circle call');
        cleanupPeerResources();
        isJoinedRef.current = false;
        activeCallIdRef.current = null;
        setIsJoined(false);
      } finally {
        setIsConnecting(false);
      }
    },
    [
      circleId,
      currentUserId,
      isConnecting,
      circleCallsApi?.startCircleCall,
      circleCallsApi?.updateParticipantMedia,
      setupLocalMedia,
      cleanupPeerResources,
    ]
  );

  const joinCall = useCallback(
    async (isVideo: boolean) => {
      const targetCallId = activeCall?.id;
      if (!targetCallId || !currentUserId || isJoinedRef.current || isConnecting) return;
      if (!circleCallsApi?.joinCircleCall) {
        setError('Group calling backend is not available yet.');
        return;
      }

      setError(null);
      setIsConnecting(true);

      try {
        const { hasVideo } = await setupLocalMedia(isVideo);
        await (convex as any).mutation(circleCallsApi.joinCircleCall, {
          callId: targetCallId as any,
          userId: currentUserId as any,
          isVideo,
        });

        processedSignalIdsRef.current.clear();
        lastSignalTsRef.current = 0;
        pendingIceRef.current.clear();
        activeCallIdRef.current = targetCallId;
        isJoinedRef.current = true;

        setIsJoined(true);
        setIsAudioMuted(false);
        const cameraOff = !hasVideo;
        setIsVideoOff(cameraOff);

        if (isVideo && cameraOff && circleCallsApi?.updateParticipantMedia) {
          void (convex as any)
            .mutation(circleCallsApi.updateParticipantMedia, {
              callId: targetCallId as any,
              userId: currentUserId as any,
              isCameraOff: true,
            })
            .catch(() => {});
        }
      } catch (err: any) {
        console.error('[CircleCall] joinCall failed:', err);
        setError(err?.message || 'Unable to join circle call');
        cleanupPeerResources();
        isJoinedRef.current = false;
        activeCallIdRef.current = null;
        setIsJoined(false);
      } finally {
        setIsConnecting(false);
      }
    },
    [
      activeCall?.id,
      currentUserId,
      isConnecting,
      circleCallsApi?.joinCircleCall,
      circleCallsApi?.updateParticipantMedia,
      setupLocalMedia,
      cleanupPeerResources,
    ]
  );

  const toggleAudio = useCallback(() => {
    const stream = localStreamRef.current;
    let nextMuted = !isAudioMuted;
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        nextMuted = !audioTrack.enabled;
      }
    }
    setIsAudioMuted(nextMuted);

    const callId = activeCallIdRef.current || activeCall?.id;
    if (callId && currentUserId && circleCallsApi?.updateParticipantMedia) {
      void (convex as any)
        .mutation(circleCallsApi.updateParticipantMedia, {
          callId: callId as any,
          userId: currentUserId as any,
          isMuted: nextMuted,
        })
        .catch(() => {});
    }
  }, [activeCall?.id, circleCallsApi?.updateParticipantMedia, currentUserId, isAudioMuted]);

  const toggleVideo = useCallback(async () => {
    const callId = activeCallIdRef.current || activeCall?.id;
    const stream = localStreamRef.current;
    const existingVideoTrack = stream?.getVideoTracks()[0];

    if (existingVideoTrack && existingVideoTrack.readyState === 'live') {
      existingVideoTrack.enabled = !existingVideoTrack.enabled;
      const nextOff = !existingVideoTrack.enabled;
      setIsVideoOff(nextOff);

      if (callId && currentUserId && circleCallsApi?.updateParticipantMedia) {
        void (convex as any)
          .mutation(circleCallsApi.updateParticipantMedia, {
            callId: callId as any,
            userId: currentUserId as any,
            isCameraOff: nextOff,
          })
          .catch(() => {});
      }
      return;
    }

    // Voice-only call or no video track yet: acquire camera track and renegotiate
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      });
      const newVideoTrack = camStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      const combinedTracks = [
        ...(localStreamRef.current ? localStreamRef.current.getAudioTracks() : []),
        newVideoTrack,
      ];
      const updatedStream = new MediaStream(combinedTracks);
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);
      setIsVideoOff(false);

      if (callId && currentUserId) {
        const entries = Array.from(pcsRef.current.entries());
        await Promise.all(
          entries.map(async ([peerId, pc]) => {
            try {
              const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
              if (videoSender) {
                await videoSender.replaceTrack(newVideoTrack);
              } else {
                pc.addTrack(newVideoTrack, updatedStream);
              }

              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              if (circleCallsApi?.sendCircleSignal) {
                await (convex as any).mutation(circleCallsApi.sendCircleSignal, {
                  callId: callId as any,
                  fromUserId: currentUserId as any,
                  toUserId: peerId as any,
                  type: 'offer',
                  payload: JSON.stringify(offer),
                });
              }
            } catch (err) {
              console.warn('[CircleCall] Failed to add/renegotiate video track:', err);
            }
          })
        );

        if (circleCallsApi?.updateParticipantMedia) {
          void (convex as any)
            .mutation(circleCallsApi.updateParticipantMedia, {
              callId: callId as any,
              userId: currentUserId as any,
              isCameraOff: false,
            })
            .catch(() => {});
        }
      }
    } catch (err) {
      console.warn('[CircleCall] Unable to turn on camera:', err);
      setError('Camera unavailable or permission denied.');
    }
  }, [
    activeCall?.id,
    circleCallsApi?.sendCircleSignal,
    circleCallsApi?.updateParticipantMedia,
    currentUserId,
  ]);

  return {
    activeCall,
    isJoined,
    isConnecting,
    localStream,
    remoteStreams,
    isAudioMuted,
    isVideoOff,
    callDuration,
    error,
    startCall,
    joinCall,
    leaveCall,
    toggleAudio,
    toggleVideo,
  };
}
