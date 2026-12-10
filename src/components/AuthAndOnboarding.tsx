import React, { useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, LogIn, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { VornLogoIcon } from './VornLogoIcon.tsx';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const { locale, signIn, authError, clearAuthError, navigate } = useApp();
  const isFa = locale === 'fa';
  const [busy, setBusy] = useState(false);
  const [roomInput, setRoomInput] = useState('');

  const handleGoogleSignIn = async () => {
    setBusy(true);
    const ok = await signIn();
    setBusy(false);
    if (ok) {
      onClose();
      navigate('/dashboard');
    }
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomInput.trim();
    if (!cleaned) return;
    const match = cleaned.match(/\/room\/([a-zA-Z0-9-]+.*)/);
    if (match) {
      onClose();
      navigate(`/room/${match[1]}`);
      return;
    }
    onClose();
    navigate(`/room/${cleaned}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-[#160A1A]/60 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="fv-glass w-full max-w-md rounded-[28px] p-6 sm:p-8 space-y-5 relative"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 end-4 h-9 w-9 rounded-[11px] inline-flex items-center justify-center hover:bg-[#502D55]/12 dark:hover:bg-[#F6DBC0]/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <VornLogoIcon size="sm" />
                <h2 className="text-xl font-bold">
                  {isFa ? 'ورود به' : 'Sign in to'}
                </h2>
                <span dir="ltr" className="font-vorn-wordmark text-3xl leading-none pt-1">
                  VornRoom
                </span>
              </div>
              <p className="text-sm text-[var(--fv-muted)]">
                {isFa
                  ? 'با گوگل وارد شوید تا کلاس بسازید.'
                  : 'Sign in with Google to create rooms and manage your workspace.'}
              </p>
            </div>

            {authError && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[14px] p-3 bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div>{authError}</div>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="underline font-medium cursor-pointer"
                  >
                    {isFa ? 'بستن' : 'Dismiss'}
                  </button>
                </div>
              </motion.div>
            )}

            <motion.button
              type="button"
              disabled={busy}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGoogleSignIn}
              className="w-full h-12 rounded-[14px] vd-btn-primary font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {busy
                  ? isFa
                    ? 'در حال اتصال...'
                    : 'Opening sign-in...'
                  : isFa
                    ? 'ورود با گوگل'
                    : 'Continue with Google'}
              </span>
            </motion.button>

            <p className="text-xs text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'اگر پنجره ورود باز نشد، اجازه بازشدن پاپ‌آپ را بدهید.'
                : 'Allow browser popups if the sign-in window is blocked.'}
            </p>

            <form onSubmit={handleJoinByCode} className="pt-4 border-t border-[var(--fv-border)] space-y-2.5">
              <label className="block text-xs font-medium text-[var(--fv-muted)]">
                {isFa ? 'ورود مهمان با لینک یا کد اتاق' : 'Guest Entry (Room ID or Link)'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder={isFa ? 'کد یا لینک اتاق...' : 'Room ID or invite link...'}
                  className="flex-1 h-10 px-3 rounded-[11px] vd-surface-input text-xs"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-[11px] fv-glass-blue text-xs font-semibold cursor-pointer hover:border-[var(--fv-accent)]"
                >
                  {isFa ? 'ورود' : 'Join'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const WorkspaceOnboarding: React.FC = () => {
  const { locale, profile, refreshMe, signOut } = useApp();
  const isFa = locale === 'fa';
  const [workspaceType, setWorkspaceType] = useState<'personal' | 'institute'>('institute');
  const [orgName, setOrgName] = useState('');
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) return;
    setSaving(true);
    setError('');
    try {
      if (displayName.trim() && displayName.trim() !== profile?.displayName) {
        await authFetch('/api/me/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ displayName: displayName.trim() }),
        });
      }
      const resp = await authFetch('/api/orgs', {
        method: 'POST',
        body: JSON.stringify({ name: orgName.trim(), workspaceType }),
      });
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to create workspace');
      }
      await refreshMe();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to initialize workspace');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--fv-canvas)] flex items-center justify-center p-4 relative overflow-hidden isolate">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="vd-orb-a absolute -top-20 start-1/4 w-96 h-96 rounded-full bg-[#935073]/25 blur-[120px]" />
        <div className="vd-orb-b absolute -bottom-24 end-1/4 w-96 h-96 rounded-full bg-[#F6DBC0]/45 dark:bg-[#502D55]/50 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="fv-glass w-full max-w-lg rounded-[28px] p-8 space-y-6"
      >
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <VornLogoIcon size="sm" />
              <span dir="ltr" className="font-vorn-wordmark text-3xl inline-block">
                VornRoom
              </span>
            </div>
            <h1 className="text-2xl font-bold">
              {isFa ? 'ساخت فضای کاری' : 'Set up your workspace'}
            </h1>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="text-xs text-[var(--fv-muted)] hover:text-[var(--fv-accent)] cursor-pointer"
          >
            {isFa ? 'خروج' : 'Sign out'}
          </button>
        </div>

        <p className="text-sm text-[var(--fv-muted)]">
          {isFa
            ? 'کلاس‌ها، اعضا و فایل‌های هر فضا کاملاً جدا هستند.'
            : 'Members, sessions, attendance, and files stay isolated per workspace.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setWorkspaceType('institute')}
              className={`p-4 rounded-[18px] border text-start space-y-2 cursor-pointer transition-all ${
                workspaceType === 'institute'
                  ? 'border-[#935073] dark:border-[#F6DBC0]/60 fv-glass-blue ring-1 ring-[#935073]/40'
                  : 'border-[var(--fv-border)] fv-solid-panel'
              }`}
            >
              <Building2 className="w-5 h-5 text-[#935073] dark:text-[#F6DBC0]" />
              <div className="font-semibold text-sm">{isFa ? 'آموزشگاه / تیم' : 'Training Institute'}</div>
              <div className="text-xs text-[var(--fv-muted)]">
                {isFa ? 'چند مدرس و مدیریت اعضا' : 'Multi-instructor & custom RBAC'}
              </div>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setWorkspaceType('personal')}
              className={`p-4 rounded-[18px] border text-start space-y-2 cursor-pointer transition-all ${
                workspaceType === 'personal'
                  ? 'border-[#935073] dark:border-[#F6DBC0]/60 fv-glass-blue ring-1 ring-[#935073]/40'
                  : 'border-[var(--fv-border)] fv-solid-panel'
              }`}
            >
              <User className="w-5 h-5 text-[#502D55] dark:text-[#F6DBC0]" />
              <div className="font-semibold text-sm">{isFa ? 'مدرس مستقل' : 'Personal Educator'}</div>
              <div className="text-xs text-[var(--fv-muted)]">
                {isFa ? 'شروع سریع کلاس فردی' : 'Fast-start solo classes'}
              </div>
            </motion.button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              {isFa ? 'نام شما در کلاس‌ها' : 'Your display name'}
            </label>
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={isFa ? 'مثلاً: سارا محمدی' : 'e.g. Dr. Sara Mohammadi'}
              className="w-full h-11 px-4 rounded-[12px] vd-surface-input text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              {workspaceType === 'institute'
                ? isFa
                  ? 'نام آموزشگاه یا موسسه'
                  : 'Institute name'
                : isFa
                  ? 'عنوان فضای آموزشی'
                  : 'Workspace title'}
            </label>
            <input
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder={
                workspaceType === 'institute'
                  ? isFa
                    ? 'مثلاً: آکادمی علوم داده'
                    : 'e.g. Tehran Data Academy'
                  : isFa
                    ? 'مثلاً: کلاس ریاضی'
                    : 'e.g. Karimi Physics Studio'
              }
              className="w-full h-11 px-4 rounded-[12px] vd-surface-input text-sm"
            />
          </div>

          {error && <div className="text-xs text-rose-500">{error}</div>}

          <motion.button
            type="submit"
            disabled={saving}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            className="w-full h-12 rounded-[14px] vd-btn-primary font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? (isFa ? 'در حال ساخت...' : 'Creating...') : isFa ? 'ساخت فضا و ورود' : 'Create & Continue'}</span>
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
};
