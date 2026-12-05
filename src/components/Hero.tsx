'use client';

import {
  ArrowRight,
  Users,
  BarChart3,
  FileText,
  LogIn,
  Mic,
  Video,
  PhoneOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '../app/context/AuthContext';
import { useRouter } from 'next/navigation';

export default function Hero() {
  const { isLoggedIn } = useAuth();
  const router = useRouter();

  return (
    <section className="relative pt-28 pb-20 px-4 sm:px-6 lg:px-8 bg-white border-b border-[#E2EAE7]">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="text-center lg:text-left space-y-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-soft border border-brand/20 text-forest text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-brand animate-pulse" />
              AI-Powered Meeting Engagement Analytics
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-ink leading-tight tracking-tight">
                Meet Smarter with{' '}
                <span className="text-brand">SmartMeet</span>
              </h1>
              <p className="text-lg sm:text-xl text-muted-ink max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                Track real engagement, not just attendance. Get automated gaze, posture, and participation insights after every session.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3.5 justify-center lg:justify-start">
              <Button
                className="bg-brand hover:bg-brand-hover text-white px-7 h-12 rounded-xl font-semibold text-base group"
                onClick={() => router.push(isLoggedIn ? '/main' : '/auth')}
              >
                {isLoggedIn ? 'Open Workspace' : 'Start Collaborating'}
                <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Button>
              {!isLoggedIn && (
                <Button
                  variant="outline"
                  onClick={() => router.push('/auth')}
                  className="border-[#D5E1DD] text-ink hover:border-forest hover:text-forest hover:bg-forest-soft px-7 h-12 rounded-xl font-semibold text-base"
                >
                  <LogIn className="mr-2 w-4 h-4" />
                  Sign In
                </Button>
              )}
            </div>
          </div>

          {/* Mock Video Interface — Clean Flat Careem Styling */}
          <div className="relative">
            <div className="bg-surface rounded-3xl p-6 card-shadow border border-[#E2EAE7]">
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="aspect-video bg-[#00493E] rounded-2xl flex items-center justify-center relative overflow-hidden">
                  <div className="w-14 h-14 bg-brand rounded-full flex items-center justify-center animate-pulse-glow">
                    <Users className="w-7 h-7 text-white" />
                  </div>
                  <div className="absolute bottom-2.5 left-2.5 bg-white px-2.5 py-1 rounded-lg text-xs font-semibold text-ink">
                    Ayesha
                  </div>
                </div>
                <div className="aspect-video bg-[#0B1F1A] rounded-2xl flex items-center justify-center relative overflow-hidden">
                  <div className="w-14 h-14 bg-brand-bright rounded-full flex items-center justify-center">
                    <Users className="w-7 h-7 text-[#00382F]" />
                  </div>
                  <div className="absolute bottom-2.5 left-2.5 bg-white px-2.5 py-1 rounded-lg text-xs font-semibold text-ink">
                    Ali
                  </div>
                </div>
              </div>

              <div className="flex justify-center space-x-3 mb-5">
                <div className="w-11 h-11 bg-brand rounded-full flex items-center justify-center text-white">
                  <Mic className="w-5 h-5" />
                </div>
                <div className="w-11 h-11 bg-white rounded-full flex items-center justify-center border border-[#E2EAE7] text-ink">
                  <Video className="w-5 h-5" />
                </div>
                <div className="w-11 h-11 bg-rose-500 rounded-full flex items-center justify-center text-white">
                  <PhoneOff className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#E2EAE7]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-sm font-semibold text-ink">Live Engagement</span>
                  <BarChart3 className="w-4 h-4 text-brand" />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-ink">Attention Level</span>
                    <span className="font-bold text-brand">94%</span>
                  </div>
                  <div className="w-full bg-[#E9FBF1] rounded-full h-2">
                    <div className="bg-brand h-2 rounded-full w-[94%]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="hidden sm:flex absolute -top-4 -right-4 bg-white rounded-2xl p-3.5 card-shadow border border-[#E2EAE7] animate-float">
              <FileText className="w-6 h-6 text-forest" />
            </div>
            <div
              className="hidden sm:flex absolute -bottom-4 -left-4 bg-white rounded-2xl p-3.5 card-shadow border border-[#E2EAE7] animate-float"
              style={{ animationDelay: '1.2s' }}
            >
              <BarChart3 className="w-6 h-6 text-brand" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
