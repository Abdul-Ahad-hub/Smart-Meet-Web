'use client';

import { useState, useEffect } from 'react';
import { Video, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '../app/context/AuthContext';
import { useRouter } from 'next/navigation';

export default function Navigation() {
  const router = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { logout, isLoggedIn } = useAuth();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogout = () => {
    logout();
    setIsMobileMenuOpen(false);
    router.push('/auth');
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-md shadow-sm border-b border-[#E2EAE7]'
          : 'bg-white/80 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div
            className="flex items-center space-x-2.5 cursor-pointer"
            onClick={() => router.push('/')}
          >
            <div className="w-9 h-9 bg-brand rounded-xl flex items-center justify-center">
              <Video className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-ink tracking-tight">
              Smart<span className="text-brand">Meet</span>
            </span>
          </div>

          <div className="hidden md:flex items-center space-x-8">
            <a
              href="#howwork"
              className="text-muted-ink hover:text-brand transition-colors font-medium text-sm"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="text-muted-ink hover:text-brand transition-colors font-medium text-sm"
            >
              Features
            </a>
            <a
              href="#contact"
              className="text-muted-ink hover:text-brand transition-colors font-medium text-sm"
            >
              Contact
            </a>
            {isLoggedIn ? (
              <>
                <button
                  onClick={handleLogout}
                  className="text-muted-ink hover:text-rose-600 transition-colors font-medium text-sm"
                >
                  Logout
                </button>
                <Button
                  className="bg-brand hover:bg-brand-hover text-white px-5 py-2 rounded-xl font-semibold"
                  onClick={() => router.push('/main')}
                >
                  My Organizations
                </Button>
              </>
            ) : (
              <Button
                className="bg-brand hover:bg-brand-hover text-white px-5 py-2 rounded-xl font-semibold"
                onClick={() => router.push('/auth')}
              >
                Login
              </Button>
            )}
          </div>

          <button
            className="md:hidden p-2 rounded-xl text-muted-ink hover:text-brand hover:bg-surface transition-colors"
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden bg-white shadow-xl rounded-2xl border border-[#E2EAE7] mt-2 p-5 space-y-3">
            <a
              href="#howwork"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block text-muted-ink hover:text-brand font-medium py-1.5"
            >
              How It Works
            </a>
            <a
              href="#features"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block text-muted-ink hover:text-brand font-medium py-1.5"
            >
              Features
            </a>
            <a
              href="#contact"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block text-muted-ink hover:text-brand font-medium py-1.5"
            >
              Contact
            </a>
            {isLoggedIn ? (
              <div className="pt-2 space-y-2 border-t border-[#E2EAE7]">
                <Button
                  className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl font-semibold"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    router.push('/main');
                  }}
                >
                  My Organizations
                </Button>
                <Button
                  variant="outline"
                  className="w-full border-[#E2EAE7] text-rose-600 rounded-xl font-semibold"
                  onClick={handleLogout}
                >
                  Logout
                </Button>
              </div>
            ) : (
              <Button
                className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl font-semibold"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  router.push('/auth');
                }}
              >
                Login
              </Button>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
