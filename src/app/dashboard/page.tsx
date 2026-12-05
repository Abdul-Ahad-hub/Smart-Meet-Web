'use client';

import { Suspense, useEffect, useState } from 'react';
import {
  Video,
  Plus,
  BarChart3,
  Share,
  Calendar,
  Clock,
  Settings,
  Search,
  ArrowLeft,
  CalendarPlus,
  Menu,
  X,
  AlertCircle,
  Check,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import axios from 'axios';
import { useRouter, useSearchParams } from 'next/navigation';
import Loader from '@/components/ui/loader';
import { API_PREFIX, getAssetUrl } from '@/constants/api';
import { computeMeetingEngagement, parseTimestamp } from '@/lib/engagement';

interface MeetingParticipantDto {
  id: number;
  avgAttention: number;
  avgGaze: number;
  avgFace: number;
}

interface Meeting {
  id: string;
  name: string;
  startTime: string;
  Engagment: number;
  meetingDuration: number;
  participants?: MeetingParticipantDto[];
}

interface User {
  id: number;
  name: string;
  ImagePath?: string | null;
}

interface Member {
  id: number;
  joinedAt: string;
  user: User;
}

interface Owner {
  id: number;
  name: string;
  ImagePath?: string | null;
}

interface OrganizationData {
  id: number;
  name: string;
  description: string;
  organizationCode: string;
  createAt: string;
  ownerId: number;
  totalParticipants: number;
  owner: Owner;
  meeting: Meeting[];
  members: Member[];
}

function AvatarBadge({ name, imagePath }: { name: string; imagePath?: string | null }) {
  const url = getAssetUrl(imagePath);
  return (
    <div
      className="w-10 h-10 bg-gradient-royal-wine rounded-xl flex items-center justify-center text-white font-semibold text-sm shrink-0 overflow-hidden shadow-sm"
      style={
        url
          ? {
              backgroundImage: `url(${url})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {}
      }
    >
      {!url && name?.[0]?.toUpperCase()}
    </div>
  );
}

function DashboardContent() {
  const [showCodeMenu, setShowCodeMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedView, setSelectedView] = useState<'meetings' | 'members'>('meetings');
  const router = useRouter();
  const searchParams = useSearchParams();
  const [userId, setUserId] = useState<number | null>(null);
  const [organId, setOrganId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [data, setData] = useState<OrganizationData | null>(null);
  const [admin, setAdmin] = useState<Owner | null>(null);
  const [member, setMember] = useState<Member[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [upcoming, setUpcomings] = useState<Meeting[]>([]);
  const [running, setRunningMeetings] = useState<Meeting[]>([]);
  const [organizationCode, setOrganizationCode] = useState<string | null>(null);

  useEffect(() => {
    const uid = Number(searchParams.get('userId'));
    const oid = Number(searchParams.get('organizationId'));
    setUserId(Number.isNaN(uid) ? null : uid);
    setOrganId(Number.isNaN(oid) || oid <= 0 ? null : oid);
    if (!oid || Number.isNaN(oid)) {
      setFetchError('Missing organization ID.');
      setLoading(false);
    }
  }, [searchParams]);

  const fetchData = async (targetOrgId: number) => {
    setLoading(true);
    setFetchError('');
    const query = `{
      getOrganizationbyId(id: ${targetOrgId}) {
        id name description organizationCode createAt ownerId totalParticipants
        owner { id name ImagePath }
        meeting {
          id name startTime Engagment meetingDuration
          participants {
            id avgAttention avgGaze avgFace
          }
        }
        members { id joinedAt user { id name ImagePath } }
      }
    }`;

    try {
      const result = await axios.post(
        `${API_PREFIX}/graphql`,
        { query },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );

      const org = result.data?.data?.getOrganizationbyId;
      if (!org) {
        setFetchError('Organization not found or access denied.');
        return;
      }

      setAdmin(org.owner);
      setData(org);
      setOrganizationCode(org.organizationCode);
      setMember(org.members ?? []);

      const meetingData: Meeting[] = org.meeting ?? [];
      const sorted = [...meetingData].sort(
        (a, b) => parseTimestamp(b.startTime) - parseTimestamp(a.startTime)
      );
      setMeetings(sorted);

      const nowMs = Date.now();
      const upComings = meetingData
        .filter((item) => parseTimestamp(item.startTime) > nowMs)
        .sort((a, b) => parseTimestamp(a.startTime) - parseTimestamp(b.startTime))
        .slice(0, 4);
      setUpcomings(upComings);

      const onGo = meetingData.filter((item) => {
        const startMs = parseTimestamp(item.startTime);
        const endMs = startMs + Number(item.meetingDuration) * 60000;
        return nowMs >= startMs && nowMs <= endMs;
      });
      setRunningMeetings(onGo);
    } catch (err) {
      console.error('[Dashboard Error]:', err);
      setFetchError('Failed to load organization dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (organId) {
      fetchData(organId);
    }
  }, [organId]);

  function createMeeting() {
    router.push(`/create-meeting?userId=${userId}&organizationId=${organId}`);
  }

  function joinMeeting(meetingId: string) {
    router.push(`/join?meetingId=${meetingId}&organizationId=${organId}`);
  }

  async function changeOrganizationCode() {
    if (!organId) return;
    try {
      const result = await axios.get(`${API_PREFIX}/api/changeOrganizationCode/${organId}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      setOrganizationCode(result.data.organizationCode);
    } catch (err) {
      console.error('[Error changing code]:', err);
    }
  }

  function copyCode() {
    if (!organizationCode) return;
    navigator.clipboard.writeText(organizationCode).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  }

  function getRemainingMinutes(startTime: string | number, meetingDuration: number): number {
    const startMs = parseTimestamp(startTime);
    const endMs = startMs + Number(meetingDuration) * 60000;
    const left = endMs - Date.now();
    return left > 0 ? Math.ceil(left / 60000) : 0;
  }

  function findStatus(startTime: string | Date | number, duration: number): string {
    const nowMs = Date.now();
    const startMs = parseTimestamp(startTime);
    if (Number.isNaN(startMs)) return 'invalid';
    const endMs = startMs + duration * 60000;
    if (nowMs >= endMs) return 'completed';
    if (nowMs < startMs) return 'upcoming';
    return 'in-progress';
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'text-emerald-700 bg-emerald-50';
      case 'upcoming':
        return 'text-brand bg-brand-soft';
      case 'in-progress':
        return 'text-accent-teal bg-accent-teal-soft';
      default:
        return 'text-muted-ink bg-slate-100';
    }
  };

  const getEngagementColor = (engagement: number) => {
    if (engagement >= 80) return 'text-emerald-600';
    if (engagement >= 60) return 'text-brand';
    if (engagement >= 40) return 'text-amber-600';
    return 'text-rose-600';
  };

  const getEngagementBarColor = (engagement: number) => {
    if (engagement >= 80) return 'bg-emerald-500';
    if (engagement >= 60) return 'bg-brand';
    if (engagement >= 40) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  function formatMeetingTime(meetingTime: string | number | Date): string {
    const date = new Date(parseTimestamp(meetingTime));
    if (Number.isNaN(date.getTime())) return 'Invalid Date';
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const pad = (n: number) => n.toString().padStart(2, '0');
    const timeStr = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    if (date.toDateString() === now.toDateString()) return `Today at ${timeStr}`;
    if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow at ${timeStr}`;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    if (date >= weekStart && date <= weekEnd) return `${dayNames[date.getDay()]} at ${timeStr}`;
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${timeStr}`;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex justify-center items-center">
        <Loader label="Loading dashboard..." />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 card-shadow border border-slate-200 text-center">
          <div className="w-14 h-14 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-7 h-7 text-rose-600" />
          </div>
          <h2 className="text-xl font-bold text-ink mb-2">Unable to Load Organization</h2>
          <p className="text-sm text-muted-ink mb-6">{fetchError}</p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => router.push('/main')} className="flex-1 rounded-xl">
              Back to Hub
            </Button>
            {organId && (
              <Button
                onClick={() => fetchData(organId)}
                className="flex-1 bg-brand hover:bg-brand-hover text-white rounded-xl"
              >
                Retry
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = Boolean(admin && userId && admin.id === userId);
  const queryLower = searchQuery.trim().toLowerCase();
  const filteredMeetings = meetings.filter((m) =>
    m.name.toLowerCase().includes(queryLower)
  );
  const filteredMembers = member.filter((m) =>
    m.user.name.toLowerCase().includes(queryLower)
  );
  const hasNoMeetings = meetings.length === 0;

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden">
      <div className="absolute top-20 left-20 w-96 h-96 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-40 right-20 w-80 h-80 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

      <nav className="bg-white/90 backdrop-blur-xl border-b border-slate-200/80 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div
              className="flex items-center space-x-3 flex-shrink-0 cursor-pointer"
              onClick={() => router.push('/main')}
            >
              <div className="w-9 h-9 bg-gradient-royal-wine rounded-xl flex items-center justify-center shadow-sm">
                <Video className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-ink">
                Smart<span className="text-gradient">Meet</span>
              </span>
            </div>

            <div className="hidden lg:flex items-center space-x-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search meetings or members..."
                  className="pl-9 pr-4 py-2 w-64 bg-slate-100/80 border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>

              {isAdmin && (
                <Button
                  className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-xl font-semibold shadow-sm"
                  onClick={createMeeting}
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Create Meeting
                </Button>
              )}

              {isAdmin && organizationCode && (
                <div className="relative">
                  <Button
                    variant="outline"
                    className="border-slate-200 text-ink hover:border-brand hover:text-brand px-4 py-2 rounded-xl font-semibold"
                    onClick={() => setShowCodeMenu((v) => !v)}
                  >
                    <Share className="w-4 h-4 mr-1.5" />
                    Invite Code
                  </Button>
                  {showCodeMenu && (
                    <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 py-2.5 z-50">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="font-semibold text-ink text-xs uppercase tracking-wider mb-1">
                          Organization Code
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm text-ink font-mono font-semibold">
                            {organizationCode}
                          </p>
                          <button
                            onClick={copyCode}
                            className="text-xs font-medium text-brand hover:text-accent-teal flex items-center gap-1"
                          >
                            {copiedCode ? (
                              <>
                                <Check className="w-3.5 h-3.5" /> Copied
                              </>
                            ) : (
                              'Copy'
                            )}
                          </button>
                        </div>
                      </div>
                      <button
                        onClick={changeOrganizationCode}
                        className="w-full text-left px-4 py-2 text-muted-ink hover:bg-slate-50 hover:text-brand transition-colors flex items-center text-sm"
                      >
                        <RefreshCw className="w-4 h-4 mr-2.5" />
                        Regenerate Code
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              className="lg:hidden w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 text-muted-ink hover:bg-slate-100"
              onClick={() => setShowMobileMenu((v) => !v)}
            >
              {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {showMobileMenu && (
            <div className="lg:hidden pb-4 pt-3 space-y-3 border-t border-slate-200">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search meetings or members..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <div className="flex flex-col gap-2">
                {isAdmin && (
                  <Button
                    className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl font-semibold"
                    onClick={createMeeting}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create Meeting
                  </Button>
                )}
                {isAdmin && organizationCode && (
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-muted-ink uppercase">
                        Invite Code
                      </p>
                      <p className="text-sm font-mono text-ink font-semibold">
                        {organizationCode}
                      </p>
                    </div>
                    <button
                      onClick={changeOrganizationCode}
                      className="text-xs text-brand font-medium flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Rotate
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
        <div className="mb-8">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push('/main')}
                className="text-muted-ink hover:text-brand mb-2 -ml-2"
              >
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back to organizations
              </Button>
              <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-1.5">
                {data?.name || 'Organization'}
              </h1>
              {data?.description && (
                <p className="text-base text-muted-ink">{data.description}</p>
              )}
            </div>

            <div className="flex-shrink-0">
              <div className="bg-white rounded-2xl p-1 shadow-sm border border-slate-200 inline-flex">
                <button
                  onClick={() => setSelectedView('meetings')}
                  className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
                    selectedView === 'meetings'
                      ? 'bg-brand text-white shadow-sm'
                      : 'text-muted-ink hover:text-brand'
                  }`}
                >
                  Meetings
                </button>
                <button
                  onClick={() => setSelectedView('members')}
                  className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
                    selectedView === 'members'
                      ? 'bg-brand text-white shadow-sm'
                      : 'text-muted-ink hover:text-brand'
                  }`}
                >
                  Members ({member.length + (admin ? 1 : 0)})
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Running meetings */}
        {running.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
            {running.map((stat) => (
              <div
                key={stat.id}
                className="bg-white rounded-3xl p-5 card-shadow border border-teal-200/80 hover:card-shadow-hover transition-all"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 bg-accent-teal-soft rounded-2xl flex items-center justify-center">
                    <Video className="w-5 h-5 text-accent-teal" />
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full text-rose-700 bg-rose-50">
                    {getRemainingMinutes(stat.startTime, stat.meetingDuration)}m left
                  </span>
                </div>
                <p className="font-semibold text-ink mb-4 truncate">{stat.name}</p>
                <Button
                  className="w-full bg-accent-teal hover:bg-accent-teal-hover text-white rounded-xl font-semibold text-sm"
                  onClick={() => joinMeeting(stat.id)}
                >
                  Join Meeting
                </Button>
              </div>
            ))}
          </div>
        )}

        {selectedView === 'meetings' &&
          (hasNoMeetings ? (
            <div className="flex items-center justify-center py-14">
              <div className="text-center max-w-xl bg-white rounded-3xl p-10 card-shadow border border-slate-200/80">
                <div className="w-20 h-20 bg-brand-soft rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <CalendarPlus className="w-10 h-10 text-brand" />
                </div>
                <h2 className="text-2xl font-bold text-ink mb-3">No Meetings Yet</h2>
                <p className="text-muted-ink mb-7">
                  {isAdmin
                    ? 'Schedule your first meeting to start video calls and automated engagement analytics.'
                    : 'No meetings have been scheduled yet. Check back later or contact your organization admin.'}
                </p>
                {isAdmin && (
                  <Button
                    className="bg-gradient-royal-wine hover:opacity-95 text-white px-7 h-12 rounded-xl font-semibold shadow-lg shadow-indigo-600/20"
                    onClick={createMeeting}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create First Meeting
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 mb-8">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-3xl card-shadow border border-slate-200/80 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-ink">Meetings</h2>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-muted-ink">
                      {filteredMeetings.length} total
                    </span>
                  </div>

                  {/* Desktop table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70">
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Meeting
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Date
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Duration
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Engagement
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredMeetings.map((meet) => {
                          const status = findStatus(meet.startTime, meet.meetingDuration);
                          const engagement = computeMeetingEngagement(meet.participants ?? []);
                          return (
                            <tr key={meet.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-4 px-6">
                                <div className="font-semibold text-ink text-sm">{meet.name}</div>
                                <div className="text-xs text-muted-ink">
                                  {meet.meetingDuration} min
                                </div>
                              </td>
                              <td className="py-4 px-6 text-muted-ink text-sm">
                                {new Date(parseTimestamp(meet.startTime)).toLocaleDateString()}
                              </td>
                              <td className="py-4 px-6 text-muted-ink text-sm">
                                {meet.meetingDuration} min
                              </td>
                              <td className="py-4 px-6">
                                {status === 'upcoming' ? (
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                      'upcoming'
                                    )}`}
                                  >
                                    Upcoming
                                  </span>
                                ) : status === 'in-progress' ? (
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                      'in-progress'
                                    )}`}
                                  >
                                    Live
                                  </span>
                                ) : engagement === 0 ? (
                                  <span className="text-xs text-slate-400 italic">No data</span>
                                ) : (
                                  <div className="flex items-center space-x-2">
                                    <div className="w-20 bg-slate-100 rounded-full h-2 overflow-hidden">
                                      <div
                                        className={`h-2 rounded-full ${getEngagementBarColor(
                                          engagement
                                        )}`}
                                        style={{ width: `${engagement}%` }}
                                      />
                                    </div>
                                    <span
                                      className={`font-semibold text-sm ${getEngagementColor(
                                        engagement
                                      )}`}
                                    >
                                      {engagement}%
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-6">
                                {status === 'in-progress' ? (
                                  <Button
                                    size="sm"
                                    className="bg-accent-teal hover:bg-accent-teal-hover text-white rounded-xl text-xs"
                                    onClick={() => joinMeeting(meet.id)}
                                  >
                                    <Video className="w-3.5 h-3.5 mr-1.5" />
                                    Join
                                  </Button>
                                ) : status === 'upcoming' ? (
                                  isAdmin ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="text-brand border-brand/25 hover:bg-brand hover:text-white rounded-xl text-xs"
                                      onClick={() =>
                                        router.push(
                                          `/create-meeting?edit=${meet.id}&userId=${userId}&organizationId=${organId}`
                                        )
                                      }
                                    >
                                      <Settings className="w-3.5 h-3.5 mr-1.5" />
                                      Edit
                                    </Button>
                                  ) : (
                                    <span className="text-xs text-muted-ink">Scheduled</span>
                                  )
                                ) : (
                                  <Button
                                    size="sm"
                                    className="bg-brand hover:bg-brand-hover text-white rounded-xl text-xs"
                                    onClick={() => router.push(`/reports/${meet.id}`)}
                                  >
                                    <BarChart3 className="w-3.5 h-3.5 mr-1.5" />
                                    Report
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile cards */}
                  <div className="sm:hidden divide-y divide-slate-100">
                    {filteredMeetings.map((meet) => {
                      const status = findStatus(meet.startTime, meet.meetingDuration);
                      const engagement = computeMeetingEngagement(meet.participants ?? []);
                      return (
                        <div key={meet.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold text-ink text-sm">{meet.name}</p>
                              <p className="text-xs text-muted-ink">
                                {new Date(parseTimestamp(meet.startTime)).toLocaleDateString()} ·{' '}
                                {meet.meetingDuration} min
                              </p>
                            </div>
                            {status === 'upcoming' ? (
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusColor(
                                  'upcoming'
                                )}`}
                              >
                                Upcoming
                              </span>
                            ) : status === 'in-progress' ? (
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusColor(
                                  'in-progress'
                                )}`}
                              >
                                Live
                              </span>
                            ) : engagement === 0 ? (
                              <span className="text-xs text-slate-400 italic">No data</span>
                            ) : (
                              <span className={`font-semibold text-xs ${getEngagementColor(engagement)}`}>
                                {engagement}%
                              </span>
                            )}
                          </div>
                          {status === 'in-progress' ? (
                            <Button
                              size="sm"
                              className="w-full bg-accent-teal hover:bg-accent-teal-hover text-white rounded-xl"
                              onClick={() => joinMeeting(meet.id)}
                            >
                              Join Meeting
                            </Button>
                          ) : status === 'upcoming' ? (
                            isAdmin ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full border-brand/30 text-brand rounded-xl"
                                onClick={() =>
                                  router.push(
                                    `/create-meeting?edit=${meet.id}&userId=${userId}&organizationId=${organId}`
                                  )
                                }
                              >
                                Edit Meeting
                              </Button>
                            ) : null
                          ) : (
                            <Button
                              size="sm"
                              className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl"
                              onClick={() => router.push(`/reports/${meet.id}`)}
                            >
                              View Report
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-1">
                <div className="bg-white rounded-3xl p-6 card-shadow border border-slate-200/80">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="text-lg font-bold text-ink">Upcoming</h3>
                    <Calendar className="w-5 h-5 text-brand" />
                  </div>
                  {upcoming.length > 0 ? (
                    <div className="space-y-3">
                      {upcoming.map((meet) => (
                        <div
                          key={meet.id}
                          className="p-3.5 rounded-2xl bg-slate-50/70 hover:bg-brand-soft/60 border border-slate-100 hover:border-brand/20 transition-colors cursor-pointer"
                          onClick={() => joinMeeting(meet.id)}
                        >
                          <h4 className="font-semibold text-ink text-sm">{meet.name}</h4>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-ink">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-brand" />
                              {formatMeetingTime(meet.startTime)}
                            </span>
                            <span>{meet.meetingDuration} min</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
                      <p className="text-sm text-muted-ink">No upcoming meetings</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

        {selectedView === 'members' && (
          <div className="bg-white rounded-3xl card-shadow border border-slate-200/80 overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-ink mb-1">Members</h3>
              <p className="text-sm text-muted-ink">
                People with access to {data?.name || 'this organization'}
              </p>
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70">
                    <th className="text-left py-4 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                      Member
                    </th>
                    <th className="text-left py-4 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                      Joined
                    </th>
                    <th className="text-left py-4 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                      Role
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admin && (
                    <tr className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center space-x-3">
                          <AvatarBadge name={admin.name} imagePath={admin.ImagePath} />
                          <div>
                            <div className="font-semibold text-ink">{admin.name}</div>
                            <div className="text-xs text-muted-ink">Organization Owner</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm text-muted-ink">
                        {data && new Date(parseTimestamp(data.createAt)).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-brand-soft text-brand">
                          Host
                        </span>
                      </td>
                    </tr>
                  )}
                  {filteredMembers.map((participant) => (
                    <tr key={participant.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center space-x-3">
                          <AvatarBadge
                            name={participant.user.name}
                            imagePath={participant.user.ImagePath}
                          />
                          <div>
                            <div className="font-semibold text-ink">
                              {participant.user.name}
                            </div>
                            <div className="text-xs text-muted-ink">Participant</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm text-muted-ink">
                        {new Date(parseTimestamp(participant.joinedAt)).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-muted-ink">
                          Member
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="sm:hidden divide-y divide-slate-100">
              {admin && (
                <div className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <AvatarBadge name={admin.name} imagePath={admin.ImagePath} />
                    <div>
                      <p className="font-semibold text-ink text-sm">{admin.name}</p>
                      <p className="text-xs text-muted-ink">
                        {data && new Date(parseTimestamp(data.createAt)).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-soft text-brand">
                    Host
                  </span>
                </div>
              )}
              {filteredMembers.map((participant) => (
                <div key={participant.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <AvatarBadge
                      name={participant.user.name}
                      imagePath={participant.user.ImagePath}
                    />
                    <div>
                      <p className="font-semibold text-ink text-sm">{participant.user.name}</p>
                      <p className="text-xs text-muted-ink">
                        {new Date(parseTimestamp(participant.joinedAt)).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-muted-ink">
                    Member
                  </span>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-100">
              <p className="text-xs text-muted-ink">
                Showing {filteredMembers.length + (admin ? 1 : 0)} members
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface flex justify-center items-center">
          <Loader label="Loading dashboard..." />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
