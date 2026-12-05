import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { AuthProvider } from './context/AuthContext';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SmartMeet - Intelligent Video Conferencing',
  description:
    'Track real engagement, not just attendance. Get automated insights that help you run better meetings.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased bg-surface text-muted-ink">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
