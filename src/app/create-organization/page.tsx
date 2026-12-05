'use client';

import { useState } from 'react';
import { Video, ArrowLeft, AlertCircle, Loader2, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { API_PREFIX } from '@/constants/api';

export default function CreateOrganization() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    domainName: '',
    domainRestrictionFlag: false,
  });

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (error) setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const result = await axios.post(
        `${API_PREFIX}/api/CreateOrganization`,
        formData,
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );

      if (result.status === 201) {
        router.push('/main');
      } else {
        setError('Unexpected response while creating organization.');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || 'Failed to create organization.');
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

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
            onClick={() => router.push('/main')}
            className="text-muted-ink hover:text-brand"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Organizations
          </Button>
        </div>
      </nav>

      <div className="flex items-center justify-center px-4 py-12 relative z-10">
        <div className="w-full max-w-2xl bg-white rounded-3xl p-8 card-shadow border border-slate-200/80">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-ink mb-2">Create New Organization</h1>
            <p className="text-base text-muted-ink">
              Set up your organization details and generate an instant invite code for your team.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl mb-6 text-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-ink mb-2">
                Organization Name *
              </label>
              <Input
                type="text"
                placeholder="e.g., Engineering Team"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="h-11 rounded-xl border-slate-200 focus:border-brand focus:ring-brand/20"
                required
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink mb-2">Description</label>
              <textarea
                placeholder="Describe your organization or team focus..."
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand resize-none"
                disabled={isLoading}
              />
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.domainRestrictionFlag}
                  onChange={(e) =>
                    handleInputChange('domainRestrictionFlag', e.target.checked)
                  }
                  className="w-4 h-4 text-brand rounded border-slate-300 focus:ring-brand"
                  disabled={isLoading}
                />
                <div className="flex items-center gap-2 text-sm font-medium text-ink">
                  <Shield className="w-4 h-4 text-brand" />
                  Restrict joining by email domain (optional)
                </div>
              </label>

              {formData.domainRestrictionFlag && (
                <Input
                  type="text"
                  placeholder="e.g., company.com"
                  value={formData.domainName}
                  onChange={(e) => handleInputChange('domainName', e.target.value)}
                  className="h-10 rounded-xl border-slate-200 bg-white"
                  required={formData.domainRestrictionFlag}
                  disabled={isLoading}
                />
              )}
            </div>

            <Button
              type="submit"
              className="w-full bg-gradient-royal-wine hover:opacity-95 text-white h-12 rounded-xl font-semibold text-base shadow-lg shadow-indigo-600/20"
              disabled={!formData.name.trim() || isLoading}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Organization...
                </span>
              ) : (
                'Create Organization'
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
