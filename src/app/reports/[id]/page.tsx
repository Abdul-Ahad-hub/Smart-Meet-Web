'use client';

import { use, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Calendar,
  Clock,
  Users,
  TrendingUp,
  Eye,
  Target,
  Award,
  Activity,
  CheckCircle,
  AlertCircle,
  XCircle,
  Share2,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { API_PREFIX, getAssetUrl } from '@/constants/api';
import {
  computeMeetingEngagement,
  computeParticipantEngagement,
  formatDurationSeconds,
  parseTimestamp,
} from '@/lib/engagement';
import Loader from '@/components/ui/loader';
import { useRouter } from 'next/navigation';

interface MeetingParticipantDto {
  id: number;
  meetingId: number;
  userId: number;
  totalActiveSeconds: number;
  avgAttention: number;
  avgGaze: number;
  avgFace: number;
  firstJoinTime: string | null;
  lastLeaveTime: string | null;
  user: {
    id: number;
    name: string;
    ImagePath: string | null;
  };
}

interface MeetingDTOs {
  id: number;
  name: string;
  description: string | null;
  organizationId: number;
  startTime: string;
  daily: boolean;
  weekly: boolean;
  EnableEngagement: boolean;
  Engagment: number;
  meetingDuration: number;
  meetingLink: string;
  hostId: number;
  participants?: MeetingParticipantDto[];
}

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);
  const meetingId = Number(id);
  const [meeting, setMeeting] = useState<MeetingDTOs | null>(null);
  const [participants, setParticipants] = useState<MeetingParticipantDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [engagementView, setEngagementView] = useState<'overview' | 'individual'>('overview');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [animateCircles, setAnimateCircles] = useState(false);
  const deepDiveRef = useRef<HTMLDivElement>(null);
  const [expectedParticipants, setExpectedParticipants] = useState(0);

  useEffect(() => {
    const fetchReport = async () => {
      if (!meetingId || Number.isNaN(meetingId)) {
        setErrorMsg('Invalid meeting ID.');
        setLoading(false);
        return;
      }

      try {
        const query = `query { getMeetingById(id: ${meetingId}) { id name description organizationId startTime daily weekly EnableEngagement Engagment meetingDuration meetingLink hostId participants { id meetingId userId totalActiveSeconds avgAttention avgGaze avgFace firstJoinTime lastLeaveTime user { id name ImagePath } } } }`;
        const res = await axios.post(
          `${API_PREFIX}/graphql`,
          { query },
          {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          }
        );

        if (res.data?.errors) {
          setErrorMsg(res.data.errors[0]?.message || 'Unable to load meeting report.');
          return;
        }
        const data = res.data?.data;
        if (!data?.getMeetingById) {
          setErrorMsg('Meeting report not found.');
          return;
        }

        setMeeting(data.getMeetingById);
        setParticipants(data.getMeetingById.participants || []);
      } catch (err) {
        console.error('fetchReport error', err);
        setErrorMsg('Failed to fetch meeting report. Please sign in and try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [meetingId]);

  useEffect(() => {
    if (!meeting?.organizationId) return;
    const fetchOrgParticipants = async () => {
      try {
        const query = `{ getOrganizationbyId(id: ${meeting.organizationId}) { totalParticipants } }`;
        const res = await axios.post(
          `${API_PREFIX}/graphql`,
          { query },
          {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          }
        );
        setExpectedParticipants(res.data?.data?.getOrganizationbyId?.totalParticipants || 0);
      } catch (err) {
        console.warn('fetchOrgParticipants warning', err);
      }
    };
    fetchOrgParticipants();
  }, [meeting?.organizationId]);

  useEffect(() => {
    if (!loading && meeting) {
      const t = setTimeout(() => setAnimateCircles(true), 250);
      return () => clearTimeout(t);
    }
  }, [loading, meeting]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader label="Generating report..." />
      </div>
    );
  }

  if (errorMsg || !meeting) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 card-shadow border border-slate-200 text-center">
          <div className="w-14 h-14 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-7 h-7 text-rose-600" />
          </div>
          <h2 className="text-xl font-bold text-ink mb-2">Report Unavailable</h2>
          <p className="text-sm text-muted-ink mb-6">
            {errorMsg || 'This meeting report could not be loaded.'}
          </p>
          <Button
            onClick={() => router.push('/main')}
            className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl"
          >
            Back to Organizations
          </Button>
        </div>
      </div>
    );
  }

  const startMs = parseTimestamp(meeting.startTime);
  const startTime = new Date(startMs);
  const meetingDurationMinutes = meeting.meetingDuration || 30;
  const endMs = startMs + meetingDurationMinutes * 60000;
  const nowMs = Date.now();
  const meetingStatus =
    nowMs < startMs ? 'Scheduled' : nowMs <= endMs ? 'In Progress' : 'Completed';
  const totalParticipants = participants.length;

  const avgAttentionAll =
    participants.length === 0
      ? 0
      : Math.round(
          participants.reduce((a, p) => a + (p.avgAttention || 0), 0) / participants.length
        );
  const avgGazeAll =
    participants.length === 0
      ? 0
      : Math.round(
          participants.reduce((a, p) => a + (p.avgGaze || 0), 0) / participants.length
        );
  const avgEngagement = computeMeetingEngagement(participants);

  const avgActiveSeconds =
    participants.length === 0
      ? 0
      : participants.reduce((a, p) => a + (p.totalActiveSeconds || 0), 0) /
        participants.length;

  const attendanceRate =
    meetingDurationMinutes === 0 || avgActiveSeconds === 0
      ? 0
      : Math.min(100, Math.round((avgActiveSeconds / (meetingDurationMinutes * 60)) * 100));

  const participation =
    participants.length === 0 || expectedParticipants === 0
      ? 0
      : Math.min(100, Math.round((participants.length / expectedParticipants) * 100));

  const sessionQuality = Math.round((avgEngagement + attendanceRate) / 2);

  const formatTime = (ts: string | null) => {
    if (!ts) return 'N/A';
    const ms = parseTimestamp(ts);
    if (Number.isNaN(ms)) return 'N/A';
    return new Date(ms).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const getInitials = (name: string) =>
    name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

  const getStatus = (e: number): 'high' | 'moderate' | 'low' =>
    e >= 80 ? 'high' : e >= 60 ? 'moderate' : 'low';

  const getStatusColor = (s: string) => {
    switch (s) {
      case 'high':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'moderate':
        return 'text-amber-700 bg-amber-50 border-amber-200';
      default:
        return 'text-rose-700 bg-rose-50 border-rose-200';
    }
  };

  const getStatusIcon = (s: string) => {
    switch (s) {
      case 'high':
        return <CheckCircle className="w-3.5 h-3.5" />;
      case 'moderate':
        return <AlertCircle className="w-3.5 h-3.5" />;
      default:
        return <XCircle className="w-3.5 h-3.5" />;
    }
  };

  const handleExport = (type: 'pdf' | 'excel') => {
    setShowExportMenu(false);
    if (type === 'pdf') {
      window.print();
      return;
    }

    const escapeCsv = (v: string | number) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const headers = [
      'Participant',
      'Overall Engagement (%)',
      'Gaze & Focus (%)',
      'Posture & Presence (%)',
      'Facial AI (%)',
      'Active Duration',
      'Joined At',
      'Left At',
    ];

    const rows = participants.map((p) => [
      p.user.name,
      computeParticipantEngagement(p),
      Math.round(p.avgGaze || 0),
      Math.round(p.avgAttention || 0),
      Math.round(p.avgFace || 0),
      formatDurationSeconds(p.totalActiveSeconds),
      formatTime(p.firstJoinTime),
      formatTime(p.lastLeaveTime),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smartmeet-report-${meeting.id}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const scrollToDeepDive = () =>
    deepDiveRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const circleConfig = [
    {
      label: 'Attendance',
      value: attendanceRate,
      color: '#4F46E5',
      glow: 'rgba(79, 70, 229, 0.22)',
      bg: 'from-indigo-50/80 to-white',
      border: 'border-indigo-200/70',
      icon: <Users className="w-5 h-5 text-brand" />,
      sub: 'Average active time vs scheduled duration',
    },
    {
      label: 'Gaze & Focus',
      value: avgGazeAll,
      color: '#0D9488',
      glow: 'rgba(13, 148, 136, 0.22)',
      bg: 'from-teal-50/80 to-white',
      border: 'border-teal-200/70',
      icon: <Eye className="w-5 h-5 text-accent-teal" />,
      sub: 'Average eye contact & screen focus',
    },
    {
      label: 'Posture & Presence',
      value: avgAttentionAll,
      color: '#059669',
      glow: 'rgba(5, 150, 105, 0.22)',
      bg: 'from-emerald-50/80 to-white',
      border: 'border-emerald-200/70',
      icon: <Target className="w-5 h-5 text-emerald-600" />,
      sub: 'Average head posture & attentiveness',
    },
  ];

  const sortedByEngagement = [...participants].sort(
    (a, b) => computeParticipantEngagement(b) - computeParticipantEngagement(a)
  );

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden">
      <style>{`
        @keyframes fillCircle {
          from { stroke-dashoffset: 283; }
          to { stroke-dashoffset: var(--target-offset); }
        }
        @keyframes pulseRing {
          0%, 100% { transform: scale(1); opacity: 0.55; }
          50% { transform: scale(1.06); opacity: 0.15; }
        }
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes barGrow {
          from { width: 0%; }
          to { width: var(--bar-width); }
        }
        .circle-fill {
          animation: fillCircle 1.2s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
          animation-delay: var(--delay, 0s);
          stroke-dashoffset: 283;
        }
        .pulse-ring { animation: pulseRing 2.8s ease-in-out infinite; }
        .fade-slide {
          animation: fadeSlideUp 0.5s ease forwards;
          animation-delay: var(--delay, 0s);
          opacity: 0;
        }
        .bar-grow {
          animation: barGrow 1s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
          animation-delay: var(--delay, 0.15s);
          width: 0%;
        }
      `}</style>

      <div className="absolute top-20 left-20 w-96 h-96 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-40 right-20 w-80 h-80 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <header className="bg-white/90 backdrop-blur-xl border-b border-slate-200/80 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                variant="ghost"
                onClick={() => router.back()}
                className="text-muted-ink hover:text-brand flex-shrink-0 px-2 sm:px-3"
              >
                <ArrowLeft className="w-4 h-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Back</span>
              </Button>

              <div className="h-5 w-px bg-slate-200 hidden sm:block" />

              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-2xl font-bold text-ink truncate">
                    Meeting Report
                  </h1>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold flex-shrink-0 ${
                      meetingStatus === 'Completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : meetingStatus === 'In Progress'
                        ? 'bg-accent-teal-soft text-accent-teal'
                        : 'bg-brand-soft text-brand'
                    }`}
                  >
                    {meetingStatus}
                  </span>
                </div>
                <p className="text-xs text-muted-ink truncate hidden sm:block mt-0.5">
                  Reports &rsaquo; {meeting.name}
                </p>
              </div>
            </div>

            <div className="relative flex-shrink-0 no-print">
              <div className="hidden sm:block">
                <Button
                  variant="outline"
                  onClick={() => setShowExportMenu((v) => !v)}
                  className="border-slate-200 text-ink hover:border-brand hover:text-brand rounded-xl"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  Export
                </Button>
                {showExportMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                    <button
                      onClick={() => handleExport('pdf')}
                      className="w-full text-left px-4 py-2 text-muted-ink hover:bg-slate-50 hover:text-brand transition-colors flex items-center text-sm"
                    >
                      <Download className="w-4 h-4 mr-2.5" />
                      Download PDF
                    </button>
                    <button
                      onClick={() => handleExport('excel')}
                      className="w-full text-left px-4 py-2 text-muted-ink hover:bg-slate-50 hover:text-accent-teal transition-colors flex items-center text-sm"
                    >
                      <FileSpreadsheet className="w-4 h-4 mr-2.5" />
                      Export CSV
                    </button>
                  </div>
                )}
              </div>

              <button
                className="sm:hidden w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 text-muted-ink"
                onClick={() => setShowMobileMenu((v) => !v)}
              >
                {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {showMobileMenu && (
            <div className="sm:hidden mt-3 pt-3 border-t border-slate-200 flex flex-col gap-2 no-print">
              <button
                onClick={() => {
                  handleExport('pdf');
                  setShowMobileMenu(false);
                }}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-100 text-ink text-sm font-medium"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </button>
              <button
                onClick={() => {
                  handleExport('excel');
                  setShowMobileMenu(false);
                }}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-100 text-ink text-sm font-medium"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Export CSV
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
        {/* Title card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 card-shadow border border-slate-200/80 mb-6 fade-slide">
          <h2 className="text-xl sm:text-2xl font-bold text-ink mb-2">{meeting.name}</h2>
          {meeting.description && (
            <p className="text-sm text-muted-ink mb-3">{meeting.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-ink">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-brand" />
              {startTime.toLocaleDateString()}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-accent-teal" />
              {startTime.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              })}{' '}
              ({meetingDurationMinutes} min)
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-brand" />
              {totalParticipants} participant{totalParticipants !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* Circular Metric Gauges */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-6">
          {circleConfig.map((c, i) => {
            const radius = 45;
            const circumference = 2 * Math.PI * radius;
            const offset = circumference - (c.value / 100) * circumference;
            return (
              <div
                key={c.label}
                className={`bg-gradient-to-br ${c.bg} rounded-3xl p-6 border ${c.border} card-shadow fade-slide`}
                style={{ '--delay': `${0.08 + i * 0.12}s` } as React.CSSProperties}
              >
                <div className="flex flex-col items-center">
                  <div className="relative w-32 h-32 sm:w-36 sm:h-36 mb-4">
                    <div
                      className="pulse-ring absolute inset-0 rounded-full"
                      style={{
                        background: `radial-gradient(circle, ${c.glow} 0%, transparent 70%)`,
                      }}
                    />
                    <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                      <circle
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="none"
                        stroke="rgba(15,23,42,0.06)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="none"
                        stroke={c.color}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        className={animateCircles ? 'circle-fill' : ''}
                        style={
                          {
                            '--target-offset': `${offset}`,
                            '--delay': `${0.2 + i * 0.15}s`,
                            strokeDashoffset: animateCircles ? undefined : circumference,
                          } as React.CSSProperties
                        }
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      {c.icon}
                      <span className="text-2xl font-bold text-ink mt-1">{c.value}%</span>
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-base font-bold text-ink mb-0.5">{c.label}</div>
                    <div className="text-xs text-muted-ink">{c.sub}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Participant Engagement + Session Highlights */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2 fade-slide" style={{ '--delay': '0.2s' } as React.CSSProperties}>
            <div className="bg-white rounded-3xl p-6 sm:p-8 card-shadow border border-slate-200/80 h-full">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-ink mb-0.5">
                    Participant Engagement
                  </h3>
                  <p className="text-muted-ink text-xs sm:text-sm">
                    Weighted score combining gaze, posture, and facial AI analysis
                  </p>
                </div>
                <div className="bg-slate-100 rounded-2xl p-1 flex space-x-1 self-start sm:self-auto">
                  {(['overview', 'individual'] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setEngagementView(v)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all capitalize ${
                        engagementView === v
                          ? 'bg-white text-brand shadow-sm'
                          : 'text-muted-ink hover:text-ink'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              {participants.length === 0 ? (
                <div className="py-14 text-center">
                  <Activity className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="font-semibold text-ink mb-1">No Engagement Data Recorded</p>
                  <p className="text-sm text-muted-ink max-w-md mx-auto">
                    Engagement metrics appear once participants join with their camera active and the session finishes.
                  </p>
                </div>
              ) : engagementView === 'overview' ? (
                <div className="space-y-5">
                  <div className="bg-gradient-to-br from-indigo-50/80 via-white to-teal-50/80 rounded-2xl p-6 border border-indigo-100 text-center">
                    <div className="text-5xl sm:text-6xl font-black text-gradient mb-1.5">
                      {avgEngagement}%
                    </div>
                    <div className="text-muted-ink font-medium text-sm sm:text-base">
                      Average Session Engagement
                    </div>
                    <div className="flex flex-wrap justify-center gap-5 mt-4 text-xs sm:text-sm">
                      <div>
                        <span className="font-bold text-emerald-600">
                          {
                            participants.filter(
                              (p) => getStatus(computeParticipantEngagement(p)) === 'high'
                            ).length
                          }
                        </span>
                        <span className="text-muted-ink ml-1">highly engaged</span>
                      </div>
                      <div>
                        <span className="font-bold text-amber-600">
                          {
                            participants.filter(
                              (p) => getStatus(computeParticipantEngagement(p)) === 'moderate'
                            ).length
                          }
                        </span>
                        <span className="text-muted-ink ml-1">moderate</span>
                      </div>
                      <div>
                        <span className="font-bold text-rose-600">
                          {
                            participants.filter(
                              (p) => getStatus(computeParticipantEngagement(p)) === 'low'
                            ).length
                          }
                        </span>
                        <span className="text-muted-ink ml-1">need attention</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {sortedByEngagement.slice(0, 4).map((p, i) => {
                      const eng = computeParticipantEngagement(p);
                      const st = getStatus(eng);
                      return (
                        <div key={p.id} className="flex items-center space-x-3">
                          <div className="w-7 h-7 rounded-lg bg-brand-soft flex items-center justify-center text-xs font-bold text-brand shrink-0">
                            #{i + 1}
                          </div>
                          <div className="w-9 h-9 rounded-xl bg-gradient-royal-wine flex items-center justify-center font-bold text-white text-xs shrink-0">
                            {getInitials(p.user.name)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-semibold text-ink text-sm truncate">
                                {p.user.name}
                              </span>
                              <span
                                className={`font-bold text-xs ml-2 ${
                                  st === 'high'
                                    ? 'text-emerald-600'
                                    : st === 'moderate'
                                    ? 'text-amber-600'
                                    : 'text-rose-600'
                                }`}
                              >
                                {eng}%
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className="h-full rounded-full bar-grow"
                                style={
                                  {
                                    '--bar-width': `${eng}%`,
                                    '--delay': `${0.3 + i * 0.08}s`,
                                    background:
                                      st === 'high'
                                        ? '#10B981'
                                        : st === 'moderate'
                                        ? '#F59E0B'
                                        : '#F43F5E',
                                  } as React.CSSProperties
                                }
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {participants.length > 4 && (
                    <button
                      onClick={() => {
                        setEngagementView('individual');
                        scrollToDeepDive();
                      }}
                      className="w-full py-2.5 rounded-xl border border-slate-200 text-brand font-semibold text-sm hover:bg-brand-soft transition-colors flex items-center justify-center gap-1.5"
                    >
                      <span>See All Participants</span>
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {sortedByEngagement.map((p, i) => {
                    const eng = computeParticipantEngagement(p);
                    const st = getStatus(eng);
                    return (
                      <div
                        key={p.id}
                        className="bg-slate-50/70 rounded-2xl p-4 border border-slate-200/80"
                      >
                        <div className="flex items-center space-x-3 mb-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-royal-wine flex items-center justify-center font-bold text-white text-xs shrink-0">
                            {getInitials(p.user.name)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-ink text-sm truncate">
                              {p.user.name}
                            </div>
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full border inline-flex items-center gap-1 mt-0.5 ${getStatusColor(
                                st
                              )}`}
                            >
                              {getStatusIcon(st)}
                              <span>
                                {st === 'high' ? 'High' : st === 'moderate' ? 'Moderate' : 'Low'}
                              </span>
                            </span>
                          </div>
                          <div className="text-xl font-bold text-ink shrink-0">{eng}%</div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs">
                          {[
                            ['Gaze & Focus', p.avgGaze],
                            ['Posture', p.avgAttention],
                            ['Facial AI', p.avgFace],
                          ].map(([label, val]) => (
                            <div key={label as string} className="text-center">
                              <div className="text-muted-ink mb-1">{label}</div>
                              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                <div
                                  className="h-full bg-gradient-royal-wine rounded-full bar-grow"
                                  style={
                                    {
                                      '--bar-width': `${Math.round(val as number)}%`,
                                      '--delay': `${0.2 + i * 0.05}s`,
                                    } as React.CSSProperties
                                  }
                                />
                              </div>
                              <div className="font-semibold text-ink mt-1">
                                {Math.round(val as number)}%
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="fade-slide" style={{ '--delay': '0.3s' } as React.CSSProperties}>
            <div className="bg-white rounded-3xl p-6 card-shadow border border-slate-200/80 h-full">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-ink">Session Highlights</h3>
                <Award className="w-5 h-5 text-brand" />
              </div>
              <div className="space-y-5">
                {[
                  {
                    icon: <Activity className="w-5 h-5 text-brand" />,
                    bg: 'bg-brand-soft',
                    label: 'Engagement',
                    sub: 'Overall session engagement',
                    value: avgEngagement,
                    color: 'text-brand',
                  },
                  {
                    icon: <TrendingUp className="w-5 h-5 text-accent-teal" />,
                    bg: 'bg-accent-teal-soft',
                    label: 'Focus & Posture',
                    sub: 'Gaze and posture combined',
                    value: Math.round((avgGazeAll + avgAttentionAll) / 2),
                    color: 'text-accent-teal',
                  },
                  {
                    icon: <Users className="w-5 h-5 text-emerald-600" />,
                    bg: 'bg-emerald-50',
                    label: 'Turnout',
                    sub: 'Joined vs org members',
                    value: participation,
                    color: 'text-emerald-600',
                  },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-11 h-11 ${item.bg} rounded-2xl flex items-center justify-center shrink-0`}
                      >
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-ink text-sm">{item.label}</div>
                        <div className="text-xs text-muted-ink truncate">{item.sub}</div>
                      </div>
                    </div>
                    <div className={`text-xl font-bold ${item.color} shrink-0`}>
                      {item.value}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Engagement Deep Dive */}
        {participants.length > 0 && (
          <div
            ref={deepDiveRef}
            className="bg-white rounded-3xl p-6 sm:p-8 card-shadow border border-slate-200/80 mb-6 fade-slide"
            style={{ '--delay': '0.35s' } as React.CSSProperties}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-ink mb-0.5">
                  Engagement Deep Dive
                </h3>
                <p className="text-muted-ink text-xs sm:text-sm">
                  Individual participant metrics, attendance duration, and AI classification
                </p>
              </div>
              <div className="sm:text-right">
                <div className="text-3xl font-black text-gradient">{avgEngagement}%</div>
                <div className="text-xs text-muted-ink">Session Engagement</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedByEngagement.map((participant, i) => {
                const overallEngagement = computeParticipantEngagement(participant);
                const status = getStatus(overallEngagement);
                const duration = formatDurationSeconds(participant.totalActiveSeconds);
                const avatarUrl = getAssetUrl(participant.user.ImagePath);

                return (
                  <div
                    key={participant.id}
                    className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/80 hover:border-brand/30 transition-all"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-3 min-w-0">
                        {avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarUrl}
                            alt={participant.user.name}
                            className="w-11 h-11 rounded-2xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 bg-gradient-royal-wine rounded-2xl flex items-center justify-center shrink-0">
                            <span className="font-bold text-white text-sm">
                              {getInitials(participant.user.name)}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="font-semibold text-ink text-sm truncate">
                            {participant.user.name}
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[11px] font-medium inline-flex items-center mt-1 ${getStatusColor(
                              status
                            )}`}
                          >
                            {getStatusIcon(status)}
                            <span className="ml-1">
                              {status === 'high'
                                ? 'Highly Engaged'
                                : status === 'moderate'
                                ? 'Moderate'
                                : 'Needs Attention'}
                            </span>
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <div
                          className={`text-2xl font-black ${
                            status === 'high'
                              ? 'text-emerald-600'
                              : status === 'moderate'
                              ? 'text-amber-600'
                              : 'text-rose-600'
                          }`}
                        >
                          {overallEngagement}%
                        </div>
                        <div className="text-[11px] text-muted-ink">engagement</div>
                      </div>
                    </div>

                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden mb-4">
                      <div
                        className="h-full rounded-full bar-grow"
                        style={
                          {
                            '--bar-width': `${overallEngagement}%`,
                            '--delay': `${0.3 + i * 0.06}s`,
                            background:
                              status === 'high'
                                ? '#10B981'
                                : status === 'moderate'
                                ? '#F59E0B'
                                : '#F43F5E',
                          } as React.CSSProperties
                        }
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs mb-4">
                      {[
                        ['Gaze & Focus', participant.avgGaze, 'text-brand'],
                        ['Posture', participant.avgAttention, 'text-accent-teal'],
                        ['Facial AI', participant.avgFace, 'text-emerald-600'],
                      ].map(([label, val, colorCls]) => (
                        <div
                          key={label as string}
                          className="text-center bg-white rounded-xl p-2 border border-slate-100"
                        >
                          <div className="text-[11px] text-muted-ink mb-0.5">{label}</div>
                          <div className={`font-bold ${colorCls}`}>
                            {Math.round((val as number) || 0)}%
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-xs text-muted-ink pt-2 border-t border-slate-200/70">
                      <div>
                        Joined: <span className="font-semibold text-ink">{formatTime(participant.firstJoinTime)}</span>
                      </div>
                      <div>
                        Left: <span className="font-semibold text-ink">{formatTime(participant.lastLeaveTime)}</span>
                      </div>
                      <div className="col-span-2">
                        Active Time: <span className="font-semibold text-ink">{duration}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recommendations */}
        <div
          className="bg-white rounded-3xl p-6 sm:p-8 card-shadow border border-slate-200/80 fade-slide"
          style={{ '--delay': '0.4s' } as React.CSSProperties}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-ink mb-0.5">
                Actionable Recommendations
              </h3>
              <p className="text-muted-ink text-xs sm:text-sm">
                Based on your overall session quality score of{' '}
                <strong className="text-brand">{sessionQuality}%</strong>
              </p>
            </div>
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                sessionQuality >= 80
                  ? 'bg-emerald-50 text-emerald-600'
                  : sessionQuality >= 60
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                icon: <CheckCircle className="w-5 h-5 text-emerald-600" />,
                bg: 'bg-emerald-50/70 border-emerald-200/70',
                title:
                  participants.filter((p) => getStatus(computeParticipantEngagement(p)) === 'low')
                    .length > 0
                    ? 'Schedule Follow-ups'
                    : 'Keep the Momentum',
                desc:
                  participants.filter((p) => getStatus(computeParticipantEngagement(p)) === 'low')
                    .length > 0
                    ? `${
                        participants.filter(
                          (p) => getStatus(computeParticipantEngagement(p)) === 'low'
                        ).length
                      } participant(s) showed lower engagement. A quick check-in can help.`
                    : 'Strong engagement across participants. Replicate this structure in upcoming sessions.',
              },
              {
                icon: <Eye className="w-5 h-5 text-brand" />,
                bg: 'bg-indigo-50/70 border-indigo-200/70',
                title:
                  meetingDurationMinutes > 60
                    ? 'Consider Shorter Sessions'
                    : 'Optimal Session Length',
                desc:
                  meetingDurationMinutes > 60
                    ? 'Meetings longer than 60 minutes often see focus drop. Split into 45-minute blocks.'
                    : 'Your meeting duration is well-paced for sustaining participant focus.',
              },
              {
                icon: <Activity className="w-5 h-5 text-accent-teal" />,
                bg: 'bg-teal-50/70 border-teal-200/70',
                title: avgEngagement < 70 ? 'Boost Interactivity' : 'Strong Engagement',
                desc:
                  avgEngagement < 70
                    ? 'Try interactive checkpoints, Q&A pauses, or screen-share walkthroughs to re-engage attendees.'
                    : `${avgEngagement}% average engagement reflects attentive participation throughout the call.`,
              },
            ].map((rec, i) => (
              <div key={i} className={`${rec.bg} border rounded-2xl p-4 sm:p-5`}>
                <div className="flex items-start space-x-3">
                  <div className="mt-0.5 shrink-0">{rec.icon}</div>
                  <div>
                    <div className="font-semibold text-ink mb-1 text-sm sm:text-base">
                      {rec.title}
                    </div>
                    <div className="text-xs sm:text-sm text-muted-ink leading-relaxed">
                      {rec.desc}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
