'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Video,
  Mic,
  MicOff,
  VideoOff,
  Loader2,
  AlertCircle,
  Clock,
  ArrowLeft,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '../context/AuthContext';
import { API_PREFIX, getAssetUrl } from '@/constants/api';
import { parseTimestamp } from '@/lib/engagement';
import Loader from '@/components/ui/loader';

interface UserData {
  id: number;
  name: string;
  email: string;
  ImagePath?: string | null;
}

interface MeetingData {
  id: string;
  name: string;
  startTime: string;
  meetingDuration: number;
  organization: {
    name: string;
  };
}

function JoinMeetingContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isLoggedIn, authLoading } = useAuth();

  const meetingId = searchParams.get('meetingId');
  const organizationId = searchParams.get('organizationId');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [userData, setUserData] = useState<UserData | null>(null);
  const [meetingData, setMeetingData] = useState<MeetingData | null>(null);
  const [meetingNotStarted, setMeetingNotStarted] = useState(false);
  const [timeUntilStart, setTimeUntilStart] = useState('');
  const [notAuthorized, setNotAuthorized] = useState(false);

  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!isLoggedIn) {
      const target = `/join?meetingId=${meetingId || ''}&organizationId=${organizationId || ''}`;
      router.push(`/auth?redirect=${encodeURIComponent(target)}`);
      return;
    }

    if (!meetingId || !organizationId) {
      setError('Invalid meeting link. Missing meetingId or organizationId.');
      setIsLoading(false);
      return;
    }

    fetchUserAndMeetingData();
  }, [authLoading, isLoggedIn, meetingId, organizationId]);

  const stopVideo = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
  };

  const startVideo = async () => {
    setCameraError('');
    try {
      stopVideo();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      streamRef.current = stream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      setCameraError('Could not access camera. Check browser permissions.');
      setIsVideoEnabled(false);
    }
  };

  useEffect(() => {
    if (isVideoEnabled && !meetingNotStarted && !notAuthorized) {
      startVideo();
    } else {
      stopVideo();
    }

    return () => {
      stopVideo();
    };
  }, [isVideoEnabled, meetingNotStarted, notAuthorized]);

  useEffect(() => {
    if (!meetingData || !meetingNotStarted) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const startTimeMs = parseTimestamp(meetingData.startTime);
      const diff = startTimeMs - now;

      if (diff <= 0 || Number.isNaN(diff)) {
        setMeetingNotStarted(false);
        clearInterval(interval);
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (hours > 0) setTimeUntilStart(`${hours}h ${minutes}m`);
      else if (minutes > 0) setTimeUntilStart(`${minutes}m ${seconds}s`);
      else setTimeUntilStart(`${seconds}s`);
    }, 1000);

    return () => clearInterval(interval);
  }, [meetingData, meetingNotStarted]);

  const fetchUserAndMeetingData = async () => {
    setIsLoading(true);
    setError('');

    try {
      const appToken = localStorage.getItem('token');
      if (!appToken) {
        const target = `/join?meetingId=${meetingId || ''}&organizationId=${organizationId || ''}`;
        router.push(`/auth?redirect=${encodeURIComponent(target)}`);
        return;
      }

      const userRes = await fetch(`${API_PREFIX}/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appToken}`,
        },
        body: JSON.stringify({ query: `{ getUserbyId { id name email ImagePath } }` }),
      });

      const userJson = await userRes.json();
      if (userJson.errors || !userJson.data?.getUserbyId) {
        setError('Failed to load user profile');
        return;
      }
      const user = userJson.data.getUserbyId;
      setUserData(user);

      const orgRes = await fetch(`${API_PREFIX}/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appToken}`,
        },
        body: JSON.stringify({
          query: `{ getOrganizationbyId(id: ${Number(organizationId)}) { ownerId members { id user { id } } } }`,
        }),
      });

      const orgJson = await orgRes.json();
      if (orgJson.errors || !orgJson.data?.getOrganizationbyId) {
        setError('Organization not found or access denied');
        return;
      }

      const org = orgJson.data.getOrganizationbyId;
      const isOwner = org.ownerId === user.id;
      const isMember = org.members.some(
        (m: { user: { id: number } }) => m.user.id === user.id
      );

      if (!isOwner && !isMember) {
        setNotAuthorized(true);
        return;
      }

      const meetingRes = await fetch(`${API_PREFIX}/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${appToken}`,
        },
        body: JSON.stringify({
          query: `{ getMeetingById(id: ${Number(meetingId)}) { id name startTime meetingDuration organization { name } } }`,
        }),
      });

      const meetingJson = await meetingRes.json();
      if (meetingJson.errors || !meetingJson.data?.getMeetingById) {
        setError('Meeting not found');
        return;
      }

      const meeting = meetingJson.data.getMeetingById;
      setMeetingData(meeting);

      const startMs = parseTimestamp(meeting.startTime);
      if (!Number.isNaN(startMs) && Date.now() < startMs) {
        setMeetingNotStarted(true);
      }
    } catch (err) {
      console.error('[Error fetching data]:', err);
      setError('Failed to load meeting. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinMeeting = () => {
    if (!userData) return;
    setIsJoining(true);

    sessionStorage.setItem(
      'meetingPreferences',
      JSON.stringify({
        micEnabled: isMicEnabled,
        videoEnabled: isVideoEnabled,
      })
    );

    stopVideo();
    router.push(`/meeting?userId=${userData.id}&meetingId=${meetingId}`);
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader label="Loading meeting lobby..." />
      </div>
    );
  }

  if (notAuthorized) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 card-shadow border border-slate-200/80 text-center">
          <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <ShieldAlert className="w-8 h-8 text-rose-600" />
          </div>
          <h1 className="text-2xl font-bold text-ink mb-2">Access Denied</h1>
          <p className="text-sm text-muted-ink mb-6">
            You are not a member of the organization that owns this meeting.
          </p>
          <Button
            onClick={() => router.push('/main')}
            className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl h-11 font-semibold"
          >
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (error && !meetingData) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 card-shadow border border-slate-200/80 text-center">
          <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-8 h-8 text-rose-600" />
          </div>
          <h1 className="text-2xl font-bold text-ink mb-2">Unable to Load Meeting</h1>
          <p className="text-sm text-muted-ink mb-6">{error}</p>
          <Button
            onClick={() => router.push('/main')}
            className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl h-11 font-semibold"
          >
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (meetingNotStarted && meetingData) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4 relative overflow-hidden">
        <div className="absolute top-20 left-20 w-72 h-72 bg-brand/5 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-accent-teal/5 rounded-full blur-3xl animate-float" />

        <div className="w-full max-w-xl relative">
          <div className="bg-white rounded-3xl p-10 card-shadow border border-slate-200/80 text-center">
            <div className="w-20 h-20 bg-brand-soft rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Clock className="w-10 h-10 text-brand" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-2">
              Meeting Hasn&apos;t Started Yet
            </h1>
            <p className="text-base text-muted-ink mb-6">
              <span className="font-semibold text-brand">{meetingData.name}</span> begins in
            </p>

            <div className="bg-slate-50 rounded-2xl p-6 mb-6 border border-slate-200">
              <div className="text-4xl sm:text-5xl font-bold text-gradient mb-2 tabular-nums">
                {timeUntilStart || '...'}
              </div>
              <p className="text-xs text-muted-ink">
                Scheduled for{' '}
                {new Date(parseTimestamp(meetingData.startTime)).toLocaleString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>

            <Button
              onClick={() => router.push('/main')}
              className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-12 rounded-xl font-semibold"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const avatarUrl = getAssetUrl(userData?.ImagePath);

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden">
      <div className="absolute top-20 left-20 w-72 h-72 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

      <nav className="bg-white/90 backdrop-blur-xl border-b border-slate-200/80 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 bg-gradient-royal-wine rounded-xl flex items-center justify-center shadow-sm">
              <Video className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-ink">
              Smart<span className="text-gradient">Meet</span>
            </span>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              stopVideo();
              router.push('/main');
            }}
            className="text-muted-ink hover:text-ink"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 py-10 relative">
        <div className="grid lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-3xl p-6 sm:p-8 card-shadow border border-slate-200/80">
            <div className="aspect-video bg-slate-900 rounded-2xl mb-6 relative overflow-hidden">
              {isVideoEnabled ? (
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover transform scale-x-[-1]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950/40 to-slate-900">
                  <div className="text-center">
                    <div
                      className="w-28 h-28 bg-gradient-royal-wine rounded-full flex items-center justify-center text-white text-4xl font-bold mx-auto mb-3 ring-4 ring-white/10"
                      style={
                        avatarUrl
                          ? {
                              backgroundImage: `url(${avatarUrl})`,
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                            }
                          : {}
                      }
                    >
                      {!avatarUrl && userData?.name?.[0]?.toUpperCase()}
                    </div>
                    <p className="text-white text-base font-semibold">{userData?.name}</p>
                    <p className="text-slate-400 text-xs mt-1">Camera is turned off</p>
                  </div>
                </div>
              )}
            </div>

            {cameraError && (
              <p className="text-xs text-rose-600 text-center mb-4">{cameraError}</p>
            )}

            <div className="flex justify-center gap-4">
              <Button
                type="button"
                onClick={() => setIsMicEnabled((v) => !v)}
                className={`w-14 h-14 rounded-full transition-all ${
                  isMicEnabled
                    ? 'bg-slate-100 hover:bg-slate-200 text-ink border border-slate-300'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
                title={isMicEnabled ? 'Mute mic' : 'Enable mic'}
              >
                {isMicEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </Button>

              <Button
                type="button"
                onClick={() => setIsVideoEnabled((v) => !v)}
                className={`w-14 h-14 rounded-full transition-all ${
                  isVideoEnabled
                    ? 'bg-slate-100 hover:bg-slate-200 text-ink border border-slate-300'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
                title={isVideoEnabled ? 'Turn off camera' : 'Turn on camera'}
              >
                {isVideoEnabled ? (
                  <Video className="w-5 h-5" />
                ) : (
                  <VideoOff className="w-5 h-5" />
                )}
              </Button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 card-shadow border border-slate-200/80">
              <span className="inline-block px-3 py-1 rounded-full bg-brand-soft text-brand text-xs font-semibold mb-3">
                Pre-Join Lobby
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-5">
                Ready to join?
              </h1>

              {meetingData && (
                <div className="space-y-4 mb-6">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-muted-ink/70 mb-1">
                      Meeting
                    </p>
                    <p className="text-lg font-semibold text-ink">{meetingData.name}</p>
                  </div>

                  <div>
                    <p className="text-xs uppercase tracking-wider text-muted-ink/70 mb-1">
                      Organization
                    </p>
                    <p className="text-base font-medium text-ink">
                      {meetingData.organization.name}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <p className="text-xs text-muted-ink/70 mb-0.5">Start Time</p>
                      <p className="font-medium text-ink text-sm">
                        {new Date(parseTimestamp(meetingData.startTime)).toLocaleTimeString(
                          'en-US',
                          {
                            hour: '2-digit',
                            minute: '2-digit',
                          }
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-ink/70 mb-0.5">Duration</p>
                      <p className="font-medium text-ink text-sm">
                        {meetingData.meetingDuration} minutes
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <Button
                onClick={handleJoinMeeting}
                disabled={!userData || isJoining}
                className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-12 rounded-xl font-semibold text-base shadow-lg shadow-indigo-600/20 disabled:opacity-60"
              >
                {isJoining ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Joining...
                  </span>
                ) : (
                  'Join Meeting'
                )}
              </Button>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200/80">
              <h3 className="font-semibold text-ink text-sm mb-3">Before you join</h3>
              <ul className="space-y-2.5 text-sm text-muted-ink">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-accent-teal shrink-0" />
                  Check your camera and microphone preview
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-accent-teal shrink-0" />
                  Ensure balanced lighting for engagement tracking
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-accent-teal shrink-0" />
                  Use headphones if joining from a shared space
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function JoinMeeting() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface flex items-center justify-center">
          <Loader label="Loading meeting..." />
        </div>
      }
    >
      <JoinMeetingContent />
    </Suspense>
  );
}
