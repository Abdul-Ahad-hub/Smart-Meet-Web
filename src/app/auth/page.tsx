'use client';

import { Suspense, useState } from 'react';
import {
  Video,
  Eye,
  EyeOff,
  ArrowLeft,
  Mail,
  Lock,
  User,
  Upload,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import axios from 'axios';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { API_PREFIX } from '@/constants/api';
import Loader from '@/components/ui/loader';

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const [isLogin, setIsLogin] = useState(true);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState<{
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    image: string | File;
  }>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    image: '',
  });

  const getSafeRedirect = () => {
    if (redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')) {
      return redirectParam;
    }
    return '/main';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (!isLogin) {
        if (formData.confirmPassword !== formData.password) {
          setError('Passwords do not match.');
          return;
        }
        const data = new FormData();
        data.append('name', formData.name);
        data.append('email', formData.email);
        data.append('password', formData.password);
        if (formData.image instanceof File) {
          data.append('image', formData.image);
        }

        try {
          const result = await axios.post(`${API_PREFIX}/api/signup`, data);
          const token = result.data?.Token || result.data?.token;
          if (token) {
            login(token);
            router.push('/auth/activate');
          }
        } catch (signupError) {
          if (axios.isAxiosError(signupError)) {
            if (signupError.response?.status === 409) {
              setIsLogin(true);
              setError('An account with this email already exists. Please sign in.');
            } else {
              setError(signupError.response?.data?.message || 'Unable to create account.');
            }
          } else {
            setError('Unable to create account.');
          }
        }
      } else {
        try {
          const result = await axios.post(`${API_PREFIX}/api/login`, {
            email: formData.email,
            password: formData.password,
          });
          const token = result.data?.Token || result.data?.token;
          if (token) {
            login(token);
            router.push(getSafeRedirect());
          }
        } catch (loginError) {
          if (axios.isAxiosError(loginError)) {
            const message = loginError.response?.data?.message || '';
            const activationToken =
              loginError.response?.data?.Token || loginError.response?.data?.token;

            if (message === 'inactive') {
              if (activationToken) {
                login(activationToken);
              }
              await axios
                .post(`${API_PREFIX}/api/ForgetPassword`, {
                  email: formData.email,
                })
                .catch(() => {});
              router.push('/auth/activate');
              return;
            }

            setError(
              message === 'Forbidden'
                ? 'Incorrect password.'
                : message || 'Unable to sign in.'
            );
          } else {
            setError('Unable to sign in.');
          }
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (error) setError('');
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col px-4 py-6 relative overflow-hidden">
      <div className="absolute top-16 left-16 w-72 h-72 bg-brand/5 rounded-full blur-3xl animate-float pointer-events-none" />
      <div
        className="absolute bottom-16 right-16 w-96 h-96 bg-accent-teal/5 rounded-full blur-3xl animate-float pointer-events-none"
        style={{ animationDelay: '2s' }}
      />

      <div className="max-w-7xl w-full mx-auto mb-4 relative z-10">
        <Button
          variant="ghost"
          className="text-muted-ink hover:text-brand transition-colors"
          onClick={() => router.push('/')}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </Button>
      </div>

      <div className="flex-1 flex items-center justify-center relative z-10 pb-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-3xl p-8 card-shadow border border-slate-200/80">
            <div className="flex items-center justify-center space-x-3 mb-7">
              <div className="w-11 h-11 bg-gradient-royal-wine rounded-xl flex items-center justify-center shadow-sm">
                <Video className="w-6 h-6 text-white" />
              </div>
              <span className="text-2xl font-bold text-ink">
                Smart<span className="text-gradient">Meet</span>
              </span>
            </div>

            <div className="bg-slate-100 rounded-2xl p-1 mb-7">
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  className={`py-2.5 px-4 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    isLogin
                      ? 'bg-white text-brand shadow-sm'
                      : 'text-muted-ink hover:text-ink'
                  }`}
                  onClick={() => {
                    setIsLogin(true);
                    setError('');
                  }}
                  disabled={isLoading}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={`py-2.5 px-4 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    !isLogin
                      ? 'bg-white text-brand shadow-sm'
                      : 'text-muted-ink hover:text-ink'
                  }`}
                  onClick={() => {
                    setIsLogin(false);
                    setError('');
                  }}
                  disabled={isLoading}
                >
                  Sign Up
                </button>
              </div>
            </div>

            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-ink mb-1">
                {isLogin ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="text-sm text-muted-ink">
                {isLogin
                  ? 'Sign in to manage organizations and meetings'
                  : 'Get started with intelligent meeting analytics'}
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <p className="text-rose-800 text-sm">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    type="text"
                    placeholder="Full name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className="pl-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                    required={!isLogin}
                    disabled={isLoading}
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type="email"
                  placeholder="Email address"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="pl-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                  required
                  disabled={isLoading}
                />
              </div>

              {!isLogin && (
                <div>
                  <label className="block text-xs font-medium text-muted-ink mb-1.5">
                    Profile photo (optional)
                  </label>
                  <div className="relative">
                    <Upload className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      type="file"
                      accept="image/png, image/jpeg"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          const file = e.target.files[0];
                          if (!['image/png', 'image/jpeg'].includes(file.type)) {
                            setError('Please select a PNG or JPEG image.');
                            return;
                          }
                          setFormData((prev) => ({ ...prev, image: file }));
                          if (error) setError('');
                        }
                      }}
                      className="pl-10 h-11 py-2 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                      disabled={isLoading}
                    />
                  </div>
                </div>
              )}

              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  className="pl-10 pr-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                  required
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink transition-colors"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {!isLogin && (
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    type="password"
                    placeholder="Confirm password"
                    value={formData.confirmPassword}
                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                    className="pl-10 h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                    required={!isLogin}
                    disabled={isLoading}
                  />
                </div>
              )}

              {isLogin && (
                <div className="flex justify-end items-center text-sm">
                  <button
                    type="button"
                    onClick={() => router.push('/forgetRequest/findAccount')}
                    className="text-brand hover:text-accent-teal font-medium transition-colors"
                    disabled={isLoading}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-11 rounded-xl font-semibold text-base shadow-lg shadow-indigo-600/20 disabled:opacity-60"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {isLogin ? 'Signing In...' : 'Creating Account...'}
                  </span>
                ) : (
                  <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
                )}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Auth() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface flex items-center justify-center">
          <Loader label="Loading..." />
        </div>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
