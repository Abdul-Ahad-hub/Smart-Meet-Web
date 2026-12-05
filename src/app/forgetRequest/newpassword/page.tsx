'use client';

import { useState, useEffect } from 'react';
import {
  Video,
  Eye,
  EyeOff,
  ArrowLeft,
  Lock,
  KeyRound,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { API_PREFIX } from '@/constants/api';
import { useAuth } from '@/app/context/AuthContext';
import Loader from '@/components/ui/loader';

export default function ResetPassword() {
  const router = useRouter();
  const { login } = useAuth();
  const [isActivation, setActivation] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [formData, setFormData] = useState({
    code: '',
    password: '',
    confirmPassword: '',
    email: '',
  });

  useEffect(() => {
    setIsClient(true);
    const email = localStorage.getItem('email') ?? '';
    setFormData((prev) => ({ ...prev, email }));
  }, []);

  async function sendCodeAgain() {
    setErrorMsg('');
    setInfoMsg('');
    try {
      await axios.post(`${API_PREFIX}/api/ForgetPassword`, {
        email: formData.email,
      });
      setInfoMsg('A new verification code has been sent to your email.');
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || 'Failed to resend code.');
      } else {
        setErrorMsg('Failed to resend code.');
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setIsLoading(true);

    try {
      if (isActivation) {
        const result = await axios.post(`${API_PREFIX}/api/verifyResetCode`, {
          email: formData.email,
          code: formData.code.trim(),
        });
        if (result.status === 200) {
          setActivation(false);
          setInfoMsg('Code verified. Choose your new password.');
        }
      } else {
        if (formData.confirmPassword !== formData.password) {
          setErrorMsg('Passwords do not match.');
          return;
        }
        const result = await axios.post(
          `${API_PREFIX}/api/resetPassword`,
          {
            email: formData.email,
            password: formData.password,
          },
          { headers: { 'Content-Type': 'application/json' } }
        );
        if (result.status === 200) {
          const token = result.data?.token || result.data?.Token;
          if (token) {
            login(token);
          }
          localStorage.removeItem('email');
          router.push('/main');
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || err.message || 'Request failed.');
      } else {
        setErrorMsg('An unexpected error occurred.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg('');
  };

  if (!isClient) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader label="Loading..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col px-4 py-6 relative overflow-hidden">
      <div className="absolute top-16 left-16 w-72 h-72 bg-brand/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-16 right-16 w-96 h-96 bg-accent-teal/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl w-full mx-auto mb-4 relative z-10">
        <Button
          variant="ghost"
          className="text-muted-ink hover:text-brand"
          onClick={() => router.push('/auth')}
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
            <h2 className="text-xl font-bold text-ink mb-1">
              {isActivation ? 'Verify Reset Code' : 'Set New Password'}
            </h2>
            {formData.email && (
              <p className="text-xs text-muted-ink">Account: {formData.email}</p>
            )}
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <p className="text-rose-800 text-sm">{errorMsg}</p>
            </div>
          )}

          {infoMsg && (
            <div className="mb-5 p-3.5 bg-teal-50 border border-teal-200 rounded-xl flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-accent-teal flex-shrink-0 mt-0.5" />
              <p className="text-teal-900 text-sm">{infoMsg}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isActivation ? (
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Enter reset code"
                  value={formData.code}
                  onChange={(e) => handleInputChange('code', e.target.value)}
                  className="pl-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                  required
                  disabled={isLoading}
                />
              </div>
            ) : (
              <>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="New password"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className="pl-10 pr-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                    required
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    type="password"
                    placeholder="Confirm new password"
                    value={formData.confirmPassword}
                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                    className="pl-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                    required
                    disabled={isLoading}
                  />
                </div>
              </>
            )}

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-11 rounded-xl font-semibold text-base shadow-lg shadow-indigo-600/20"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing...
                </span>
              ) : isActivation ? (
                'Verify Code'
              ) : (
                'Set New Password'
              )}
            </Button>
          </form>

          {isActivation && (
            <div className="flex justify-center mt-4">
              <button
                type="button"
                onClick={sendCodeAgain}
                className="text-sm text-brand hover:text-accent-teal font-medium transition-colors"
              >
                Resend verification code
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
