'use client';

import {
  useEffect,
  useRef,
  useState,
  useMemo,
  ReactNode,
  createContext,
  useContext,
  useCallback,
} from 'react';
import { StreamVideo, StreamVideoClient } from '@stream-io/video-react-sdk';
import '@stream-io/video-react-sdk/dist/css/styles.css';
import { StreamChat } from 'stream-chat';
import { Chat } from 'stream-chat-react';
import 'stream-chat-react/dist/css/v2/index.css';
import { API_PREFIX, getAssetUrl } from '@/constants/api';
import { parseTimestamp } from '@/lib/engagement';
import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  loadFaceMeshScript,
  type FaceBoundingBox,
  type FaceMeshScores,
} from '@/mediapipe/FaceMesh';

export const STREAM_API_KEY = process.env.NEXT_PUBLIC_STREAM_KEY;

type ScoreListener = (scores: FaceMeshScores) => void;

const EMPTY_SCORES: FaceMeshScores = { attention: 0, posture: 0, hasFace: false };

interface MeetingDataContextType {
  meetingTotalDuration: number; // in seconds
  meetingStartTime: number; // epoch ms
  meetingName: string;
  userRole: string | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  faceBoxRef: React.MutableRefObject<FaceBoundingBox | null>;
  subscribeScores: (cb: ScoreListener) => () => void;
  getLatestScores: () => FaceMeshScores;
  onScores: (scores: FaceMeshScores) => void;
  syncCameraState: (isOn: boolean) => Promise<void>;
  notifyCameraOff: () => Promise<void>;
  notifyCameraOn: () => Promise<void>;
  leaveSession: () => Promise<void>;
  markEndedRemotely: () => void;
}

const MeetingDataContext = createContext<MeetingDataContextType>({
  meetingTotalDuration: 0,
  meetingStartTime: 0,
  meetingName: 'SmartMeet Room',
  userRole: null,
  videoRef: { current: null },
  faceBoxRef: { current: null },
  subscribeScores: () => () => {},
  getLatestScores: () => EMPTY_SCORES,
  onScores: () => {},
  syncCameraState: async () => {},
  notifyCameraOff: async () => {},
  notifyCameraOn: async () => {},
  leaveSession: async () => {},
  markEndedRemotely: () => {},
});

export const useMeetingData = () => useContext(MeetingDataContext);

interface Props {
  children: ReactNode;
  userId: string;
  meetingId: string;
}

export default function StreamVideoWrapper({ children, userId, meetingId }: Props) {
  const router = useRouter();
  const [videoClient, setVideoClient] = useState<StreamVideoClient | null>(null);
  const [chatClient, setChatClient] = useState<StreamChat | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const [userIdNumber, setUserIdNumber] = useState<number | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [meetingTotalDuration, setMeetingTotalDuration] = useState(0);
  const [meetingStartTime, setMeetingStartTime] = useState(0);
  const [meetingName, setMeetingName] = useState('SmartMeet Room');

  const tokenRef = useRef<string | null>(null);
  const userIdRef = useRef<number | null>(null);
  const userRoleRef = useRef<string | null>(null);
  const metricsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const initialMetricTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraOnRef = useRef(false);
  const leftExplicitlyRef = useRef(false);
  const firstFaceMetricSentRef = useRef(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const faceBoxRef = useRef<FaceBoundingBox | null>(null);
  const scoresRef = useRef<FaceMeshScores>(EMPTY_SCORES);
  const scoreListenersRef = useRef<Set<ScoreListener>>(new Set());

  const emitScores = useCallback((next: FaceMeshScores) => {
    scoresRef.current = next;
    scoreListenersRef.current.forEach((cb) => cb(next));
  }, []);

  const subscribeScores = useCallback((cb: ScoreListener) => {
    scoreListenersRef.current.add(cb);
    return () => {
      scoreListenersRef.current.delete(cb);
    };
  }, []);

  const getLatestScores = useCallback(() => scoresRef.current, []);

  const stopMetricsLoop = useCallback(() => {
    if (initialMetricTimerRef.current) {
      clearTimeout(initialMetricTimerRef.current);
      initialMetricTimerRef.current = null;
    }
    if (metricsIntervalRef.current) {
      clearInterval(metricsIntervalRef.current);
      metricsIntervalRef.current = null;
    }
  }, []);

  const sendMetrics = useCallback(
    async (windowSec = 5) => {
      if (leftExplicitlyRef.current) return;
      const token = tokenRef.current;
      const id = userIdRef.current;
      if (!token || !id) return;

      const latest = scoresRef.current;
      const camActive = cameraOnRef.current;

      try {
        const res = await fetch(`${API_PREFIX}/api/metrics`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            meetingId,
            userId: id,
            attention: latest.attention,
            posture: latest.posture,
            cameraOn: camActive,
            hasFace: camActive && latest.hasFace,
            window: windowSec,
          }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.ended) {
            leftExplicitlyRef.current = true;
            stopMetricsLoop();
          }
        }
      } catch (err) {
        console.warn('Metrics update failed', err);
      }
    },
    [meetingId, stopMetricsLoop]
  );

  const onScores = useCallback(
    (scores: FaceMeshScores) => {
      emitScores(scores);
      if (scores.hasFace && cameraOnRef.current && !firstFaceMetricSentRef.current) {
        firstFaceMetricSentRef.current = true;
        sendMetrics(2);
      }
    },
    [emitScores, sendMetrics]
  );

  const startMetricsLoop = useCallback(() => {
    if (metricsIntervalRef.current) return;
    // Record initial presence/attendance heartbeat early after joining
    initialMetricTimerRef.current = setTimeout(() => {
      sendMetrics(2);
    }, 2000);
    metricsIntervalRef.current = setInterval(() => {
      sendMetrics(5);
    }, 5000);
  }, [sendMetrics]);

  useEffect(() => {
    if (!userId || !meetingId) return;

    let cancelled = false;
    let activeVideoClient: StreamVideoClient | null = null;
    let activeChatClient: StreamChat | null = null;
    leftExplicitlyRef.current = false;
    firstFaceMetricSentRef.current = false;

    const init = async () => {
      setInitError(null);

      if (!STREAM_API_KEY) {
        throw new Error('Stream API key (NEXT_PUBLIC_STREAM_KEY) is not configured.');
      }

      const appToken = localStorage.getItem('token');
      if (!appToken) {
        router.push(`/auth?redirect=/join?meetingId=${meetingId}`);
        return;
      }
      tokenRef.current = appToken;

      // Preload FaceMesh script right away in parallel with meeting join
      loadFaceMeshScript().catch(() => {});

      let initialCameraOn = false;
      try {
        const prefRaw = sessionStorage.getItem('meetingPreferences');
        if (prefRaw) {
          initialCameraOn = Boolean(JSON.parse(prefRaw).videoEnabled);
        }
      } catch {
        // ignore malformed preferences
      }
      cameraOnRef.current = initialCameraOn;

      const joinRes = await fetch(`${API_PREFIX}/api/JoinMeeting`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appToken}`,
        },
        body: JSON.stringify({
          meetingId: Number(meetingId),
          cameraOn: initialCameraOn,
        }),
      });
      if (!joinRes.ok) {
        const errBody = await joinRes.json().catch(() => ({}));
        throw new Error(errBody.message || 'Failed to join meeting session');
      }

      const payload = await joinRes.json();
      if (!payload?.token || !payload?.user) {
        throw new Error('Meeting session data was not returned by the server');
      }

      if (cancelled) return;

      const { user, meeting, token: streamToken } = payload;
      const resolvedUserId = Number(user.id);
      const role = user.isHost ? 'Host' : 'User';
      userIdRef.current = resolvedUserId;
      userRoleRef.current = role;
      setUserIdNumber(resolvedUserId);
      setUserRole(role);

      if (meeting) {
        setMeetingTotalDuration((Number(meeting.meetingDuration) || 30) * 60);
        const parsedStart = parseTimestamp(meeting.startTime);
        setMeetingStartTime(Number.isNaN(parsedStart) ? Date.now() : parsedStart);
        if (meeting.name) setMeetingName(meeting.name);
      }

      const cleanImage = getAssetUrl(user.ImagePath) ?? undefined;
      const streamUser = {
        id: String(user.id),
        name: user.name,
        ...(cleanImage ? { image: cleanImage } : {}),
      };

      const vClient = StreamVideoClient.getOrCreateInstance({
        apiKey: STREAM_API_KEY,
        user: streamUser,
        token: streamToken,
      });

      const cClient = StreamChat.getInstance(STREAM_API_KEY);
      if (cClient.userID !== String(user.id)) {
        if (cClient.userID) {
          await cClient.disconnectUser().catch(() => {});
        }
        await cClient.connectUser(streamUser, streamToken).catch((chatErr) => {
          console.warn('Stream chat connection warning:', chatErr);
        });
      }

      if (cancelled) {
        vClient.disconnectUser().catch(() => {});
        cClient.disconnectUser().catch(() => {});
        return;
      }

      activeVideoClient = vClient;
      activeChatClient = cClient;
      setVideoClient(vClient);
      setChatClient(cClient);
      startMetricsLoop();
    };

    init().catch((err) => {
      if (!cancelled) {
        console.error('Meeting init error:', err);
        setInitError(err instanceof Error ? err.message : 'Unable to connect to meeting');
      }
    });

    return () => {
      cancelled = true;
      stopMetricsLoop();
      activeChatClient?.disconnectUser().catch(() => {});
      activeVideoClient?.disconnectUser().catch(() => {});
    };
  }, [userId, meetingId, retryTick, router, startMetricsLoop, stopMetricsLoop]);

  const notifyCameraOff = useCallback(async () => {
    cameraOnRef.current = false;
    emitScores(EMPTY_SCORES);
    const token = tokenRef.current;
    if (!token || !userIdRef.current) return;
    try {
      await fetch(`${API_PREFIX}/api/camera-off`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ meetingId }),
      });
    } catch (err) {
      console.warn('Camera off API call failed', err);
    }
  }, [meetingId, emitScores]);

  const notifyCameraOn = useCallback(async () => {
    cameraOnRef.current = true;
    const token = tokenRef.current;
    if (!token || !userIdRef.current) return;
    try {
      await fetch(`${API_PREFIX}/api/camera-on`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ meetingId }),
      });
    } catch (err) {
      console.warn('Camera on API call failed', err);
    }
  }, [meetingId]);

  const syncCameraState = useCallback(
    async (isOn: boolean) => {
      if (isOn) {
        await notifyCameraOn();
      } else {
        await notifyCameraOff();
      }
    },
    [notifyCameraOn, notifyCameraOff]
  );

  const markEndedRemotely = useCallback(() => {
    leftExplicitlyRef.current = true;
    stopMetricsLoop();
  }, [stopMetricsLoop]);

  const leaveSession = useCallback(async () => {
    if (leftExplicitlyRef.current) return;
    leftExplicitlyRef.current = true;
    stopMetricsLoop();
    const token = tokenRef.current || localStorage.getItem('token');
    if (!token || !userIdRef.current) return;

    const endpoint = userRoleRef.current === 'Host' ? '/api/end' : '/api/leave';
    try {
      await fetch(`${API_PREFIX}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ meetingId }),
      });
    } catch (err) {
      console.error('Leave/end API call failed', err);
    }
  }, [meetingId, stopMetricsLoop]);

  // Keep global handlers in sync & flush participant state on abrupt tab close
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as Window & {
      __meetingHandlers?: {
        leave: () => Promise<void>;
        cameraOff: () => Promise<void>;
        cameraOn: () => Promise<void>;
      };
    };
    win.__meetingHandlers = {
      leave: leaveSession,
      cameraOff: notifyCameraOff,
      cameraOn: notifyCameraOn,
    };

    const handlePageHide = () => {
      if (leftExplicitlyRef.current || !tokenRef.current || !userIdNumber) return;
      fetch(`${API_PREFIX}/api/leave`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenRef.current}`,
        },
        body: JSON.stringify({ meetingId }),
      }).catch(() => {});
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [userIdNumber, meetingId, leaveSession, notifyCameraOff, notifyCameraOn]);

  const contextValue = useMemo<MeetingDataContextType>(
    () => ({
      meetingTotalDuration,
      meetingStartTime,
      meetingName,
      userRole,
      videoRef,
      faceBoxRef,
      subscribeScores,
      getLatestScores,
      onScores,
      syncCameraState,
      notifyCameraOff,
      notifyCameraOn,
      leaveSession,
      markEndedRemotely,
    }),
    [
      meetingTotalDuration,
      meetingStartTime,
      meetingName,
      userRole,
      subscribeScores,
      getLatestScores,
      onScores,
      syncCameraState,
      notifyCameraOff,
      notifyCameraOn,
      leaveSession,
      markEndedRemotely,
    ]
  );

  if (initError) {
    return (
      <div
        className="flex items-center justify-center bg-[#0B1613] px-4"
        style={{ height: '100dvh' }}
      >
        <div className="max-w-md w-full bg-[#11221E] border border-[#1D352E] rounded-2xl p-8 text-center shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-7 h-7 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Unable to Connect</h2>
          <p className="text-sm text-[#92B5AC] mb-6">{initError}</p>
          <div className="flex gap-3">
            <button
              onClick={() => router.push('/main')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#1D352E] text-[#D7E8E3] hover:bg-[#162E28] text-sm font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Dashboard
            </button>
            <button
              onClick={() => setRetryTick((t) => t + 1)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white text-sm font-medium transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!videoClient || !chatClient) {
    return (
      <div
        className="flex items-center justify-center bg-[#0B1613]"
        style={{ height: '100dvh' }}
      >
        <div className="text-center">
          <div className="w-16 h-16 bg-[#11221E] border border-[#1D352E] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Loader2 className="w-8 h-8 text-[#00EB79] animate-spin" />
          </div>
          <p className="text-lg font-semibold text-white mb-1">Connecting to meeting...</p>
          <p className="text-sm text-[#92B5AC]">Setting up encrypted audio, video, and chat</p>
        </div>
      </div>
    );
  }

  return (
    <MeetingDataContext.Provider value={contextValue}>
      <Chat client={chatClient} theme="str-chat__theme-light">
        <StreamVideo client={videoClient}>{children}</StreamVideo>
      </Chat>
    </MeetingDataContext.Provider>
  );
}
