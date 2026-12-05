'use client';

import { useEffect, useRef, useState, ReactNode, createContext, useContext, useCallback } from 'react';
import { StreamVideo, StreamVideoClient } from '@stream-io/video-react-sdk';
import '@stream-io/video-react-sdk/dist/css/styles.css';
import { StreamChat } from 'stream-chat';
import { Chat } from 'stream-chat-react';
import 'stream-chat-react/dist/css/v2/index.css';
import { API_PREFIX, getAssetUrl } from '@/constants/api';
import { parseTimestamp } from '@/lib/engagement';
import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { FaceBoundingBox } from '@/mediapipe/FaceMesh';

export const STREAM_API_KEY = process.env.NEXT_PUBLIC_STREAM_KEY;

interface MeetingDataContextType {
  posture: number;
  attention: number;
  meetingTotalDuration: number; // in seconds
  meetingStartTime: number; // epoch ms
  userRole: string | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  faceBoxRef: React.MutableRefObject<FaceBoundingBox | null>;
  onScores: (scores: { attention: number; posture: number }) => void;
  notifyCameraOff: () => Promise<void>;
  notifyCameraOn: () => Promise<void>;
  leaveSession: () => Promise<void>;
}

const MeetingDataContext = createContext<MeetingDataContextType>({
  posture: 0,
  attention: 0,
  meetingTotalDuration: 0,
  meetingStartTime: 0,
  userRole: null,
  videoRef: { current: null },
  faceBoxRef: { current: null },
  onScores: () => {},
  notifyCameraOff: async () => {},
  notifyCameraOn: async () => {},
  leaveSession: async () => {},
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

  const [posture, setPosture] = useState(0);
  const [attention, setAttention] = useState(0);

  const tokenRef = useRef<string | null>(null);
  const userIdRef = useRef<number | null>(null);
  const userRoleRef = useRef<string | null>(null);
  const metricsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cameraOnRef = useRef(true);
  const leftExplicitlyRef = useRef(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const faceBoxRef = useRef<FaceBoundingBox | null>(null);
  const scoresRef = useRef({ attention: 0, posture: 0 });
  const hasReceivedScoreRef = useRef(false);

  const onScores = useCallback((scores: { attention: number; posture: number }) => {
    scoresRef.current = scores;
    hasReceivedScoreRef.current = true;
    setAttention(Math.round(scores.attention));
    setPosture(Math.round(scores.posture));
  }, []);

  const stopMetricsLoop = useCallback(() => {
    if (metricsIntervalRef.current) {
      clearInterval(metricsIntervalRef.current);
      metricsIntervalRef.current = null;
    }
  }, []);

  const sendMetrics = useCallback(async () => {
    if (!cameraOnRef.current || !hasReceivedScoreRef.current) return;
    const token = tokenRef.current;
    const id = userIdRef.current;
    if (!token || !id) return;

    const attentionVal = scoresRef.current.attention;
    const postureVal = scoresRef.current.posture;

    try {
      await fetch(`${API_PREFIX}/api/metrics`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          meetingId,
          userId: id,
          attention: attentionVal,
          posture: postureVal,
          window: 5,
        }),
      });
    } catch (err) {
      console.warn('Metrics update failed', err);
    }
  }, [meetingId]);

  const startMetricsLoop = useCallback(() => {
    if (metricsIntervalRef.current) return;
    metricsIntervalRef.current = setInterval(sendMetrics, 5000);
  }, [sendMetrics]);

  useEffect(() => {
    if (!userId || !meetingId) return;

    let cancelled = false;
    let activeVideoClient: StreamVideoClient | null = null;
    let activeChatClient: StreamChat | null = null;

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

      const gqlRes = await fetch(`${API_PREFIX}/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appToken}`,
        },
        body: JSON.stringify({ query: `{ getUserbyId { id name ImagePath role } }` }),
      });
      const gqlJson = await gqlRes.json();
      if (gqlJson.errors || !gqlJson.data?.getUserbyId) {
        throw new Error(gqlJson.errors?.[0]?.message || 'Failed to load user profile');
      }
      const user = gqlJson.data.getUserbyId;

      const meetingRes = await fetch(`${API_PREFIX}/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appToken}`,
        },
        body: JSON.stringify({
          query: `{ getMeetingById(id: ${Number(meetingId)}) { id hostId meetingDuration startTime } }`,
        }),
      });
      const meetingJson = await meetingRes.json();
      if (meetingJson.errors || !meetingJson.data?.getMeetingById) {
        throw new Error(meetingJson.errors?.[0]?.message || 'Meeting not found or access denied');
      }
      const meeting = meetingJson.data.getMeetingById;

      if (cancelled) return;

      const role = meeting.hostId === user.id ? 'Host' : 'User';
      userIdRef.current = user.id;
      userRoleRef.current = role;
      setUserIdNumber(user.id);
      setUserRole(role);
      setMeetingTotalDuration((Number(meeting.meetingDuration) || 30) * 60);

      const parsedStart = parseTimestamp(meeting.startTime);
      setMeetingStartTime(Number.isNaN(parsedStart) ? Date.now() : parsedStart);

      const joinRes = await fetch(`${API_PREFIX}/api/JoinMeeting`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appToken}`,
        },
        body: JSON.stringify({ meetingId: Number(meetingId) }),
      });
      if (!joinRes.ok) {
        const errBody = await joinRes.json().catch(() => ({}));
        throw new Error(errBody.message || 'Failed to join meeting session');
      }

      const payload = await joinRes.json();
      if (!payload?.token) {
        throw new Error('Stream authentication token was not returned by the server');
      }

      if (cancelled) return;

      const cleanImage = getAssetUrl(user.ImagePath) ?? undefined;
      const streamUser = {
        id: String(user.id),
        name: user.name,
        ...(cleanImage ? { image: cleanImage } : {}),
      };

      const vClient = StreamVideoClient.getOrCreateInstance({
        apiKey: STREAM_API_KEY,
        user: streamUser,
        token: payload.token,
      });

      const cClient = StreamChat.getInstance(STREAM_API_KEY);
      if (cClient.userID !== String(user.id)) {
        if (cClient.userID) {
          await cClient.disconnectUser().catch(() => {});
        }
        await cClient.connectUser(streamUser, payload.token);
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
    hasReceivedScoreRef.current = false;
    setAttention(0);
    setPosture(0);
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
  }, [meetingId]);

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

  const leaveSession = useCallback(async () => {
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

  // Keep global handlers in sync for any legacy callers & handle abrupt tab close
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
    <MeetingDataContext.Provider
      value={{
        posture,
        attention,
        meetingTotalDuration,
        meetingStartTime,
        userRole,
        videoRef,
        faceBoxRef,
        onScores,
        notifyCameraOff,
        notifyCameraOn,
        leaveSession,
      }}
    >
      <Chat client={chatClient} theme="str-chat__theme-light">
        <StreamVideo client={videoClient}>{children}</StreamVideo>
      </Chat>
    </MeetingDataContext.Provider>
  );
}
