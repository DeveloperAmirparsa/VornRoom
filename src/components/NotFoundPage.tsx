import React from 'react';
import { ArrowLeft, ArrowRight, Compass, Home, LayoutDashboard, Ticket } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext.tsx';
import { COPY, formatNumber } from '../shared/i18n.ts';
import { VornLogoIcon } from './VornLogoIcon.tsx';

interface NotFoundPageProps {
  onOpenAuth?: () => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ onOpenAuth }) => {
  const { locale, route, navigate, firebaseUser } = useApp();
  const isFa = locale === 'fa';
  const t = COPY[locale];
  const BackArrow = isFa ? ArrowRight : ArrowLeft;
  const requestedPath = route.split('?')[0] || '/';

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16 sm:py-24 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full fv-glass rounded-[32px] p-7 sm:p-12 text-center space-y-7 overflow-hidden"
      >
        <div
          className="pointer-events-none absolute -top-24 start-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[#935073]/25 dark:bg-[#F6DBC0]/15 blur-[90px]"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col items-center gap-4">
          <div className="inline-flex items-center gap-3 px-4 py-2 rounded-[16px] fv-glass-blue">
            <VornLogoIcon size="sm" />
            <span dir="ltr" className="font-vorn-wordmark text-2xl sm:text-3xl leading-none">
              {t.brand}
            </span>
          </div>

          <div
            className="text-7xl sm:text-8xl font-extrabold tracking-tight font-mono-tabular leading-none select-none bg-gradient-to-br from-[#502D55] via-[#935073] to-[#C88A5B] dark:from-[#F8F4E9] dark:via-[#F6DBC0] dark:to-[#D49AB8] bg-clip-text text-transparent"
            aria-label="404"
          >
            {isFa ? formatNumber(404, 'fa') : '404'}
          </div>
        </div>

        <div className="relative z-10 max-w-lg mx-auto space-y-3">
          <h1 className="text-2xl sm:text-3xl font-bold text-balance">
            {isFa ? 'این صفحه یا اتاق پیدا نشد' : 'We couldn’t find this room or page'}
          </h1>
          <p className="text-sm sm:text-base text-[var(--fv-muted)] leading-relaxed">
            {isFa
              ? 'نشانی واردشده ممکن است تغییر کرده باشد، جلسه به پایان رسیده باشد یا لینک اشتباه باشد.'
              : 'The address may have moved, the live session may have ended, or the link has a typo.'}
          </p>
          <div
            dir="ltr"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] fv-solid-panel text-xs font-mono-tabular text-[var(--fv-muted)] max-w-full truncate"
          >
            <Compass className="w-3.5 h-3.5 text-[#935073] dark:text-[#F6DBC0] shrink-0" />
            <span className="truncate">{requestedPath}</span>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate('/')}
            className="h-11 px-6 rounded-[14px] vd-btn-primary text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>{isFa ? 'صفحه اصلی' : 'Back to Home'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate('/webinars')}
            className="h-11 px-5 rounded-[14px] fv-glass-blue hover:border-[var(--fv-accent)] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Ticket className="w-4 h-4 text-[#935073] dark:text-[#F6DBC0]" />
            <span>{t.navWebinars}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              if (firebaseUser) navigate('/dashboard');
              else if (onOpenAuth) onOpenAuth();
              else navigate('/');
            }}
            className="h-11 px-5 rounded-[14px] fv-solid-panel hover:border-[var(--fv-accent)] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <LayoutDashboard className="w-4 h-4 text-[#935073] dark:text-[#F6DBC0]" />
            <span>{firebaseUser ? t.dashboard : t.signIn}</span>
          </motion.button>

          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) window.history.back();
              else navigate('/');
            }}
            className="h-11 px-4 rounded-[14px] text-xs font-medium text-[var(--fv-muted)] hover:text-[var(--fv-ink)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BackArrow className="w-3.5 h-3.5" />
            <span>{isFa ? 'بازگشت به صفحه قبل' : 'Go Back'}</span>
          </button>
        </div>
      </motion.div>
    </section>
  );
};
