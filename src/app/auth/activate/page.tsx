'use client';

import { useState } from 'react';
import { Video, ArrowLeft, KeyRound, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import axios from 'axios';
import { API_PREFIX } from '@/constants/api';
import { useRouter } from 'next/navigation';

export default function Activate() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({ code: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session missing. Please log in again to receive a new activation code.');
        return;
      }

      const result = await axios.post(
        `${API_PREFIX}/api/activateAccount`,
        { code: formData.code.trim() },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (result.data) {
        router.push('/main');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || 'Invalid activation code. Please try again.');
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col px-4 py-6 relative overflow-hidden">
      <div className="absolute top-16 left-16 w-72 h-72 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-16 right-16 w-96 h-96 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl w-full mx-auto mb-4 relative z-10">
        <Button
          variant="ghost"
          className="text-muted-ink hover:text-brand"
          onClick={() => router.push('/auth')}
          disabled={isLoading}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Login
        </Button>
      </div>

      <div className="flex-1 flex items-center justify-center relative z-10 pb-8">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 card-shadow border border-slate-200/80">
          <div className="flex items-center justify-center space-x-3 mb-7">
            <div className="w-11 h-11 bg-gradient-royal-wine rounded-xl flex items-center justify-center shadow-sm">
              <Video className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-ink">
              Smart<span className="text-gradient">Meet</span>
            </span>
          </div>

          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-ink mb-1">Activate Your Account</h2>
            <p className="text-sm text-muted-ink">
              Enter the 6-digit verification code sent to your email
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <p className="text-rose-800 text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Enter activation code"
                value={formData.code}
                onChange={(e) => {
                  setFormData({ code: e.target.value });
                  if (error) setError('');
                }}
                className="pl-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                required
                disabled={isLoading}
              />
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-11 rounded-xl font-semibold text-base shadow-lg shadow-indigo-600/20"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Activating...
                </span>
              ) : (
                <span>Activate Account</span>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
