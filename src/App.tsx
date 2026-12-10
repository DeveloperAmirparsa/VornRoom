/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AuthModal, WorkspaceOnboarding } from './components/AuthAndOnboarding.tsx';
import { NotFoundPage } from './components/NotFoundPage.tsx';
import { PublicLayout } from './components/PublicLayout.tsx';
import { PublicPages } from './components/PublicPages.tsx';
import {
  getPerformanceState,
  getPerformanceTier,
  subscribePerformance,
} from './lib/performance.ts';

// Route-level boundaries. The landing page and the shell stay in the initial graph;
// the live-room engine and the dashboard (8 tabs + charts) load on demand.
const LiveRoom = lazy(() =>
  import('./components/LiveRoom.tsx').then((m) => ({ default: m.LiveRoom })),
);
const OrganizerDashboard = lazy(() =>
  import('./components/OrganizerDashboard.tsx').then((m) => ({ default: m.OrganizerDashboard })),
);
const SuperAdminConsole = lazy(() =>
  import('./components/SuperAdminConsole.tsx').then((m) => ({ default: m.SuperAdminConsole })),
);

const PUBLIC_ROUTES = new Set(['/', '/classes', '/webinars', '/pricing', '/help', '/about']);

/** A deliberately plain fallback: no blur, no motion, paints instantly on weak GPUs. */
const RouteFallback: React.FC = () => {
  const { locale } = useApp();
  return (
    <div
      className="min-h-[100dvh] bg-[var(--fv-canvas)] text-[var(--fv-muted)] flex items-center justify-center p-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 text-sm">
        <span className="w-2.5 h-2.5 rounded-full bg-[#935073] animate-pulse" aria-hidden="true" />
        <span>{locale === 'fa' ? 'در حال بارگذاری...' : 'Loading...'}</span>
      </div>
    </div>
  );
};

/** Keeps Motion low-motion on the cheapest profiles without touching component code. */
const AdaptiveMotion: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState(() => getPerformanceState());
  useEffect(() => subscribePerformance(setState), []);
  const reducedMotion = state.reducedMotion || getPerformanceTier() === 'ultra' ? 'always' : 'user';
  return <MotionConfig reducedMotion={reducedMotion}>{children}</MotionConfig>;
};

const AppRouter: React.FC = () => {
  const { locale, route, navigate, firebaseUser, isGuest, authLoading, organizations, ensureAuth, signOut } = useApp();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const isFa = locale === 'fa';
  const openAuth = () => {
    ensureAuth();
    setAuthModalOpen(true);
  };

  const rawPathname = route.split('?')[0] || '/';
  const pathname = rawPathname.length > 1 && rawPathname.endsWith('/') ? rawPathname.slice(0, -1) : rawPathname;

  if (pathname === '/super-admin' || pathname.startsWith('/super-admin/')) {
    return <SuperAdminConsole />;
  }

  if (pathname === '/room' || pathname.startsWith('/room/')) {
    const rest = pathname.slice('/room'.length).replace(/^\/+/, '');
    const segments = rest.split('/').filter(Boolean);
    const sessionId = segments[0] || '';
    if (!sessionId || segments.length > 1) {
      return (
        <PublicLayout onOpenAuth={openAuth}>
          <NotFoundPage onOpenAuth={openAuth} />
          <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        </PublicLayout>
      );
    }
    return (
      <>
        <LiveRoom sessionId={sessionId} onOpenAuth={openAuth} />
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
          <div className="fv-glass rounded-[24px] px-8 py-6 text-sm text-[var(--fv-muted)] flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#935073]" />
            <span>{isFa ? 'در حال آماده‌سازی پنل...' : 'Loading workspace...'}</span>
          </div>
        </div>
      );
    }

    if (!firebaseUser || isGuest) {
      return (
        <PublicLayout onOpenAuth={openAuth}>
          <div className="max-w-lg mx-auto px-4 py-20 text-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className="fv-glass rounded-[28px] p-8 space-y-5"
            >
              <h1 className="text-2xl font-bold">
                {isGuest
                  ? isFa
                    ? 'حساب مهمان امکان ورود به داشبورد را ندارد'
                    : 'Dashboard requires a permanent account'
                  : isFa
                    ? 'برای دیدن داشبورد وارد شوید'
                    : 'Sign in to access your dashboard'}
              </h1>
              <p className="text-sm text-[var(--fv-muted)]">
                {isGuest
                  ? isFa
                    ? 'نشست مهمان فقط برای شرکت در جلسات و مرور صفحات عمومی است. برای ساخت سازمان یا کلاس، ثبت‌نام کنید یا وارد شوید.'
                    : 'Guest sessions are temporary and restricted from workspace creation, billing, and organization management.'
                  : isFa
                    ? 'با حساب خود وارد شوید تا کلاس‌ها و سازمان خود را مدیریت کنید.'
                    : 'Sign in with your account to manage your classrooms and workspace.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openAuth}
                  className="h-11 px-6 rounded-[14px] vd-btn-primary text-sm font-semibold cursor-pointer"
                >
                  {isFa ? 'ورود / ثبت‌نام' : 'Sign In / Register'}
                </button>
                {isGuest && (
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="h-11 px-5 rounded-[14px] fv-solid-panel text-sm cursor-pointer"
                  >
                    {isFa ? 'خروج از حالت مهمان' : 'Exit Guest'}
                  </button>
                )}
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
      <PublicLayout onOpenAuth={openAuth}>
        <NotFoundPage onOpenAuth={openAuth} />
        <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout onOpenAuth={openAuth}>
      <PublicPages onOpenAuth={openAuth} />
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </PublicLayout>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AdaptiveMotion>
        <Suspense fallback={<RouteFallback />}>
          <AppRouter />
        </Suspense>
      </AdaptiveMotion>
    </AppProvider>
  );
}

