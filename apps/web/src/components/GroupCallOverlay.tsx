import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Minimize2,
  Maximize2,
  Users,
} from 'lucide-react';
import type { ActiveCircleCall, CircleCallParticipant } from '../hooks/useCircleCall.js';

interface GroupCallOverlayProps {
  circleName: string;
  activeCall: ActiveCircleCall | null;
  isJoined: boolean;
  currentUserId: string;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  isAudioMuted: boolean;
  isVideoOff: boolean;
  callDuration: number;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onLeaveCall: () => void;
}

const formatDuration = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const RemoteAudioTrack: React.FC<{ stream?: MediaStream }> = ({ stream }) => {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [stream]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
};

interface ParticipantTileProps {
  participant: CircleCallParticipant;
  isSelf: boolean;
  stream: MediaStream | null;
  isMuted: boolean;
  isCameraOff: boolean;
}

const ParticipantTile: React.FC<ParticipantTileProps> = ({
  participant,
  isSelf,
  stream,
  isMuted,
  isCameraOff,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  const hasLiveVideo =
    !isCameraOff &&
    Boolean(stream && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled));

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && hasLiveVideo) {
      el.srcObject = stream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [stream, hasLiveVideo]);

  const badgeLabel = `${participant.displayName}${
    participant.displayRole ? ` (${participant.displayRole})` : ''
  }${isSelf ? ' (You)' : ''}`;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-slate-900/90 border border-white/10 shadow-xl aspect-video sm:aspect-[4/3] flex items-center justify-center group">
      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={true}
          className={`w-full h-full object-cover ${isSelf ? 'scale-x-[-1]' : ''}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-4">
          <div className="relative">
            {participant.avatarUrl ? (
              <img
                src={participant.avatarUrl}
                alt={participant.displayName}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover ring-2 ring-purple-500/40 shadow-lg shadow-purple-500/10"
              />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-tr from-purple-600 via-indigo-600 to-violet-500 flex items-center justify-center text-2xl sm:text-3xl font-bold text-white ring-2 ring-purple-400/40 shadow-lg shadow-purple-500/20">
                {participant.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            {!isMuted && (
              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-slate-900" />
            )}
          </div>
        </div>
      )}

      {/* Top-right Muted Badge */}
      {isMuted && (
        <div
          title="Muted"
          className="absolute top-3 right-3 w-7 h-7 rounded-full bg-rose-500/90 text-white flex items-center justify-center shadow-md backdrop-blur-sm"
        >
          <MicOff className="w-3.5 h-3.5" />
        </div>
      )}

      {/* Bottom-left Frosted Name + Role Badge */}
      <div className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md border border-white/10 text-xs font-medium text-white truncate">
        {badgeLabel}
      </div>
    </div>
  );
};

export const GroupCallOverlay: React.FC<GroupCallOverlayProps> = ({
  circleName,
  activeCall,
  isJoined,
  currentUserId,
  localStream,
  remoteStreams,
  isAudioMuted,
  isVideoOff,
  callDuration,
  onToggleAudio,
  onToggleVideo,
  onLeaveCall,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    if (!isJoined) {
      setIsMinimized(false);
    }
  }, [isJoined]);

  if (!isJoined || !activeCall) return null;

  const participants = activeCall.participants || [];
  const remoteParticipants = participants.filter((p) => p.userId !== currentUserId);
  const count = participants.length;

  const gridClass =
    count <= 1
      ? 'grid-cols-1 max-w-md mx-auto w-full'
      : count === 2
      ? 'grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto w-full'
      : count <= 4
      ? 'grid-cols-2 max-w-4xl mx-auto w-full'
      : 'grid-cols-2 md:grid-cols-3 max-w-5xl mx-auto w-full';

  return (
    <>
      {/* Always keep remote audio elements mounted even when minimized */}
      {remoteParticipants.map((p) => (
        <RemoteAudioTrack key={`audio-${p.userId}`} stream={remoteStreams[p.userId]} />
      ))}

      {isMinimized ? (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#090d16]/90 backdrop-blur-xl border border-white/15 text-white shadow-2xl animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate max-w-[140px]">{circleName}</div>
              <div className="flex items-center gap-2 text-[11px] text-slate-300 font-mono tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3 text-purple-400" />
                  {count}
                </span>
                <span>•</span>
                <span>{formatDuration(callDuration)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pl-1 border-l border-white/10">
            <button
              type="button"
              onClick={onToggleAudio}
              title={isAudioMuted ? 'Unmute' : 'Mute'}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                isAudioMuted
                  ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {isAudioMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              title="Expand call"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onLeaveCall}
              title="Leave call"
              className="w-8 h-8 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition-colors shadow-md shadow-rose-600/30"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#090d16]/95 backdrop-blur-xl text-white animate-in fade-in duration-150">
          {/* Top Bar */}
          <div className="h-16 px-4 sm:px-6 border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                  {circleName}
                </h3>
                <p className="text-xs text-slate-400">
                  {activeCall.isVideo ? 'Group Video Call' : 'Group Voice Call'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-xs font-medium text-slate-200">
                <Users className="w-3.5 h-3.5 text-purple-400" />
                <span>{count}</span>
              </span>

              <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono tabular-nums text-slate-200">
                {formatDuration(callDuration)}
              </span>

              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                title="Minimize to chat"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 hover:text-white transition-colors"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Adaptive Participant Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex items-center justify-center">
            <div className={`grid gap-4 ${gridClass}`}>
              {participants.map((p) => {
                const isSelf = p.userId === currentUserId;
                return (
                  <ParticipantTile
                    key={p.userId}
                    participant={p}
                    isSelf={isSelf}
                    stream={isSelf ? localStream : remoteStreams[p.userId] || null}
                    isMuted={isSelf ? isAudioMuted : p.isMuted}
                    isCameraOff={isSelf ? isVideoOff : p.isCameraOff}
                  />
                );
              })}
            </div>
          </div>

          {/* Bottom Control Dock */}
          <div className="pb-6 pt-3 px-4 flex items-center justify-center shrink-0">
            <div className="flex items-center gap-4 px-5 py-3 rounded-full bg-white/[0.07] border border-white/10 backdrop-blur-xl shadow-2xl">
              <button
                type="button"
                onClick={onToggleAudio}
                title={isAudioMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                  isAudioMuted
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {isAudioMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={onToggleVideo}
                title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                  isVideoOff
                    ? 'bg-white/10 text-slate-300 border border-white/15 hover:bg-white/20'
                    : 'bg-purple-600 text-white hover:bg-purple-500 shadow-lg shadow-purple-600/30'
                }`}
              >
                {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={onLeaveCall}
                title="Leave call"
                className="w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition-all active:scale-95 shadow-lg shadow-rose-600/40"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
