'use client';

import { useEffect, useState } from 'react';
import {
  Video,
  Plus,
  Users,
  Calendar,
  Clock,
  Loader2,
  LogOut,
  Search,
  Building2,
  UserPlus,
  Menu,
  X,
  AlertCircle,
  Radio,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import Loader from '@/components/ui/loader';
import { API_PREFIX } from '@/constants/api';
import { useAuth } from '../context/AuthContext';
import { parseTimestamp } from '@/lib/engagement';

interface Meeting {
  id: string;
  name: string;
  organizationId: number;
  startTime: string;
  meetingDuration: number;
}

interface Organization {
  id: number;
  name: string;
  description?: string;
  imagePath?: string;
  totalParticipants: number;
  createAt: string;
  ownerId: number;
  meeting: Meeting[];
}

interface MemberOrganization {
  organization: Organization;
}

interface UserData {
  id: number;
  name: string;
  email: string;
  ImagePath?: string;
  member: MemberOrganization[];
  ownedOrganizations: Organization[];
}

export default function MainHub() {
  const router = useRouter();
  const { logout } = useAuth();

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<UserData | null>(null);
  const [memberOrganizations, setMemberOrganizations] = useState<MemberOrganization[]>([]);
  const [ownOrganizations, setOwnOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [upcoming, setUpcoming] = useState<Meeting[]>([]);
  const [running, setRunning] = useState<Meeting[]>([]);
  const [buttonLoading, setButtonLoading] = useState<number | null>(null);

  const loadHub = async () => {
    setLoading(true);
    setFetchError('');
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/auth');
      return;
    }

    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    const query = `{
      getUserbyId {
        id name email ImagePath
        member {
          organization {
            id name totalParticipants createAt ownerId
            meeting(time: "${twoHoursAgo}", limit: 4) {
              id name organizationId startTime meetingDuration
            }
          }
        }
        ownedOrganizations {
          id name totalParticipants createAt ownerId
          meeting(time: "${twoHoursAgo}", limit: 4) {
            id name organizationId startTime meetingDuration
          }
        }
      }
    }`;

    try {
      const result = await axios.post(
        `${API_PREFIX}/graphql`,
        { query },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const user = result.data?.data?.getUserbyId;
      if (!user) {
        setFetchError('Session expired. Please sign in again.');
        return;
      }

      setData(user);
      const members = user.member ?? [];
      const owned = user.ownedOrganizations ?? [];
      setMemberOrganizations(members);
      setOwnOrganizations(owned);

      const allMeetings: Meeting[] = [
        ...members.flatMap((m: MemberOrganization) => m.organization?.meeting ?? []),
        ...owned.flatMap((o: Organization) => o.meeting ?? []),
      ];

      const upcomingMeetings: Meeting[] = [];
      const runningMeetings: Meeting[] = [];
      const nowMs = Date.now();

      allMeetings.forEach((item) => {
        const startMs = parseTimestamp(item.startTime);
        if (Number.isNaN(startMs)) return;
        const endMs = startMs + Number(item.meetingDuration) * 60000;
        if (nowMs >= startMs && nowMs <= endMs) runningMeetings.push(item);
        else if (nowMs < startMs) upcomingMeetings.push(item);
      });

      upcomingMeetings.sort(
        (a, b) => parseTimestamp(a.startTime) - parseTimestamp(b.startTime)
      );
      setUpcoming(upcomingMeetings);
      setRunning(runningMeetings);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        logout();
        router.push('/auth');
        return;
      }
      setFetchError('Unable to load organizations. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHub();
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/auth');
  };

  const handleViewOrganization = (userId: number, orgId: number) => {
    setButtonLoading(orgId);
    router.push(`/dashboard?userId=${userId}&organizationId=${orgId}`);
  };

  function formatMeetingTime(meetingTime: string | number | Date): string {
    const ms = parseTimestamp(meetingTime);
    const date = new Date(ms);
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
        <Loader label="Loading your workspace..." />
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
          <h2 className="text-xl font-bold text-ink mb-2">Could Not Load Hub</h2>
          <p className="text-sm text-muted-ink mb-6">{fetchError}</p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={handleLogout} className="flex-1 rounded-xl">
              Sign In Again
            </Button>
            <Button onClick={loadHub} className="flex-1 bg-brand hover:bg-brand-hover text-white rounded-xl">
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOwn = ownOrganizations.filter((o) =>
    o.name.toLowerCase().includes(normalizedQuery)
  );
  const filteredMember = memberOrganizations.filter((m) =>
    m.organization.name.toLowerCase().includes(normalizedQuery)
  );
  const hasNoOrganizations =
    ownOrganizations.length === 0 && memberOrganizations.length === 0;

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden">
      <div className="absolute top-20 left-20 w-96 h-96 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-40 right-20 w-80 h-80 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

      {/* Navbar */}
      <nav className="bg-white/90 backdrop-blur-xl border-b border-slate-200/80 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div
              className="flex items-center space-x-3 flex-shrink-0 cursor-pointer"
              onClick={() => router.push('/')}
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
                  placeholder="Filter organizations..."
                  className="pl-9 pr-4 py-2 w-64 bg-slate-100/80 border border-slate-200 rounded-xl text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all"
                />
              </div>

              <Button
                className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-xl font-semibold shadow-sm"
                onClick={() => router.push('/create-organization')}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Create Organization
              </Button>

              <Button
                variant="outline"
                className="border-slate-200 text-ink hover:border-brand hover:text-brand px-4 py-2 rounded-xl font-semibold"
                onClick={() => router.push('/join-organization')}
              >
                <UserPlus className="w-4 h-4 mr-1.5" />
                Join
              </Button>

              <div className="relative">
                <button
                  className="w-10 h-10 bg-gradient-royal-wine rounded-xl flex items-center justify-center text-white font-semibold shadow-sm hover:opacity-95 transition-opacity"
                  onClick={() => setShowProfileMenu((v) => !v)}
                  aria-label="Account menu"
                >
                  {data?.name?.[0]?.toUpperCase() || 'U'}
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="font-semibold text-ink text-sm">{data?.name || 'User'}</p>
                      <p className="text-xs text-muted-ink truncate">{data?.email || ''}</p>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition-colors flex items-center font-medium"
                    >
                      <LogOut className="w-4 h-4 mr-2.5" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex lg:hidden items-center space-x-2">
              <button
                className="w-9 h-9 bg-gradient-royal-wine rounded-xl flex items-center justify-center text-white font-semibold"
                onClick={() => setShowProfileMenu((v) => !v)}
              >
                {data?.name?.[0]?.toUpperCase() || 'U'}
              </button>
              <button
                className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 text-muted-ink hover:bg-slate-100"
                onClick={() => setShowMobileMenu((v) => !v)}
              >
                {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {showMobileMenu && (
            <div className="lg:hidden pb-4 pt-3 space-y-3 border-t border-slate-200">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter organizations..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl font-semibold"
                  onClick={() => router.push('/create-organization')}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Organization
                </Button>
                <Button
                  variant="outline"
                  className="w-full border-slate-200 text-ink rounded-xl font-semibold"
                  onClick={() => router.push('/join-organization')}
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Join Organization
                </Button>
              </div>
            </div>
          )}

          {showProfileMenu && (
            <div className="lg:hidden pb-3 border-t border-slate-200">
              <div className="pt-3">
                <div className="bg-white rounded-2xl shadow-md border border-slate-200 py-2">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="font-semibold text-ink text-sm">{data?.name || 'User'}</p>
                    <p className="text-xs text-muted-ink truncate">{data?.email || ''}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 flex items-center font-medium"
                  >
                    <LogOut className="w-4 h-4 mr-2.5" />
                    Logout
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-1.5">
            Welcome back, {data?.name || 'User'}
          </h1>
          <p className="text-base text-muted-ink">
            Manage your organizations, join live calls, and review engagement reports.
          </p>
        </div>

        {/* Live Now Banner */}
        {running.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              <Radio className="w-4 h-4 text-accent-teal animate-pulse" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-ink">
                Live Meetings Right Now
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {running.map((meet) => (
                <div
                  key={meet.id}
                  className="bg-white rounded-2xl p-5 card-shadow border border-teal-200/80 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent-teal-soft text-accent-teal mb-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-teal animate-pulse" />
                      Live
                    </span>
                    <p className="font-semibold text-ink truncate">{meet.name}</p>
                    <p className="text-xs text-muted-ink">{meet.meetingDuration} min</p>
                  </div>
                  <Button
                    size="sm"
                    className="bg-accent-teal hover:bg-accent-teal-hover text-white rounded-xl shrink-0"
                    onClick={() =>
                      router.push(
                        `/join?meetingId=${meet.id}&organizationId=${meet.organizationId}`
                      )
                    }
                  >
                    Join Now
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasNoOrganizations ? (
          <div className="flex items-center justify-center py-14">
            <div className="text-center max-w-xl bg-white rounded-3xl p-10 card-shadow border border-slate-200/80">
              <div className="w-20 h-20 bg-brand-soft rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Building2 className="w-10 h-10 text-brand" />
              </div>
              <h2 className="text-2xl font-bold text-ink mb-3">No Organizations Yet</h2>
              <p className="text-muted-ink mb-7">
                Create your first organization to start scheduling smart meetings, or join one using an invite code.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button
                  className="bg-gradient-royal-wine hover:opacity-95 text-white px-6 h-12 rounded-xl font-semibold shadow-lg shadow-indigo-600/20"
                  onClick={() => router.push('/create-organization')}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Organization
                </Button>
                <Button
                  variant="outline"
                  className="border-brand text-brand hover:bg-brand-soft px-6 h-12 rounded-xl font-semibold"
                  onClick={() => router.push('/join-organization')}
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Join Organization
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
            <div className="lg:col-span-2 space-y-6">
              {filteredOwn.length > 0 && (
                <div className="bg-white rounded-3xl card-shadow border border-slate-200/80 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-ink">Your Organizations</h2>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-soft text-brand">
                      {filteredOwn.length} owned
                    </span>
                  </div>

                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70">
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Organization
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Created
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Members
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredOwn.map((organ) => (
                          <tr
                            key={organ.id}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="py-4 px-6 font-semibold text-ink">{organ.name}</td>
                            <td className="py-4 px-6 text-sm text-muted-ink">
                              {new Date(parseTimestamp(organ.createAt)).toLocaleDateString()}
                            </td>
                            <td className="py-4 px-6 text-sm text-muted-ink">
                              <span className="inline-flex items-center gap-1.5">
                                <Users className="w-4 h-4 text-slate-400" />
                                {organ.totalParticipants}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <Button
                                size="sm"
                                className="bg-brand hover:bg-brand-hover text-white rounded-xl"
                                onClick={() => data && handleViewOrganization(data.id, organ.id)}
                                disabled={buttonLoading === organ.id}
                              >
                                {buttonLoading === organ.id ? (
                                  <span className="flex items-center gap-1.5">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    Opening...
                                  </span>
                                ) : (
                                  'Open Workspace'
                                )}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="sm:hidden divide-y divide-slate-100">
                    {filteredOwn.map((organ) => (
                      <div key={organ.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold text-ink">{organ.name}</p>
                            <p className="text-xs text-muted-ink">
                              {new Date(parseTimestamp(organ.createAt)).toLocaleDateString()}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs text-muted-ink">
                            <Users className="w-3.5 h-3.5" />
                            {organ.totalParticipants}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl"
                          onClick={() => data && handleViewOrganization(data.id, organ.id)}
                          disabled={buttonLoading === organ.id}
                        >
                          {buttonLoading === organ.id ? 'Opening...' : 'Open Workspace'}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {filteredMember.length > 0 && (
                <div className="bg-white rounded-3xl card-shadow border border-slate-200/80 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-ink">Joined Organizations</h2>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-accent-teal-soft text-accent-teal">
                      {filteredMember.length} joined
                    </span>
                  </div>

                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70">
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Organization
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Created
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Members
                          </th>
                          <th className="text-left py-3.5 px-6 text-xs font-semibold text-muted-ink uppercase tracking-wider">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredMember.map((m) => (
                          <tr
                            key={m.organization.id}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="py-4 px-6 font-semibold text-ink">
                              {m.organization.name}
                            </td>
                            <td className="py-4 px-6 text-sm text-muted-ink">
                              {new Date(parseTimestamp(m.organization.createAt)).toLocaleDateString()}
                            </td>
                            <td className="py-4 px-6 text-sm text-muted-ink">
                              <span className="inline-flex items-center gap-1.5">
                                <Users className="w-4 h-4 text-slate-400" />
                                {m.organization.totalParticipants}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <Button
                                size="sm"
                                className="bg-accent-teal hover:bg-accent-teal-hover text-white rounded-xl"
                                onClick={() =>
                                  data && handleViewOrganization(data.id, m.organization.id)
                                }
                                disabled={buttonLoading === m.organization.id}
                              >
                                {buttonLoading === m.organization.id
                                  ? 'Opening...'
                                  : 'View Meetings'}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="sm:hidden divide-y divide-slate-100">
                    {filteredMember.map((m) => (
                      <div key={m.organization.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold text-ink">{m.organization.name}</p>
                            <p className="text-xs text-muted-ink">
                              {new Date(parseTimestamp(m.organization.createAt)).toLocaleDateString()}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs text-muted-ink">
                            <Users className="w-3.5 h-3.5" />
                            {m.organization.totalParticipants}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          className="w-full bg-accent-teal hover:bg-accent-teal-hover text-white rounded-xl"
                          onClick={() =>
                            data && handleViewOrganization(data.id, m.organization.id)
                          }
                          disabled={buttonLoading === m.organization.id}
                        >
                          {buttonLoading === m.organization.id ? 'Opening...' : 'View Meetings'}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {filteredOwn.length === 0 && filteredMember.length === 0 && normalizedQuery && (
                <div className="bg-white rounded-3xl p-10 text-center card-shadow border border-slate-200/80">
                  <p className="text-ink font-semibold mb-1">No matching organizations</p>
                  <p className="text-sm text-muted-ink">
                    No organizations matched &ldquo;{searchQuery}&rdquo;.
                  </p>
                </div>
              )}
            </div>

            {/* Upcoming Sidebar */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-3xl p-6 card-shadow border border-slate-200/80">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-lg font-bold text-ink">Upcoming Meetings</h3>
                  <Calendar className="w-5 h-5 text-brand" />
                </div>

                {upcoming.length > 0 ? (
                  <div className="space-y-3">
                    {upcoming.map((meet) => (
                      <div
                        key={meet.id}
                        className="p-3.5 rounded-2xl bg-slate-50/70 hover:bg-brand-soft/60 border border-slate-100 hover:border-brand/20 transition-colors cursor-pointer"
                        onClick={() =>
                          router.push(
                            `/join?meetingId=${meet.id}&organizationId=${meet.organizationId}`
                          )
                        }
                      >
                        <h4 className="font-semibold text-ink text-sm">{meet.name}</h4>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-ink">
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
        )}
      </div>
    </div>
  );
}
