'use client';

import {
  BarChart3,
  FileText,
  Zap,
  Shield,
  Users,
  Clock,
  UserPlus,
  Building2,
  UsersRound,
  Calendar,
  Eye,
  FileBarChart,
  CheckCircle2,
  Send,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { API_PREFIX } from '@/constants/api';

const submitResponse = async (data: {
  name: string;
  email: string;
  message: string;
}) => {
  const response = await axios.post(
    `${API_PREFIX}/api/getFeedback`,
    {
      name: data.name,
      email: data.email,
      response: data.message,
    },
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
  return response.data;
};

const features = [
  {
    icon: BarChart3,
    title: 'High Accuracy Engagement Tracking',
    description:
      'Measure real-time gaze focus and posture signals without disrupting the call.',
  },
  {
    icon: FileText,
    title: 'Smart Reports',
    description:
      'Automated post-meeting summaries with attendance, active duration, and engagement scores.',
  },
  {
    icon: Zap,
    title: 'Instant Connection',
    description: 'Browser-based HD video and chat meetings with zero downloads required.',
  },
  {
    icon: Shield,
    title: 'Organization Access Control',
    description:
      'JWT authentication, role-scoped permissions, and optional domain restrictions.',
  },
  {
    icon: Users,
    title: 'Seamless Collaboration',
    description:
      'Screen sharing, focus view, and live meeting chat built directly into every room.',
  },
  {
    icon: Clock,
    title: 'AI Facial Insights',
    description:
      'Deep learning engagement classification combined with live MediaPipe tracking.',
  },
];

const workflowSteps = [
  {
    step: 1,
    title: 'Signup or Login',
    icon: UserPlus,
    description: 'Create your account and verify your email securely',
  },
  {
    step: 2,
    title: 'Create Organization',
    icon: Building2,
    description: 'Set up your team workspace and invite code',
  },
  {
    step: 3,
    title: 'Enroll Members',
    icon: UsersRound,
    description: 'Share your organization code with your team',
  },
  {
    step: 4,
    title: 'Schedule Meetings',
    icon: Calendar,
    description: 'Launch instant calls or schedule upcoming sessions',
  },
  {
    step: 5,
    title: 'Track & Monitor',
    icon: Eye,
    description: 'Live gaze and posture analytics inside every call',
  },
  {
    step: 6,
    title: 'Review Reports',
    icon: FileBarChart,
    description: 'Export CSV or PDF engagement reports after every session',
  },
];

type FormState = 'idle' | 'submitting' | 'exiting' | 'success' | 'entering';

export default function Features() {
  const [currentStep, setCurrentStep] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [formState, setFormState] = useState<FormState>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % workflowSteps.length);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = async () => {
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in all fields.');
      return;
    }
    setError(null);
    setFormState('submitting');

    try {
      await submitResponse({ name, email, message });
      setFormState('exiting');
      setTimeout(() => setFormState('success'), 450);
    } catch {
      setFormState('idle');
      setError('Something went wrong sending your message. Please try again.');
    }
  };

  const handleReset = () => {
    setFormState('entering');
    setName('');
    setEmail('');
    setMessage('');
    setError(null);
    setTimeout(() => setFormState('idle'), 50);
  };

  return (
    <section
      id="howwork"
      className="py-24 px-4 sm:px-6 lg:px-8 relative bg-gradient-to-b from-white to-surface overflow-x-hidden"
    >
      <div className="max-w-7xl mx-auto relative">
        {/* How It Works Carousel */}
        <div className="mb-28">
          <h2 className="text-3xl sm:text-5xl font-bold text-ink mb-3 text-center">
            How It <span className="text-gradient">Works</span>
          </h2>
          <p className="text-center text-muted-ink mb-14 text-base sm:text-lg">
            Six straightforward steps from setup to actionable insights
          </p>

          <div className="relative max-w-5xl mx-auto px-6 sm:px-12">
            <div className="overflow-hidden">
              <div
                className="flex transition-transform duration-700 ease-in-out"
                style={{ transform: `translateX(-${currentStep * 100}%)` }}
              >
                {workflowSteps.map((item, index) => {
                  const Icon = item.icon;
                  return (
                    <div key={index} className="w-full flex-shrink-0 px-4">
                      <div className="max-w-xl mx-auto text-center">
                        <div className="relative inline-block mb-6">
                          <div className="bg-gradient-to-br from-indigo-50 to-teal-50 border border-indigo-100 rounded-3xl p-10">
                            <Icon className="w-16 h-16 text-brand mx-auto" strokeWidth={1.6} />
                          </div>
                        </div>
                        <div className="inline-flex items-center justify-center w-10 h-10 bg-gradient-royal-wine rounded-full text-white font-bold text-sm mb-4">
                          {item.step}
                        </div>
                        <h3 className="text-2xl sm:text-3xl font-bold text-ink mb-2">
                          {item.title}
                        </h3>
                        <p className="text-base sm:text-lg text-muted-ink leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-center gap-2.5 mt-10">
              {workflowSteps.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentStep(index)}
                  className={`transition-all duration-300 rounded-full ${
                    index === currentStep
                      ? 'w-10 h-2.5 bg-gradient-royal-wine'
                      : 'w-2.5 h-2.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                  aria-label={`Go to step ${index + 1}`}
                />
              ))}
            </div>

            <button
              onClick={() =>
                setCurrentStep(
                  (prev) => (prev - 1 + workflowSteps.length) % workflowSteps.length
                )
              }
              className="absolute left-0 top-1/2 -translate-y-1/2 w-10 h-10 bg-white border border-slate-200 rounded-full shadow-md flex items-center justify-center hover:border-brand transition-colors"
              aria-label="Previous step"
            >
              <ChevronLeft className="w-5 h-5 text-ink" />
            </button>
            <button
              onClick={() => setCurrentStep((prev) => (prev + 1) % workflowSteps.length)}
              className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 bg-white border border-slate-200 rounded-full shadow-md flex items-center justify-center hover:border-brand transition-colors"
              aria-label="Next step"
            >
              <ChevronRight className="w-5 h-5 text-ink" />
            </button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="mb-24" id="features">
          <div className="text-center mb-14">
            <h3 className="text-3xl sm:text-4xl font-bold text-ink mb-3">
              Everything You Need for{' '}
              <span className="text-gradient">Better Meetings</span>
            </h3>
            <p className="text-muted-ink text-base sm:text-lg max-w-2xl mx-auto">
              Comprehensive real-time analytics and post-meeting reporting built for modern teams
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={index}
                  className="bg-white rounded-2xl p-7 border border-slate-200/80 card-shadow hover:card-shadow-hover transition-all"
                >
                  <div className="flex items-start gap-5">
                    <div className="w-12 h-12 rounded-xl bg-gradient-royal-wine flex items-center justify-center shrink-0 shadow-sm">
                      <Icon className="w-6 h-6 text-white" strokeWidth={2} />
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-ink mb-1.5">{feature.title}</h4>
                      <p className="text-sm sm:text-base text-muted-ink leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Contact CTA */}
        <div className="text-center" id="contact">
          <div className="relative bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-8 sm:p-14 shadow-2xl max-w-4xl mx-auto overflow-hidden">
            <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-72 h-72 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10">
              <h3 className="text-3xl sm:text-4xl font-bold text-white mb-3">
                Let&apos;s Transform Your Meetings Together
              </h3>
              <p className="text-base sm:text-lg text-slate-300 mb-9 max-w-2xl mx-auto">
                Have questions or want to share feedback? Send us a message below.
              </p>

              <div className="max-w-xl mx-auto relative" style={{ minHeight: '340px' }}>
                <div
                  className="bg-white/10 backdrop-blur-md rounded-2xl p-6 sm:p-8 border border-white/15 transition-all duration-500"
                  style={{
                    opacity: formState === 'exiting' || formState === 'success' ? 0 : 1,
                    transform:
                      formState === 'exiting' || formState === 'success'
                        ? 'translateY(-12px) scale(0.98)'
                        : 'translateY(0) scale(1)',
                    pointerEvents: formState === 'success' ? 'none' : 'auto',
                    position: formState === 'success' ? 'absolute' : 'relative',
                    width: '100%',
                    left: 0,
                  }}
                >
                  <div className="grid gap-3.5">
                    <input
                      type="text"
                      placeholder="Your Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={formState === 'submitting'}
                      className="w-full px-4 py-3.5 rounded-xl bg-white text-ink placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={formState === 'submitting'}
                      className="w-full px-4 py-3.5 rounded-xl bg-white text-ink placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                    <textarea
                      placeholder="Tell us about your requirements..."
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      disabled={formState === 'submitting'}
                      className="w-full px-4 py-3.5 rounded-xl bg-white text-ink placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
                    />

                    {error && <p className="text-rose-300 text-sm text-left">{error}</p>}

                    <button
                      onClick={handleSubmit}
                      disabled={formState === 'submitting'}
                      className="w-full bg-gradient-royal-wine hover:opacity-95 text-white px-6 py-4 rounded-xl font-semibold text-base shadow-lg transition-opacity disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      <span>{formState === 'submitting' ? 'Sending...' : 'Send Message'}</span>
                    </button>
                  </div>
                </div>

                <div
                  className="flex flex-col items-center justify-center gap-5 py-8 transition-all duration-500"
                  style={{
                    opacity: formState === 'success' ? 1 : 0,
                    transform:
                      formState === 'success' ? 'translateY(0)' : 'translateY(16px)',
                    pointerEvents: formState === 'success' ? 'auto' : 'none',
                    position: formState === 'success' ? 'relative' : 'absolute',
                    width: '100%',
                    left: 0,
                    top: 0,
                  }}
                >
                  <div className="w-20 h-20 bg-teal-500/20 border border-teal-400/40 rounded-full flex items-center justify-center">
                    <CheckCircle2 className="w-10 h-10 text-teal-300" />
                  </div>
                  <div>
                    <h4 className="text-2xl font-bold text-white mb-1.5">Message Sent!</h4>
                    <p className="text-slate-300 text-sm max-w-sm">
                      Thanks for reaching out. We&apos;ll get back to you shortly.
                    </p>
                  </div>
                  <button
                    onClick={handleReset}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/25 bg-white/10 text-white text-sm font-medium hover:bg-white/20 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Send another message
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
