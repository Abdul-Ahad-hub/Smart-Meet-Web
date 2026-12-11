'use client';

import { useEffect, useState, useRef, useMemo, useCallback, memo, Suspense } from 'react';
import {
  StreamCall,
  useStreamVideoClient,
  useCallStateHooks,
  ParticipantView,
  ParticipantsAudio,
  useCall,
  Call,
  hasAudio,
  hasVideo,
  hasScreenShare,
  type StreamVideoParticipant,
} from '@stream-io/video-react-sdk';

import {
  Channel,
  Window,
  MessageList,
  MessageInput,
  useChatContext,
} from 'stream-chat-react';

import {
  Video,
  Mic,
  MicOff,
  VideoOff,
  PhoneOff,
  Users,
  Clock,
  Loader2,
  Monitor,
  MonitorOff,
  MessageSquare,
  X,
  Maximize2,
  Minimize2,
  User,
  ScreenShare,
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
  Activity,
} from 'lucide-react';

import StreamVideoWrapper, { useMeetingData } from './stream';
import { useRouter, useSearchParams } from 'next/navigation';
import useFaceMesh from '@/mediapipe/FaceMesh';
import useDeepProcess from '@/mediapipe/DeepProcess';
import { API_PREFIX } from '@/constants/api';

function MeetingPage() {
  const searchParams = useSearchParams();
  const userId = searchParams.get('userId') || '';
  const meetingId = searchParams.get('meetingId') || '';

  if (!userId || !meetingId) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0B1613]">
        <div className="text-center">
          <div className="w-16 h-16 bg-[#11221E] border border-[#1D352E] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Loader2 className="w-8 h-8 text-[#00EB79] animate-spin" />
          </div>
          <p className="text-lg font-semibold text-white mb-1">Preparing meeting...</p>
          <p className="text-sm text-[#92B5AC]">Validating session parameters</p>
        </div>
      </div>
    );
  }

  return (
    <StreamVideoWrapper userId={userId} meetingId={meetingId}>
      <MeetingRoom callId={meetingId} meetingId={meetingId} />
    </StreamVideoWrapper>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-[#0B1613]">
          <div className="text-center">
            <div className="w-16 h-16 bg-[#11221E] border border-[#1D352E] rounded-2xl flex items-center justify-center mx-auto mb-5">
              <Loader2 className="w-8 h-8 text-[#00EB79] animate-spin" />
            </div>
            <p className="text-lg font-semibold text-white">Loading...</p>
          </div>
        </div>
      }
    >
      <MeetingPage />
    </Suspense>
  );
}

// ─── Clock Helper ─────────────────────────────────────────────────────────────

function formatDurationClock(s: number) {
  const safe = Math.max(0, Math.floor(s));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function MeetingClock({
  meetingTotalDuration,
  meetingStartTime,
  onWarningThreshold,
  onExpired,
}: {
  meetingTotalDuration: number;
  meetingStartTime: number;
  onWarningThreshold: (remainingSeconds: number) => void;
  onExpired: () => void;
}) {
  const [elapsedTick, setElapsedTick] = useState(0);
  const warningTriggeredRef = useRef(false);
  const expiredTriggeredRef = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setElapsedTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const elapsedFromStart = meetingStartTime
    ? Math.max(0, Math.floor((Date.now() - meetingStartTime) / 1000))
    : elapsedTick;

  const remainingSeconds = meetingTotalDuration
    ? Math.max(0, meetingTotalDuration - elapsedFromStart)
    : null;

  useEffect(() => {
    if (!meetingTotalDuration || !meetingStartTime || remainingSeconds === null) return;
    if (remainingSeconds <= 60 && remainingSeconds > 0 && !warningTriggeredRef.current) {
      warningTriggeredRef.current = true;
      onWarningThreshold(remainingSeconds);
    }
    if (remainingSeconds <= 0 && !expiredTriggeredRef.current) {
      expiredTriggeredRef.current = true;
      onExpired();
    }
  }, [
    remainingSeconds,
    meetingTotalDuration,
    meetingStartTime,
    onWarningThreshold,
    onExpired,
  ]);

  return (
    <div className="flex items-center gap-2 bg-[#162E28] px-3 py-1.5 rounded-xl border border-[#1D352E]">
      <Clock size={14} className="text-[#00EB79]" />
      <span className="font-medium text-white tabular-nums">
        {formatDurationClock(elapsedTick)}
      </span>
      {remainingSeconds !== null && (
        <span
          className={`text-[11px] font-medium tabular-nums ${
            remainingSeconds <= 60 ? 'text-rose-400' : 'text-[#92B5AC]'
          }`}
        >
          (-{formatDurationClock(remainingSeconds)})
        </span>
      )}
    </div>
  );
}

// ─── Memoized Participant Tile ────────────────────────────────────────────────

const ParticipantTile = memo(function ParticipantTile({
  participant,
  isVideoOff,
  isAudioOff,
  isSharingScreen,
  isFocused,
  canFocus,
  displayName,
  onSelectFocus,
}: {
  participant: StreamVideoParticipant;
  isVideoOff: boolean;
  isAudioOff: boolean;
  isSharingScreen: boolean;
  isFocused: boolean;
  canFocus: boolean;
  displayName: string;
  onSelectFocus: (sessionId: string) => void;
}) {
  return (
    <div
      className="relative bg-[#11221E] border border-[#1D352E] rounded-2xl overflow-hidden shadow-xl aspect-video group cursor-pointer transition-colors duration-200 hover:border-[#00EB79]/50"
      onClick={() => {
        if (canFocus) onSelectFocus(participant.sessionId);
      }}
    >
      {isVideoOff ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[#11221E]">
          <div className="text-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-brand rounded-full flex items-center justify-center mx-auto mb-3 ring-4 ring-white/10">
              <span className="text-2xl sm:text-3xl font-bold text-white">
                {displayName.charAt(0).toUpperCase()}
              </span>
            </div>
            <p className="text-white text-sm sm:text-base font-semibold">{displayName}</p>
          </div>
        </div>
      ) : (
        <div className="absolute inset-0">
          <ParticipantView participant={participant} ParticipantViewUI={null} muteAudio />
        </div>
      )}
      {canFocus && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelectFocus(participant.sessionId);
          }}
          className="absolute top-3 left-3 bg-[#0B1613]/85 p-2 rounded-xl opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity z-10 hover:bg-[#11221E]"
        >
          {isFocused ? (
            <Minimize2 size={16} className="text-white" />
          ) : (
            <Maximize2 size={16} className="text-white" />
          )}
        </button>
      )}
      <div className="absolute top-3 right-3 flex gap-1.5 z-10">
        {isSharingScreen && (
          <div className="bg-brand p-1.5 rounded-lg shadow">
            <ScreenShare size={14} className="text-white" />
          </div>
        )}
        {isAudioOff && (
          <div className="bg-rose-600/90 p-1.5 rounded-lg shadow">
            <MicOff size={14} className="text-white" />
          </div>
        )}
        {isVideoOff && (
          <div className="bg-rose-600/90 p-1.5 rounded-lg shadow">
            <VideoOff size={14} className="text-white" />
          </div>
        )}
      </div>
      <div className="absolute bottom-3 left-3 bg-[#0B1613]/85 text-white px-3 py-1 rounded-lg text-xs font-medium max-w-[calc(100%-1.5rem)] truncate z-10 border border-[#1D352E]">
        {displayName}
      </div>
    </div>
  );
});

// ─── Stats Sidebar (subscribes independently — zero re-renders on video tiles) ─

function StatsSidebar({
  cameraOff,
  visible,
  onToggle,
}: {
  cameraOff: boolean;
  visible: boolean;
  onToggle: () => void;
}) {
  const { subscribeScores, getLatestScores } = useMeetingData();
  const [scores, setScores] = useState(() => getLatestScores());

  useEffect(() => {
    setScores(getLatestScores());
    return subscribeScores((next) => setScores(next));
  }, [subscribeScores, getLatestScores]);

  const posture = cameraOff ? 0 : Math.round(scores.posture);
  const attention = cameraOff ? 0 : Math.round(scores.attention);

  const postureBadge =
    posture >= 70
      ? { text: 'text-emerald-400', bar: 'bg-emerald-500', hint: 'Good posture — keep it up' }
      : posture >= 40
      ? { text: 'text-amber-400', bar: 'bg-amber-500', hint: 'Sit up straighter' }
      : { text: 'text-rose-400', bar: 'bg-rose-500', hint: cameraOff ? 'Camera is off' : 'Adjust head position' };

  const attentionHint = cameraOff
    ? 'Turn on camera to track'
    : attention >= 70
    ? 'Highly focused'
    : attention >= 40
    ? 'Moderate focus'
    : 'Keep eyes on screen';

  const SCROLL_WIDTHS = [22, 30, 18, 26, 14, 28, 20, 16, 24, 20, 18, 22];
  const SCROLL_OPACITIES = [0.7, 0.9, 0.55, 0.75, 0.85, 0.6, 0.8, 0.5, 0.9, 0.65, 0.7, 0.55];
  const strip = [...SCROLL_WIDTHS, ...SCROLL_WIDTHS];
  const ops = [...SCROLL_OPACITIES, ...SCROLL_OPACITIES];

  return (
    <div className="relative flex h-full shrink-0">
      <button
        onClick={onToggle}
        className="absolute -left-7 top-1/2 -translate-y-1/2 z-20 w-7 h-14 bg-[#11221E] border border-[#1D352E] border-r-0 rounded-l-xl flex items-center justify-center shadow-lg hover:bg-[#162E28] transition-colors"
        aria-label={visible ? 'Hide analytics' : 'Show analytics'}
        title={visible ? 'Hide live analytics' : 'Show live analytics'}
      >
        {visible ? (
          <ChevronRight size={14} className="text-[#92B5AC]" />
        ) : (
          <ChevronLeft size={14} className="text-[#00EB79]" />
        )}
      </button>

      <div
        className={`h-full overflow-hidden border-l border-[#1D352E] bg-[#11221E] transition-all duration-300 ease-out ${
          visible ? 'w-[264px]' : 'w-0 border-l-0'
        }`}
      >
        <div className="flex flex-col h-full overflow-y-auto w-[264px]">
          <div className="px-4 py-3.5 border-b border-[#1D352E] flex items-center justify-between shrink-0">
            <span className="text-[11px] font-semibold text-[#92B5AC] uppercase tracking-wider flex items-center gap-1.5">
              <Activity size={13} className="text-[#00EB79]" />
              Live Analytics
            </span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#00EB79]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cameraOff ? 'bg-slate-500' : 'bg-[#00EB79] animate-pulse'
                }`}
              />
              {cameraOff ? 'Standby' : 'Live'}
            </span>
          </div>

          <div className="px-4 py-4 border-b border-[#1D352E]">
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-xs font-medium text-[#D7E8E3]">Posture</span>
              <span className={`text-xs font-semibold ${postureBadge.text}`}>
                {posture}/100
              </span>
            </div>
            <div className="h-1.5 bg-[#1D352E] rounded-full overflow-hidden mb-1.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${postureBadge.bar}`}
                style={{ width: `${posture}%` }}
              />
            </div>
            <span className="text-[11px] text-[#92B5AC]">{postureBadge.hint}</span>
          </div>

          <div className="px-4 py-4 border-b border-[#1D352E]">
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-xs font-medium text-[#D7E8E3]">Gaze &amp; Focus</span>
              <span className="text-xs font-semibold text-[#00EB79]">{attention}/100</span>
            </div>
            <div className="h-1.5 bg-[#1D352E] rounded-full overflow-hidden mb-1.5">
              <div
                className="h-full rounded-full bg-brand transition-all duration-500"
                style={{ width: `${attention}%` }}
              />
            </div>
            <span className="text-[11px] text-[#92B5AC]">{attentionHint}</span>
          </div>

          <div className="px-4 py-4 flex-1 space-y-3">
            <span className="text-xs font-semibold text-[#00EB79] uppercase tracking-wider block">
              Deep Engagement AI
            </span>

            <div className="rounded-xl p-3.5 bg-[#0B1613] border border-[#1D352E] space-y-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    cameraOff ? 'bg-slate-500' : 'bg-[#00EB79] animate-pulse'
                  }`}
                />
                <p className="text-xs font-semibold text-white leading-tight">
                  {cameraOff
                    ? 'Camera standby — attendance active'
                    : 'Micro-expression analysis active'}
                </p>
              </div>

              <div className="overflow-hidden rounded-sm h-1.5">
                <div
                  className="flex gap-[3px]"
                  style={{
                    width: 'max-content',
                    animation: cameraOff ? 'none' : 'statsSidebarScroll 7s linear infinite',
                  }}
                >
                  {strip.map((w, i) => (
                    <div
                      key={i}
                      style={{
                        width: w,
                        height: 6,
                        borderRadius: 3,
                        background: i % 2 === 0 ? '#00A651' : '#00EB79',
                        opacity: cameraOff ? 0.25 : ops[i],
                        flexShrink: 0,
                      }}
                    />
                  ))}
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[#D7E8E3]">
                We are analyzing your expressions at a level even a human watching cannot access — decoding deep engagement and subtle facial cues to understand whether you are truly engaged.
              </p>

              <p className="text-[10.5px] leading-relaxed text-[#92B5AC] pt-1 border-t border-[#1D352E]">
                Every participant&apos;s session report is automatically recorded and saved.
              </p>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes statsSidebarScroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}

// ─── Meeting room plumbing ────────────────────────────────────────────────────

function MeetingRoom({ callId, meetingId }: { callId: string; meetingId: string }) {
  const client = useStreamVideoClient();
  const [call, setCall] = useState<Call | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client || !callId) return;

    let cancelled = false;
    let joinedCall: Call | null = null;

    const join = async () => {
      try {
        const preferencesString = sessionStorage.getItem('meetingPreferences');
        let micEnabled = false;
        let videoEnabled = false;

        if (preferencesString) {
          try {
            const preferences = JSON.parse(preferencesString);
            micEnabled = Boolean(preferences.micEnabled);
            videoEnabled = Boolean(preferences.videoEnabled);
            sessionStorage.removeItem('meetingPreferences');
          } catch {
            // ignore malformed preferences
          }
        }

        const c = client.call('default', callId);
        await c.join({ create: true });

        if (cancelled) {
          await c.leave().catch(() => {});
          return;
        }

        await Promise.all([
          videoEnabled
            ? c.camera.enable().catch(console.warn)
            : c.camera.disable().catch(console.warn),
          micEnabled
            ? c.microphone.enable().catch(console.warn)
            : c.microphone.disable().catch(console.warn),
        ]);

        if (cancelled) {
          await c.leave().catch(() => {});
          return;
        }

        joinedCall = c;
        setCall(c);
      } catch (e) {
        if (!cancelled) {
          console.error('Join failed:', e);
          setError(e instanceof Error ? e.message : 'Failed to join meeting');
        }
      }
    };

    join();

    return () => {
      cancelled = true;
      if (joinedCall) {
        joinedCall.leave().catch((e: Error) => console.warn('Leave error:', e));
      }
    };
  }, [client, callId]);

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0B1613] px-4">
        <div className="text-center max-w-md w-full p-8 bg-[#11221E] rounded-2xl border border-[#1D352E] shadow-2xl">
          <div className="w-14 h-14 bg-red-500/15 border border-red-500/30 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <X className="w-7 h-7 text-red-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Failed to Join Meeting</h3>
          <p className="text-sm text-[#92B5AC] mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-brand hover:bg-brand-hover text-white px-6 py-3 rounded-xl font-semibold transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!call) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0B1613]">
        <div className="text-center">
          <div className="w-16 h-16 bg-[#11221E] border border-[#1D352E] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Loader2 className="w-8 h-8 text-[#00EB79] animate-spin" />
          </div>
          <p className="text-lg font-semibold text-white mb-1">Joining meeting...</p>
          <p className="text-sm text-[#92B5AC]">Connecting to video room</p>
        </div>
      </div>
    );
  }

  return (
    <StreamCall call={call}>
      <MeetingWithChat meetingId={meetingId} />
    </StreamCall>
  );
}

function MeetingWithChat({ meetingId }: { meetingId: string }) {
  const { client: chatClient } = useChatContext();
  const [showChat, setShowChat] = useState(false);
  const [showStats, setShowStats] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [chatReady, setChatReady] = useState(false);
  const { useCameraState } = useCallStateHooks();
  const { isMute: cameraOff } = useCameraState();

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) setShowChat(false);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const channel = useMemo(() => {
    if (!chatClient) return null;
    return chatClient.channel('messaging', meetingId);
  }, [chatClient, meetingId]);

  useEffect(() => {
    if (!channel) return;
    let active = true;
    channel
      .watch()
      .then(() => {
        if (active) setChatReady(true);
      })
      .catch((err) => console.warn('Chat watch warning:', err));

    return () => {
      active = false;
      channel.stopWatching().catch(() => {});
    };
  }, [channel]);

  const handleToggleChat = useCallback(() => setShowChat((v) => !v), []);

  return (
    <div
      className="flex bg-[#0B1613] relative overflow-hidden"
      style={{ height: '100dvh' }}
    >
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <MeetingUI
          meetingId={meetingId}
          onToggleChat={handleToggleChat}
          showChat={showChat}
        />
      </div>

      {/* Stats sidebar (desktop) */}
      <div className="hidden md:flex h-full">
        <StatsSidebar
          cameraOff={cameraOff}
          visible={showStats}
          onToggle={() => setShowStats((v) => !v)}
        />
      </div>

      {showChat && (
        <>
          {isMobile && (
            <div
              className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm"
              onClick={() => setShowChat(false)}
            />
          )}
          <div
            className={`${
              isMobile ? 'fixed inset-y-0 right-0 z-50 w-full max-w-sm' : 'w-[360px]'
            } border-l border-[#1D352E] bg-white shadow-2xl flex flex-col`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
              <h3 className="font-semibold text-slate-900 text-base">Meeting Chat</h3>
              <button
                onClick={() => setShowChat(false)}
                className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <X size={18} className="text-slate-600" />
              </button>
            </div>
            {channel && chatReady ? (
              <div className="flex-1 min-h-0 flex flex-col">
                <Channel channel={channel}>
                  <Window>
                    <MessageList />
                    <MessageInput />
                  </Window>
                </Channel>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-center text-sm text-slate-500">
                Chat is connecting or unavailable for this session.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Meeting UI ───────────────────────────────────────────────────────────────

function MeetingEndedScreen({
  meetingId,
  isHost,
}: {
  meetingId: string;
  isHost: boolean;
}) {
  const router = useRouter();
  return (
    <div
      className="flex items-center justify-center bg-[#0B1613] px-4"
      style={{ height: '100dvh' }}
    >
      <div className="text-center max-w-md w-full bg-[#11221E] border border-[#1D352E] rounded-2xl p-8 shadow-2xl">
        <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-red-500/25">
          <PhoneOff className="w-8 h-8 text-red-400" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Meeting Ended</h2>
        <p className="text-[#92B5AC] text-sm mb-6">
          {isHost
            ? 'The meeting has ended and engagement analytics have been saved for every participant.'
            : 'The host has ended the meeting and engagement reports are ready.'}
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => router.push('/main')}
            className="flex-1 px-4 py-2.5 rounded-xl border border-[#1D352E] text-[#D7E8E3] hover:bg-[#162E28] text-sm font-medium transition-colors"
          >
            Dashboard
          </button>
          <button
            onClick={() => router.push(`/reports/${meetingId}`)}
            className="flex-1 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white text-sm font-medium transition-colors"
          >
            View Report
          </button>
        </div>
      </div>
    </div>
  );
}

function MeetingUI({
  meetingId,
  onToggleChat,
  showChat,
}: {
  meetingId: string;
  onToggleChat: () => void;
  showChat: boolean;
}) {
  const router = useRouter();
  const call = useCall();
  const { useParticipants, useMicrophoneState, useCameraState, useScreenShareState } =
    useCallStateHooks();
  const participants = useParticipants();
  const { microphone, isMute } = useMicrophoneState();
  const { camera, isMute: cameraOff, mediaStream } = useCameraState();
  const { status: screenShareStatus } = useScreenShareState();
  const isLocalUserSharing = screenShareStatus === 'enabled';

  const {
    meetingTotalDuration,
    meetingStartTime,
    userRole,
    videoRef,
    faceBoxRef,
    onScores,
    syncCameraState,
    leaveSession,
    markEndedRemotely,
  } = useMeetingData();

  const [focusedParticipant, setFocusedParticipant] = useState<string | null>(null);
  const [screenShareError, setScreenShareError] = useState<string | null>(null);
  const [warningRemaining, setWarningRemaining] = useState<number | null>(null);
  const [meetingEnded, setMeetingEnded] = useState(false);
  const endedRef = useRef(false);
  const syncedCameraStateRef = useRef<boolean | null>(null);

  const screenSharingParticipant = participants.find((p) => hasScreenShare(p));
  const screenShareSessionId = screenSharingParticipant?.sessionId;
  const someoneIsSharing = !!screenSharingParticipant;

  const handleWarningThreshold = useCallback((remaining: number) => {
    setWarningRemaining(remaining);
  }, []);

  const handleClockExpired = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    setWarningRemaining(null);
    setMeetingEnded(true);
    leaveSession().finally(() => {
      call?.leave().catch((e: Error) => console.warn('Auto-leave error:', e));
    });
  }, [call, leaveSession]);

  // Immediately exit cleanly if the host ends the call remotely
  useEffect(() => {
    if (!call) return;
    const unsubscribe = call.on('call.ended', () => {
      if (endedRef.current) return;
      endedRef.current = true;
      markEndedRemotely();
      setWarningRemaining(null);
      setMeetingEnded(true);
      call.leave().catch(() => {});
    });
    return () => {
      unsubscribe?.();
    };
  }, [call, markEndedRemotely]);

  useEffect(() => {
    if (someoneIsSharing && screenShareSessionId) {
      setFocusedParticipant(screenShareSessionId);
    } else if (!someoneIsSharing && focusedParticipant) {
      const stillPresent = participants.some((p) => p.sessionId === focusedParticipant);
      if (!stillPresent) setFocusedParticipant(null);
    }
  }, [someoneIsSharing, screenShareSessionId, participants, focusedParticipant]);

  useEffect(() => {
    if (screenShareError) {
      const t = setTimeout(() => setScreenShareError(null), 5000);
      return () => clearTimeout(t);
    }
  }, [screenShareError]);

  // Single unified FaceMesh instance (disabled automatically when camera is off)
  useFaceMesh(videoRef, onScores, faceBoxRef, !cameraOff);

  // Sync Stream camera state (from mount onward) with hidden analytics <video> & backend
  useEffect(() => {
    const isCamOn = !cameraOff;
    if (syncedCameraStateRef.current !== isCamOn) {
      syncedCameraStateRef.current = isCamOn;
      syncCameraState(isCamOn).catch(() => {});
    }

    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (cameraOff || !mediaStream) {
      videoEl.srcObject = null;
      return;
    }

    const track = mediaStream.getVideoTracks()[0];
    if (!track) {
      videoEl.srcObject = null;
      return;
    }

    videoEl.srcObject = new MediaStream([track]);
    videoEl.play().catch(() => {});
  }, [cameraOff, mediaStream, videoRef, syncCameraState]);

  const searchParams = useSearchParams();
  const userIdNum = Number(searchParams.get('userId') || 0);
  const meetingIdNum = Number(searchParams.get('meetingId') || 0);
  const enableCvUpload = process.env.NEXT_PUBLIC_ENABLE_CV_UPLOAD === 'true';

  const { start, stop } = useDeepProcess(videoRef, `${API_PREFIX}/api/upload`, {
    userId: userIdNum,
    meetingId: meetingIdNum,
    durationSeconds: 10,
    framesPerSecond: 6,
    cropSize: 224,
    faceBoxRef,
    isCameraOff: cameraOff,
  });

  useEffect(() => {
    if (!enableCvUpload || cameraOff) {
      stop();
      return;
    }
    const interval = setInterval(() => {
      start();
    }, 30000);
    return () => {
      clearInterval(interval);
      stop();
    };
  }, [enableCvUpload, cameraOff, start, stop]);

  const toggleMic = async () => {
    try {
      if (isMute) await microphone.enable();
      else await microphone.disable();
    } catch (e) {
      console.error('Mic toggle failed:', e);
    }
  };

  const toggleCam = async () => {
    try {
      if (cameraOff) await camera.enable();
      else await camera.disable();
    } catch (e) {
      console.error('Camera toggle failed:', e);
    }
  };

  const toggleScreenShare = async () => {
    if (!call) return;
    setScreenShareError(null);
    try {
      await call.screenShare.toggle();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      if (msg.includes('Permission denied') || msg.includes('NotAllowedError')) {
        setScreenShareError(
          'Screen share permission was denied. Please allow it in your browser settings.'
        );
      } else if (msg.includes('not supported')) {
        setScreenShareError('Screen sharing is not supported in your browser.');
      } else if (!msg.includes('cancel') && !msg.includes('AbortError')) {
        setScreenShareError('Failed to share screen: ' + msg);
      }
    }
  };

  const leave = async () => {
    const promptMsg =
      userRole === 'Host'
        ? 'End this meeting for all participants and generate the engagement report?'
        : 'Are you sure you want to leave this meeting?';
    if (!confirm(promptMsg)) return;

    await leaveSession();
    if (call) {
      await call.leave().catch((e: Error) => console.warn('Leave error:', e));
    }
    if (userRole === 'Host') {
      router.push(`/reports/${meetingId}`);
    } else {
      router.push('/main');
    }
  };

  const nameOf = (p?: { isLocalParticipant?: boolean; name?: string; userId?: string }) =>
    !p ? 'Guest' : p.isLocalParticipant ? 'You' : p.name || p.userId || 'Guest';

  const getGridClass = () => {
    const count = participants.length;
    if (focusedParticipant || count <= 1) return 'grid-cols-1 max-w-4xl mx-auto';
    if (count === 2) return 'grid-cols-1 sm:grid-cols-2';
    if (count <= 4) return 'grid-cols-1 sm:grid-cols-2';
    if (count <= 6) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
  };

  const displayParticipants =
    focusedParticipant && !someoneIsSharing
      ? participants.filter((p) => p.sessionId === focusedParticipant)
      : participants;

  if (meetingEnded) {
    return <MeetingEndedScreen meetingId={meetingId} isHost={userRole === 'Host'} />;
  }

  return (
    <div className="h-full flex flex-col bg-[#0B1613] text-white">
      {/* Centralized audio playback for ALL remote participants (never muted when camera is off or focused) */}
      <ParticipantsAudio participants={participants} />

      {/* Off-screen video element (not display:none so Chromium never throttles decoding) */}
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        style={{
          position: 'fixed',
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: 'none',
        }}
      />

      {warningRemaining !== null && warningRemaining > 0 && (
        <div className="shrink-0 mx-4 mt-3 flex items-center gap-3 bg-amber-500/15 border border-amber-500/30 text-amber-200 px-4 py-2.5 rounded-xl text-sm">
          <AlertTriangle size={16} className="shrink-0 text-amber-400" />
          <span className="font-medium">
            Meeting ends in {formatDurationClock(warningRemaining)} — please wrap up.
          </span>
          <button
            onClick={() => setWarningRemaining(null)}
            className="ml-auto shrink-0 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header */}
      <header className="bg-[#11221E] px-4 sm:px-6 py-3 flex justify-between items-center border-b border-[#1D352E] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-brand rounded-xl flex items-center justify-center">
            <Video className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-sm sm:text-base text-white leading-tight">
              SmartMeet Room
            </h1>
            <p className="text-[11px] text-[#92B5AC] hidden sm:block">
              {userRole === 'Host' ? 'Host controls active' : 'Connected'}
            </p>
          </div>
          {isLocalUserSharing && (
            <div className="hidden sm:flex items-center gap-1.5 bg-[#00A651]/20 border border-[#00A651]/40 text-[#00EB79] px-2.5 py-1 rounded-lg text-xs font-medium">
              <Monitor size={13} />
              Sharing screen
            </div>
          )}
          {someoneIsSharing && !isLocalUserSharing && (
            <div className="hidden sm:flex items-center gap-1.5 bg-[#162E28] border border-[#1D352E] text-[#D7E8E3] px-2.5 py-1 rounded-lg text-xs font-medium">
              <ScreenShare size={13} />
              {nameOf(screenSharingParticipant)} is sharing
            </div>
          )}
        </div>

        <div className="flex gap-2.5 text-xs sm:text-sm">
          <MeetingClock
            meetingTotalDuration={meetingTotalDuration}
            meetingStartTime={meetingStartTime}
            onWarningThreshold={handleWarningThreshold}
            onExpired={handleClockExpired}
          />
          <div className="flex items-center gap-1.5 bg-[#162E28] px-3 py-1.5 rounded-xl border border-[#1D352E]">
            <Users size={14} className="text-[#00EB79]" />
            <span className="font-medium text-white">{participants.length}</span>
          </div>
        </div>
      </header>

      {screenShareError && (
        <div className="shrink-0 mx-4 mt-3 flex items-start gap-3 bg-rose-500/15 border border-rose-500/30 text-rose-200 px-4 py-2.5 rounded-xl text-sm">
          <X size={16} className="mt-0.5 shrink-0 text-rose-400" />
          <span>{screenShareError}</span>
          <button onClick={() => setScreenShareError(null)} className="ml-auto shrink-0">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Video Stage */}
      <div className="flex-1 p-3 sm:p-5 overflow-auto min-h-0">
        {someoneIsSharing ? (
          <div className="flex flex-col lg:flex-row gap-4 h-full">
            <div className="flex-1 min-h-[260px] relative bg-slate-900 rounded-2xl overflow-hidden shadow-2xl ring-1 ring-teal-500/40 screen-share-stage">
              <ParticipantView
                participant={screenSharingParticipant!}
                trackType="screenShareTrack"
                ParticipantViewUI={null}
                muteAudio
              />
              <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-teal-600/90 backdrop-blur-sm text-white px-3 py-1 rounded-lg text-xs font-semibold shadow-lg">
                <ScreenShare size={13} />
                Screen share
              </div>
              <div className="absolute bottom-3 left-3 bg-slate-950/80 backdrop-blur-md text-white px-3 py-1.5 rounded-lg text-xs font-semibold border border-white/10">
                {nameOf(screenSharingParticipant)}
              </div>
              {isLocalUserSharing && (
                <button
                  onClick={toggleScreenShare}
                  className="absolute top-3 right-3 flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-lg"
                >
                  <MonitorOff size={13} />
                  Stop sharing
                </button>
              )}
            </div>

            <div className="flex lg:flex-col gap-3 overflow-x-auto lg:overflow-y-auto lg:w-52 shrink-0">
              {participants.map((p) => {
                const isVideoOff = p.isLocalParticipant ? cameraOff : !hasVideo(p);
                const isAudioOff = p.isLocalParticipant ? isMute : !hasAudio(p);
                return (
                  <div
                    key={p.sessionId}
                    className="relative bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg aspect-video w-40 lg:w-full shrink-0"
                  >
                    {isVideoOff ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#11221E]">
                        <div className="w-10 h-10 bg-brand rounded-full flex items-center justify-center">
                          <User className="w-5 h-5 text-white" />
                        </div>
                      </div>
                    ) : (
                      <div className="absolute inset-0">
                        <ParticipantView
                          participant={p}
                          ParticipantViewUI={null}
                          muteAudio
                        />
                      </div>
                    )}
                    <div className="absolute top-1.5 right-1.5 flex gap-1 z-10">
                      {isAudioOff && (
                        <div className="bg-rose-600/90 p-1 rounded-md">
                          <MicOff size={10} className="text-white" />
                        </div>
                      )}
                      {isVideoOff && (
                        <div className="bg-rose-600/90 p-1 rounded-md">
                          <VideoOff size={10} className="text-white" />
                        </div>
                      )}
                    </div>
                    <div className="absolute bottom-1.5 left-1.5 bg-slate-950/80 text-white px-2 py-0.5 rounded-md text-[11px] font-medium truncate max-w-[calc(100%-0.75rem)] border border-white/10">
                      {nameOf(p)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={`grid gap-3 sm:gap-4 ${getGridClass()}`}>
            {displayParticipants.map((p) => (
              <ParticipantTile
                key={p.sessionId}
                participant={p}
                isVideoOff={p.isLocalParticipant ? cameraOff : !hasVideo(p)}
                isAudioOff={p.isLocalParticipant ? isMute : !hasAudio(p)}
                isSharingScreen={hasScreenShare(p)}
                isFocused={focusedParticipant === p.sessionId}
                canFocus={participants.length > 1}
                displayName={nameOf(p)}
                onSelectFocus={(sid) =>
                  setFocusedParticipant((prev) => (prev === sid ? null : sid))
                }
              />
            ))}
          </div>
        )}

        {focusedParticipant && participants.length > 1 && !someoneIsSharing && (
          <div className="mt-4 text-center">
            <button
              onClick={() => setFocusedParticipant(null)}
              className="text-xs font-medium text-[#00EB79] hover:text-white underline transition-colors"
            >
              Show all participants
            </button>
          </div>
        )}
      </div>

      {/* Pinned Control Bar */}
      <div
        className="bg-[#11221E] border-t border-[#1D352E] px-4 py-3.5 shrink-0"
        style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex justify-center items-center gap-2.5 sm:gap-3.5 flex-wrap">
          <button
            onClick={toggleMic}
            className={`p-3.5 sm:p-4 rounded-2xl transition-all duration-150 ${
              isMute
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-[#162E28] hover:bg-[#1D352E] text-white border border-[#25443B]'
            }`}
            title={isMute ? 'Unmute microphone' : 'Mute microphone'}
          >
            {isMute ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          <button
            onClick={toggleCam}
            className={`p-3.5 sm:p-4 rounded-2xl transition-all duration-150 ${
              cameraOff
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-[#162E28] hover:bg-[#1D352E] text-white border border-[#25443B]'
            }`}
            title={cameraOff ? 'Turn on camera' : 'Turn off camera'}
          >
            {cameraOff ? <VideoOff size={20} /> : <Video size={20} />}
          </button>

          <button
            onClick={toggleScreenShare}
            className={`p-3.5 sm:p-4 rounded-2xl transition-all duration-150 hidden sm:flex items-center justify-center ${
              isLocalUserSharing
                ? 'bg-brand hover:bg-brand-hover text-white ring-2 ring-[#00EB79]/60'
                : someoneIsSharing
                ? 'bg-[#162E28]/60 text-[#68877F] border border-[#1D352E] cursor-not-allowed'
                : 'bg-[#162E28] hover:bg-[#1D352E] text-white border border-[#25443B]'
            }`}
            disabled={someoneIsSharing && !isLocalUserSharing}
            title={
              isLocalUserSharing
                ? 'Stop sharing'
                : someoneIsSharing
                ? `${nameOf(screenSharingParticipant)} is already sharing`
                : 'Share screen'
            }
          >
            {isLocalUserSharing ? <MonitorOff size={20} /> : <Monitor size={20} />}
          </button>

          <button
            onClick={onToggleChat}
            className={`p-3.5 sm:p-4 rounded-2xl transition-all duration-150 ${
              showChat
                ? 'bg-brand hover:bg-brand-hover text-white'
                : 'bg-[#162E28] hover:bg-[#1D352E] text-white border border-[#25443B]'
            }`}
            title="Toggle chat"
          >
            <MessageSquare size={20} />
          </button>

          <div className="hidden sm:block w-px h-9 bg-[#1D352E] mx-1" />

          <button
            onClick={leave}
            className="px-5 py-3.5 sm:py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors"
            title={userRole === 'Host' ? 'End meeting' : 'Leave meeting'}
          >
            <PhoneOff size={18} />
            <span className="hidden sm:inline">
              {userRole === 'Host' ? 'End Meeting' : 'Leave'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
