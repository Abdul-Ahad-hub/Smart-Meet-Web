'use client';

import { useState } from 'react';
import { Video, ArrowLeft, Mail, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { API_PREFIX } from '@/constants/api';

export default function FindAccount() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    try {
      const result = await axios.post(`${API_PREFIX}/api/ForgetPassword`, {
        email: email.trim(),
      });
      if (result.status === 200) {
        localStorage.setItem('email', email.trim());
        router.push('/forgetRequest/newpassword');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || 'Could not find an account with that email.');
      } else {
        setErrorMsg('An unexpected error occurred.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col px-4 py-6">
      <div className="max-w-7xl w-full mx-auto mb-4">
        <Button
          variant="ghost"
          className="text-muted-ink hover:text-brand"
          onClick={() => router.push('/auth')}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Login
        </Button>
      </div>

      <div className="flex-1 flex items-center justify-center pb-8">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 card-shadow border border-[#E2EAE7]">
          <div className="flex items-center justify-center space-x-3 mb-7">
            <div className="w-11 h-11 bg-brand rounded-xl flex items-center justify-center">
              <Video className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-ink">
              Smart<span className="text-brand">Meet</span>
            </span>
          </div>

          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-ink mb-1">Reset Password</h2>
            <p className="text-sm text-muted-ink">
              Enter your account email and we&apos;ll send you a verification code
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
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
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
              className="w-full bg-brand hover:bg-brand-hover text-white h-11 rounded-xl font-semibold text-base"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending Code...
                </span>
              ) : (
                'Send Reset Code'
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
