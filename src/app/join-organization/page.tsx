'use client';

import { useState } from 'react';
import { Video, ArrowLeft, Hash, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { API_PREFIX } from '@/constants/api';

export default function JoinOrganization() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [code, setCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    try {
      const result = await axios.post(
        `${API_PREFIX}/api/JoinOrganization`,
        { code: code.trim() },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );
      if (result.status === 201) {
        router.push('/main');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || 'Unable to join organization.');
      } else {
        setErrorMsg('An unexpected error occurred.');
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
          onClick={() => router.push('/main')}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Organizations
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
            <h2 className="text-xl font-bold text-ink mb-1">Join an Organization</h2>
            <p className="text-sm text-muted-ink">
              Enter the invite code shared by your organization administrator
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <p className="text-rose-800 text-sm">{errorMsg}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Hash className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Enter organization code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (errorMsg) setErrorMsg('');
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
                  Joining...
                </span>
              ) : (
                'Join Organization'
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
