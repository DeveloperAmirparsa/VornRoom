import React, { useState } from 'react';
import { Globe, Megaphone, Menu, Monitor, Moon, Shield, Sun, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../context/AppContext.tsx';
import { COPY } from '../shared/i18n.ts';
import { VornLogoIcon } from './VornLogoIcon.tsx';
import { PerformanceModeSelect } from './PerformanceModeSelect.tsx';

interface PublicLayoutProps {
  children: React.ReactNode;
  onOpenAuth: () => void;
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children, onOpenAuth }) => {
  const { locale, setLocale, theme, setTheme, route, navigate, firebaseUser, isGuest, activeAnnouncements, signOut } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const t = COPY[locale];
  const currentPath = route.split('?')[0];
  const visibleAnnouncements = activeAnnouncements.filter((a) => !dismissedIds.includes(a.id));

  const navItems = [
    { path: '/classes', label: t.navClasses },
    { path: '/webinars', label: t.navWebinars },
    { path: '/pricing', label: t.navPricing },
    { path: '/help', label: t.navHelp },
    { path: '/about', label: t.navAbout },
  ];

  const handleNav = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--fv-canvas)] text-[var(--fv-ink)] transition-colors relative isolate overflow-x-clip">
      {/* Ambient Violet Dusk Gradient Backdrop */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="vd-orb-a absolute -top-32 start-[-8%] w-[32rem] h-[32rem] rounded-full bg-[#935073]/20 dark:bg-[#935073]/28 blur-[120px]" />
        <div className="vd-orb-b absolute top-1/3 end-[-10%] w-[36rem] h-[36rem] rounded-full bg-[#F6DBC0]/55 dark:bg-[#502D55]/50 blur-[130px]" />
        <div className="vd-orb-c absolute -bottom-36 start-1/3 w-[28rem] h-[28rem] rounded-full bg-[#502D55]/14 dark:bg-[#F6DBC0]/10 blur-[120px]" />
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[var(--fv-border)] fv-glass pt-safe">
        <div className="fv-page-container px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: iPhone-ratio VornRoom emblem + luxury cursive wordmark */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleNav('/')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#935073] py-1"
          >
            <VornLogoIcon size="sm" />
            <span dir="ltr" className="font-vorn-wordmark text-3xl sm:text-[34px] inline-block">
              {t.brand}
            </span>
          </motion.button>

          {/* Zone 2: 5 concise single-line nav links with animated underline */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--fv-muted)]">
            {navItems.map((item) => {
              const active = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#935073] ${
                    active ? 'text-[var(--fv-ink)] font-semibold' : 'hover:text-[var(--fv-ink)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <motion.span
                      layoutId="publicNavUnderline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-gradient-to-r from-[#502D55] via-[#935073] to-[#F6DBC0]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA + optional admin link + mobile menu toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {firebaseUser && !isGuest && (firebaseUser.isSuperAdmin || (firebaseUser.platformPermissions?.length ?? 0) > 0) && (
              <button
                type="button"
                onClick={() => navigate('/super-admin')}
                className="hidden sm:inline-flex h-11 px-3.5 rounded-[14px] fv-solid-panel text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:border-[var(--fv-accent)]"
              >
                <Shield className="w-3.5 h-3.5 text-[#935073]" />
                <span>{locale === 'fa' ? 'مدیریت کل' : 'Super Admin'}</span>
              </button>
            )}
            {isGuest && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="hidden sm:inline-flex h-11 px-3.5 rounded-[14px] fv-solid-panel text-xs font-medium items-center whitespace-nowrap shrink-0 cursor-pointer"
              >
                {locale === 'fa' ? 'خروج مهمان' : 'Exit Guest'}
              </button>
            )}
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => (firebaseUser && !isGuest ? navigate('/dashboard') : onOpenAuth())}
              className="h-11 px-5 rounded-[14px] vd-btn-primary text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#935073]"
            >
              {firebaseUser && !isGuest ? t.dashboard : isGuest ? (locale === 'fa' ? 'ورود / ثبت‌نام' : 'Sign In') : t.startFree}
            </motion.button>
            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden h-11 w-11 inline-flex items-center justify-center rounded-[14px] fv-solid-panel cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-y-auto max-h-[65dvh] fv-palette-scroll border-t border-[var(--fv-border)] fv-solid-panel px-4 py-3 space-y-1"
            >
              {navItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`w-full min-h-[44px] text-start px-3 py-2.5 rounded-[12px] text-sm font-medium cursor-pointer transition-colors ${
                    currentPath === item.path
                      ? 'bg-[#502D55]/12 dark:bg-[#935073]/30 text-[var(--fv-ink)] font-semibold'
                      : 'hover:bg-[#502D55]/8 dark:hover:bg-[#935073]/20'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {visibleAnnouncements.length > 0 && (
        <div className="fv-page-container px-4 sm:px-6 pt-3 space-y-2">
          {visibleAnnouncements.slice(0, 2).map((ann) => (
            <div key={ann.id} className="fv-glass rounded-[14px] px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="w-4 h-4 text-[#935073] shrink-0" />
                <span className="font-bold shrink-0">
                  {locale === 'fa' ? ann.titleFa : ann.titleEn || ann.titleFa}:
                </span>
                <span className="text-[var(--fv-muted)] truncate">
                  {locale === 'fa' ? ann.bodyFa : ann.bodyEn || ann.bodyFa}
                </span>
              </div>
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => setDismissedIds((prev) => [...prev, ann.id])}
                className="text-[var(--fv-muted)] hover:text-[var(--fv-ink)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <main className="flex-1">{children}</main>

      {/* Quiet Glass Footer with Theme & Language Controls */}
      <footer className="border-t border-[var(--fv-border)] fv-glass mt-16 sm:mt-20 pb-safe">
        <div className="fv-page-container px-4 sm:px-6 py-10 sm:py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="inline-flex items-center gap-3">
              <VornLogoIcon size="sm" />
              <div dir="ltr" className="font-vorn-wordmark text-3xl inline-block">
                {t.brand}
              </div>
            </div>
            <p className="text-sm text-[var(--fv-muted)] max-w-md leading-relaxed">
              {locale === 'fa'
                ? 'پلتفرم کلاس آنلاین، وبینار و فروش بلیط آموزشی به تومان با تخته سفید تعاملی و صدای شفاف.'
                : 'Online classrooms, live webinars, and Toman ticketing with voice-first clarity and interactive whiteboards.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-[12px] p-1 fv-glass-blue">
                {[
                  { id: 'light', icon: Sun, label: locale === 'fa' ? 'روشن' : 'Light' },
                  { id: 'dark', icon: Moon, label: locale === 'fa' ? 'تاریک' : 'Dark' },
                  { id: 'system', icon: Monitor, label: locale === 'fa' ? 'سیستم' : 'System' },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id as 'light' | 'dark' | 'system')}
                      aria-label={`${opt.id} theme`}
                      className={`px-2.5 py-1.5 rounded-[9px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                        active
                          ? 'bg-[#502D55] dark:bg-[#935073] text-[#F8F4E9] shadow-sm'
                          : 'text-[var(--fv-muted)] hover:text-[var(--fv-ink)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setLocale(locale === 'fa' ? 'en' : 'fa')}
                className="px-3 py-1.5 rounded-[12px] text-xs font-medium fv-solid-panel hover:border-[var(--fv-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-[#935073] dark:text-[#F6DBC0]" />
                <span>{locale === 'fa' ? 'English (LTR)' : 'فارسی (RTL)'}</span>
              </button>

              <PerformanceModeSelect compact />
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold">{locale === 'fa' ? 'امکانات' : 'Platform'}</div>
            <div className="flex flex-col items-start gap-2 text-[var(--fv-muted)]">
              <button type="button" onClick={() => handleNav('/classes')} className="hover:text-[var(--fv-accent)] cursor-pointer">
                {t.navClasses}
              </button>
              <button type="button" onClick={() => handleNav('/webinars')} className="hover:text-[var(--fv-accent)] cursor-pointer">
                {t.navWebinars}
              </button>
              <button type="button" onClick={() => handleNav('/pricing')} className="hover:text-[var(--fv-accent)] cursor-pointer">
                {t.navPricing}
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold">{locale === 'fa' ? 'راهنما و تماس' : 'Support'}</div>
            <div className="flex flex-col items-start gap-2 text-[var(--fv-muted)]">
              <button type="button" onClick={() => handleNav('/help')} className="hover:text-[var(--fv-accent)] cursor-pointer">
                {t.navHelp}
              </button>
              <button type="button" onClick={() => handleNav('/about')} className="hover:text-[var(--fv-accent)] cursor-pointer">
                {t.navAbout}
              </button>
              <button type="button" onClick={onOpenAuth} className="hover:text-[var(--fv-accent)] cursor-pointer">
                {t.signIn}
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[var(--fv-border)] py-4 text-center text-xs text-[var(--fv-muted)]">
          <span dir="ltr" className="font-semibold">VornRoom</span> ·{' '}
          {locale === 'fa'
            ? 'حریم خصوصی شفاف · بلیط‌فروشی و تسویه تومانی برای آموزشگاه‌ها'
            : 'Explicit Consent · Built for Online Classes & Ticketed Webinars'}
        </div>
      </footer>
    </div>
  );
};
