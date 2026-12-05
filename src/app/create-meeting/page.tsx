'use client';

import { useState, Suspense, useEffect } from 'react';
import {
  Video,
  ArrowLeft,
  Calendar,
  Clock,
  Check,
  Zap,
  Loader2,
  AlertCircle,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter, useSearchParams } from 'next/navigation';
import axios from 'axios';
import { API_PREFIX } from '@/constants/api';
import { fromZonedTime } from 'date-fns-tz';
import Loader from '@/components/ui/loader';
import { parseTimestamp } from '@/lib/engagement';

interface Member {
  id: number;
  user: {
    id: number;
    name: string;
    email: string;
  };
}

interface OrganizationData {
  owner: {
    email: string;
  };
  members: Member[];
}

function getLocalTodayString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function CreateMeetingContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const userId = Number(searchParams.get('userId'));
  const organId = Number(searchParams.get('organizationId'));
  const editId = searchParams.get('edit');
  const isEditing = !!editId;

  const [isScheduleNow, setIsScheduleNow] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    date: '',
    time: '',
    meetingDuration: '30',
    EnableEngagement: true,
    daily: false,
    weekly: false,
  });

  const [meetingCreated, setMeetingCreated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingMembers, setIsFetchingMembers] = useState(true);
  const [isFetchingMeeting, setIsFetchingMeeting] = useState(isEditing);
  const [error, setError] = useState('');
  const [notifyMembers, setNotifyMembers] = useState(true);
  const [memberEmails, setMemberEmails] = useState<string[]>([]);

  useEffect(() => {
    const fetchMembers = async () => {
      if (!organId) {
        setIsFetchingMembers(false);
        return;
      }

      setIsFetchingMembers(true);
      const query = `{ getOrganizationbyId(id: ${organId}) { owner { email } members { id user { id name email } } } }`;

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

        const orgData: OrganizationData = result.data.data.getOrganizationbyId;
        const emails: string[] = [];
        if (orgData?.owner?.email) emails.push(orgData.owner.email);
        orgData?.members?.forEach((m: Member) => {
          if (m.user?.email) emails.push(m.user.email);
        });
        setMemberEmails(emails);
      } catch (err) {
        console.error('[Error fetching members]:', err);
      } finally {
        setIsFetchingMembers(false);
      }
    };

    fetchMembers();
  }, [organId]);

  useEffect(() => {
    if (!editId) return;

    const fetchMeeting = async () => {
      setIsFetchingMeeting(true);
      try {
        const query = `{ getMeetingById(id: ${Number(editId)}) { id name description startTime meetingDuration EnableEngagement daily weekly } }`;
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

        const meet = result.data.data.getMeetingById;
        const date = new Date(parseTimestamp(meet.startTime));

        setFormData({
          name: meet.name || '',
          description: meet.description || '',
          date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
            2,
            '0'
          )}-${String(date.getDate()).padStart(2, '0')}`,
          time: `${String(date.getHours()).padStart(2, '0')}:${String(
            date.getMinutes()
          ).padStart(2, '0')}`,
          meetingDuration: String(meet.meetingDuration),
          EnableEngagement: Boolean(meet.EnableEngagement),
          daily: Boolean(meet.daily),
          weekly: Boolean(meet.weekly),
        });
      } catch (e) {
        console.error('[Error fetching meeting]:', e);
        setError('Failed to load meeting details.');
      } finally {
        setIsFetchingMeeting(false);
      }
    };

    fetchMeeting();
  }, [editId]);

  useEffect(() => {
    if (isScheduleNow) {
      const now = new Date();
      setFormData((prev) => ({
        ...prev,
        date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(now.getDate()).padStart(2, '0')}`,
        time: `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`,
      }));
    }
  }, [isScheduleNow]);

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  function back() {
    router.push(`/dashboard?userId=${userId}&organizationId=${organId}`);
  }

  const validateDateTime = () => {
    if (isScheduleNow) return true;
    if (!formData.date || !formData.time) {
      setError('Please select both date and time for the meeting.');
      return false;
    }

    const selectedDateTime = new Date(`${formData.date}T${formData.time}:00`);
    if (selectedDateTime <= new Date()) {
      setError('Meeting time must be in the future.');
      return false;
    }

    return true;
  };

  const sendNotificationEmails = async (meetingId: string | number, startTimeDate: Date) => {
    if (!notifyMembers || memberEmails.length === 0) return;

    const meetingLink = `${window.location.origin}/join?meetingId=${meetingId}&organizationId=${organId}`;
    const emailContent = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #0F172A;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #4F46E5;">Meeting Invitation</h2>
            <p>You have been invited to a SmartMeet session:</p>
            <div style="background-color: #F8FAFC; padding: 16px; border-radius: 12px; border: 1px solid #E2E8F0; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #0F172A;">${formData.name}</h3>
              ${formData.description ? `<p><strong>Description:</strong> ${formData.description}</p>` : ''}
              <p><strong>Date:</strong> ${startTimeDate.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}</p>
              <p><strong>Time:</strong> ${startTimeDate.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })}</p>
              <p><strong>Duration:</strong> ${formData.meetingDuration} minutes</p>
            </div>
            <div style="margin: 28px 0; text-align: center;">
              <a href="${meetingLink}" style="background: linear-gradient(135deg, #4F46E5 0%, #0D9488 100%); color: white; padding: 12px 28px; text-decoration: none; border-radius: 10px; display: inline-block; font-weight: bold;">Join Meeting</a>
            </div>
            <p style="color: #475569; font-size: 13px;">Or paste this link in your browser: ${meetingLink}</p>
          </div>
        </body>
      </html>
    `;

    try {
      await axios.post(
        `${API_PREFIX}/api/SendEmail`,
        {
          receivers: memberEmails,
          content: emailContent,
          time: startTimeDate.toISOString(),
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );
    } catch (err) {
      console.warn('[Error sending notification emails]:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validateDateTime()) return;

    setIsLoading(true);
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const startTime = isScheduleNow
      ? new Date()
      : fromZonedTime(`${formData.date}T${formData.time}:00`, userTimezone);

    const payload = {
      name: formData.name.trim(),
      description: formData.description.trim() || null,
      daily: formData.daily,
      weekly: formData.weekly,
      EnableEngagement: formData.EnableEngagement,
      id: isEditing ? Number(editId) : undefined,
      startTime,
      meetingLink: `${window.location.origin}/join`,
      meetingDuration: Number(formData.meetingDuration),
      organizationId: organId,
    };

    try {
      if (isEditing) {
        await axios.put(`${API_PREFIX}/api/UpdateMeeting`, payload, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        });
        back();
      } else {
        const result = await axios.post(`${API_PREFIX}/api/CreateMeeting`, payload, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        });

        if (result.status === 201) {
          const meetingId = result.data.meetingId || result.data.id;
          await sendNotificationEmails(meetingId, startTime);
          if (isScheduleNow) {
            router.push(`/join?meetingId=${meetingId}&organizationId=${organId}`);
            return;
          }
          setMeetingCreated(true);
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || 'Failed to save meeting. Please try again.');
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetchingMembers || isFetchingMeeting) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader
          label={
            isFetchingMeeting ? 'Loading meeting details...' : 'Loading organization details...'
          }
        />
      </div>
    );
  }

  if (meetingCreated) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4 relative overflow-hidden">
        <div className="absolute top-20 left-20 w-72 h-72 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-xl bg-white rounded-3xl p-10 card-shadow border border-slate-200/80 text-center relative">
          <div className="w-20 h-20 bg-gradient-royal-wine rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
            <Check className="w-10 h-10 text-white" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-ink mb-2">
            Meeting Scheduled!
          </h1>
          <p className="text-base text-muted-ink mb-6">
            <span className="font-semibold text-brand">{formData.name}</span> is ready.
            {notifyMembers && memberEmails.length > 0 && (
              <span className="block mt-1 text-sm text-muted-ink">
                Invitations sent to {memberEmails.length} member
                {memberEmails.length !== 1 ? 's' : ''}.
              </span>
            )}
          </p>

          <div className="bg-slate-50 rounded-2xl p-5 mb-7 border border-slate-200 text-left space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-brand-soft rounded-xl flex items-center justify-center">
                <Calendar className="w-4 h-4 text-brand" />
              </div>
              <div>
                <p className="text-xs text-muted-ink">Date</p>
                <p className="font-semibold text-ink text-sm">
                  {new Date(`${formData.date}T00:00:00`).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-accent-teal-soft rounded-xl flex items-center justify-center">
                <Clock className="w-4 h-4 text-accent-teal" />
              </div>
              <div>
                <p className="text-xs text-muted-ink">Time &amp; Duration</p>
                <p className="font-semibold text-ink text-sm">
                  {formData.time} ({formData.meetingDuration} minutes)
                </p>
              </div>
            </div>

            {formData.EnableEngagement && (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center">
                  <Zap className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-ink">Analytics</p>
                  <p className="font-semibold text-ink text-sm">
                    Engagement Tracking Enabled
                  </p>
                </div>
              </div>
            )}
          </div>

          <Button
            className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-12 rounded-xl font-semibold"
            onClick={back}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface relative overflow-hidden">
      <div className="absolute top-20 left-20 w-72 h-72 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

      <nav className="bg-white/90 backdrop-blur-xl border-b border-slate-200/80 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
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
            onClick={back}
            className="text-muted-ink hover:text-brand"
            disabled={isLoading}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </nav>

      <div className="flex items-center justify-center px-4 py-12 relative z-10">
        <div className="w-full max-w-2xl bg-white rounded-3xl p-8 card-shadow border border-slate-200/80">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-ink mb-2">
              {isEditing ? 'Edit Meeting' : 'Create New Meeting'}
            </h1>
            <p className="text-base text-muted-ink">
              {isEditing
                ? 'Update your meeting schedule and options'
                : 'Schedule a meeting or launch an instant room for your team'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-ink mb-2">
                Meeting Title *
              </label>
              <Input
                type="text"
                placeholder="e.g., Weekly Team Standup"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                required
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink mb-2">
                Description (Optional)
              </label>
              <textarea
                placeholder="Brief description of the meeting agenda..."
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand resize-none"
                disabled={isLoading}
              />
            </div>

            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-ink">Schedule Time</h3>
                {!isEditing && (
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isScheduleNow}
                      onChange={(e) => setIsScheduleNow(e.target.checked)}
                      className="w-4 h-4 text-brand border-slate-300 rounded focus:ring-brand"
                      disabled={isLoading}
                    />
                    <span className="text-sm font-medium text-ink">Start Now</span>
                  </label>
                )}
              </div>

              {!isScheduleNow ? (
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-muted-ink mb-1.5">
                      Date *
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <Input
                        type="date"
                        value={formData.date}
                        onChange={(e) => handleInputChange('date', e.target.value)}
                        min={getLocalTodayString()}
                        className="pl-10 h-11 rounded-xl border-slate-200 bg-white"
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted-ink mb-1.5">
                      Time *
                    </label>
                    <div className="relative">
                      <Clock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <Input
                        type="time"
                        value={formData.time}
                        onChange={(e) => handleInputChange('time', e.target.value)}
                        className="pl-10 h-11 rounded-xl border-slate-200 bg-white"
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-brand-soft rounded-xl p-3.5 border border-brand/20">
                  <p className="text-sm text-brand font-medium">
                    Room will launch immediately and take you straight to the pre-join lobby.
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink mb-2">
                Expected Duration
              </label>
              <select
                value={formData.meetingDuration}
                onChange={(e) => handleInputChange('meetingDuration', e.target.value)}
                className="w-full px-3.5 h-11 rounded-xl border border-slate-200 bg-white text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                disabled={isLoading}
              >
                <option value="15">15 minutes</option>
                <option value="30">30 minutes</option>
                <option value="45">45 minutes</option>
                <option value="60">1 hour</option>
                <option value="90">1.5 hours</option>
                <option value="120">2 hours</option>
              </select>
            </div>

            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 space-y-3.5">
              <h3 className="text-sm font-semibold text-ink">Meeting Options</h3>

              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.EnableEngagement}
                  onChange={(e) => handleInputChange('EnableEngagement', e.target.checked)}
                  className="w-4 h-4 mt-0.5 text-brand border-slate-300 rounded focus:ring-brand"
                  disabled={isLoading}
                />
                <div>
                  <span className="text-sm font-medium text-ink">
                    Enable Engagement Tracking
                  </span>
                  <p className="text-xs text-muted-ink">
                    Track participant gaze, posture, and generate post-meeting insights
                  </p>
                </div>
              </label>

              {!isEditing && (
                <label className="flex items-start space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyMembers}
                    onChange={(e) => setNotifyMembers(e.target.checked)}
                    className="w-4 h-4 mt-0.5 text-brand border-slate-300 rounded focus:ring-brand"
                    disabled={isLoading}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink">
                        Notify Organization Members
                      </span>
                      {memberEmails.length > 0 && (
                        <span className="inline-flex items-center text-xs text-muted-ink bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                          <Users className="w-3 h-3 mr-1" />
                          {memberEmails.length}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-ink">
                      Email the join link to organization members
                    </p>
                  </div>
                </label>
              )}
            </div>

            {error && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <p className="text-rose-800 text-sm">{error}</p>
              </div>
            )}

            <Button
              type="submit"
              disabled={!formData.name.trim() || isLoading}
              className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-12 rounded-xl font-semibold text-base shadow-lg shadow-indigo-600/20 disabled:opacity-60"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isEditing ? 'Updating Meeting...' : 'Creating Meeting...'}
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Video className="w-4 h-4" />
                  {isEditing
                    ? 'Update Meeting'
                    : isScheduleNow
                    ? 'Create & Start Meeting'
                    : 'Create Meeting'}
                </span>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function CreateMeeting() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface flex items-center justify-center">
          <Loader label="Loading..." />
        </div>
      }
    >
      <CreateMeetingContent />
    </Suspense>
  );
}
