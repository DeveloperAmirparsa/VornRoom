/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AuthModal, WorkspaceOnboarding } from './components/AuthAndOnboarding.tsx';
import { LiveRoom } from './components/LiveRoom.tsx';
import { NotFoundPage } from './components/NotFoundPage.tsx';
import { OrganizerDashboard } from './components/OrganizerDashboard.tsx';
import { PublicLayout } from './components/PublicLayout.tsx';
import { PublicPages } from './components/PublicPages.tsx';

const PUBLIC_ROUTES = new Set(['/', '/classes', '/webinars', '/pricing', '/help', '/about']);

const AppRouter: React.FC = () => {
  const { locale, route, navigate, firebaseUser, authLoading, organizations } = useApp();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const isFa = locale === 'fa';

  const rawPathname = route.split('?')[0] || '/';
  const pathname = rawPathname.length > 1 && rawPathname.endsWith('/') ? rawPathname.slice(0, -1) : rawPathname;

  if (pathname === '/room' || pathname.startsWith('/room/')) {
    const rest = pathname.slice('/room'.length).replace(/^\/+/, '');
    const segments = rest.split('/').filter(Boolean);
    const sessionId = segments[0] || '';
    if (!sessionId || segments.length > 1) {
      return (
        <PublicLayout onOpenAuth={() => setAuthModalOpen(true)}>
          <NotFoundPage onOpenAuth={() => setAuthModalOpen(true)} />
          <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        </PublicLayout>
      );
    }
    return (
      <>
        <LiveRoom sessionId={sessionId} onOpenAuth={() => setAuthModalOpen(true)} />
        <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      </>
    );
  }

  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    if (authLoading) {
      return (
        <div className="min-h-[100dvh] bg-[var(--fv-canvas)] flex items-center justify-center p-6 relative overflow-hidden">
          <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            <div className="vd-orb-a absolute -top-24 start-1/4 w-96 h-96 rounded-full bg-[#935073]/25 blur-[110px]" />
            <div className="vd-orb-b absolute -bottom-24 end-1/4 w-96 h-96 rounded-full bg-[#F6DBC0]/35 dark:bg-[#502D55]/40 blur-[120px]" />
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="fv-glass rounded-[24px] px-8 py-6 text-sm text-[var(--fv-muted)] flex items-center gap-3"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#935073] animate-ping" />
            <span>{isFa ? 'در حال آماده‌سازی پنل...' : 'Loading workspace...'}</span>
          </motion.div>
        </div>
      );
    }

    if (!firebaseUser) {
      return (
        <PublicLayout onOpenAuth={() => setAuthModalOpen(true)}>
          <div className="max-w-lg mx-auto px-4 py-20 text-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className="fv-glass rounded-[28px] p-8 space-y-5"
            >
              <h1 className="text-2xl font-bold">
                {isFa ? 'برای دیدن داشبورد وارد شوید' : 'Sign in to access your dashboard'}
              </h1>
              <p className="text-sm text-[var(--fv-muted)]">
                {isFa
                  ? 'با حساب خود وارد شوید تا کلاس‌ها و سازمان خود را مدیریت کنید.'
                  : 'Sign in with your account to manage your classrooms and workspace.'}
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="h-11 px-6 rounded-[14px] vd-btn-primary text-sm font-semibold cursor-pointer"
                >
                  {isFa ? 'ورود' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="h-11 px-5 rounded-[14px] fv-glass-blue text-sm cursor-pointer"
                >
                  {isFa ? 'صفحه اصلی' : 'Home'}
                </button>
              </div>
            </motion.div>
          </div>
          <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        </PublicLayout>
      );
    }

    if (organizations.length === 0) {
      return <WorkspaceOnboarding />;
    }

    return <OrganizerDashboard />;
  }

  if (!PUBLIC_ROUTES.has(pathname)) {
    return (
      <PublicLayout onOpenAuth={() => setAuthModalOpen(true)}>
        <NotFoundPage onOpenAuth={() => setAuthModalOpen(true)} />
        <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout onOpenAuth={() => setAuthModalOpen(true)}>
      <PublicPages onOpenAuth={() => setAuthModalOpen(true)} />
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </PublicLayout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
