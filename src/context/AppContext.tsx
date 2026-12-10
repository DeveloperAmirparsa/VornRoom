import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  authFetch,
  getCurrentUser,
  logOut,
  signInWithGoogle,
  subscribeAuthState,
} from '../lib/firebase.ts';
import type { Locale, ThemeMode } from '../shared/i18n.ts';
import type { OrganizationSummary, UserProfile } from '../shared/types.ts';

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  resolvedDark: boolean;
  firebaseUser: FirebaseUser | null;
  authLoading: boolean;
  profile: UserProfile | null;
  organizations: OrganizationSummary[];
  activeOrg: OrganizationSummary | null;
  setActiveOrgId: (id: string) => void;
  route: string;
  navigate: (to: string) => void;
  refreshMe: () => Promise<void>;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Loads Firebase + starts the auth listener on demand (public pages defer it). */
  ensureAuth: () => void;
  authError: string | null;
  clearAuthError: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem('fv_locale');
    return saved === 'en' ? 'en' : 'fa';
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('fv_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'system';
  });

  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false,
  );

  const [route, setRoute] = useState<string>(() => window.location.pathname + window.location.search);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(() => localStorage.getItem('fv_org_id'));
  const [authError, setAuthError] = useState<string | null>(null);

  const resolvedDark = theme === 'dark' || (theme === 'system' && systemDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedDark);
  }, [resolvedDark]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'fa' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname + window.location.search);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', to);
      setRoute(to);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getCurrentUser()) {
      setProfile(null);
      setOrganizations([]);
      return;
    }
    try {
      const resp = await authFetch('/api/me');
      if (!resp.ok) throw new Error('Unable to fetch user profile');
      const data = await resp.json();
      setProfile(data.user);
      setOrganizations(data.organizations || []);
      if (data.organizations?.length > 0) {
        const saved = localStorage.getItem('fv_org_id');
        const exists = data.organizations.some((o: OrganizationSummary) => o.id === saved);
        if (!exists) {
          const firstId = data.organizations[0].id;
          localStorage.setItem('fv_org_id', firstId);
          setActiveOrgIdState(firstId);
        }
      }
    } catch (err) {
      console.error('refreshMe error:', err);
    }
  }, []);

  const authStartedRef = useRef(false);
  const authUnsubRef = useRef<(() => void) | null>(null);

  /**
   * Firebase Auth is the single most expensive thing the client can start: the SDK
   * plus a cross-origin auth iframe and its own scripts. Public pages do not need
   * any of it to render, so the listener starts only when something actually needs
   * auth state (dashboard/room routes, a returning signed-in visitor, first input,
   * or a 4 s fallback).
   */
  const ensureAuth = useCallback(() => {
    if (authStartedRef.current) return;
    authStartedRef.current = true;
    authUnsubRef.current = subscribeAuthState(async (u) => {
      setFirebaseUser(u);
      try {
        if (u) {
          localStorage.setItem('fv_has_session', '1');
          await refreshMe();
        } else {
          localStorage.removeItem('fv_has_session');
          setProfile(null);
          setOrganizations([]);
        }
      } finally {
        setAuthLoading(false);
      }
    });
  }, [refreshMe]);

  useEffect(() => {
    const path = window.location.pathname;
    const needsAuth = path.startsWith('/dashboard') || path.startsWith('/room');
    const hasSession = localStorage.getItem('fv_has_session') === '1';
    if (needsAuth || hasSession || authStartedRef.current) {
      ensureAuth();
      return;
    }

    let timer = 0;
    const start = () => {
      cleanup();
      ensureAuth();
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
      window.removeEventListener('touchstart', start);
    };
    window.addEventListener('pointerdown', start, { once: true, passive: true });
    window.addEventListener('keydown', start, { once: true });
    window.addEventListener('touchstart', start, { once: true, passive: true });
    timer = window.setTimeout(start, 4000);
    return cleanup;
  }, [ensureAuth, route]);

  useEffect(() => () => authUnsubRef.current?.(), []);

  const setLocale = (loc: Locale) => {
    localStorage.setItem('fv_locale', loc);
    setLocaleState(loc);
    if (getCurrentUser()) {
      void authFetch('/api/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ preferredLocale: loc }),
      });
    }
  };

  const setTheme = (t: ThemeMode) => {
    localStorage.setItem('fv_theme', t);
    setThemeState(t);
    if (getCurrentUser()) {
      void authFetch('/api/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ preferredTheme: t }),
      });
    }
  };

  const setActiveOrgId = (id: string) => {
    localStorage.setItem('fv_org_id', id);
    setActiveOrgIdState(id);
  };

  const signIn = async (): Promise<boolean> => {
    setAuthError(null);
    ensureAuth();
    try {
      await signInWithGoogle();
      await refreshMe();
      return true;
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Authentication popup failed or was closed. Please allow popups and verify network connectivity.';
      setAuthError(msg);
      return false;
    }
  };

  const signOut = async () => {
    await logOut();
    localStorage.removeItem('fv_has_session');
    setProfile(null);
    setOrganizations([]);
    navigate('/');
  };

  const activeOrg =
    organizations.find((o) => o.id === activeOrgId) ?? organizations[0] ?? null;

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        theme,
        setTheme,
        resolvedDark,
        firebaseUser,
        authLoading,
        profile,
        organizations,
        activeOrg,
        setActiveOrgId,
        route,
        navigate,
        refreshMe,
        signIn,
        signOut,
        ensureAuth,
        authError,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
