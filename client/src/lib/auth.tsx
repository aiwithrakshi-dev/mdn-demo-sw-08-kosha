/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';

export interface Me {
  user: { id: number; email: string; name: string; platformRole: string; approvalLimitPaise: number; theme: string };
  role: string | null;
  org: { id: number; name: string; slug: string; timezone: string; watermarkOn: boolean; settings: Record<string, unknown> | null } | null;
  demoMode: boolean;
  stepUpActive: boolean;
}

interface AuthState {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setTheme: (theme: 'light' | 'dark') => void;
  theme: 'light' | 'dark';
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => (localStorage.getItem('kosha-theme') as 'light' | 'dark') || 'light');

  const refresh = useCallback(async () => {
    // Without the readable hint cookie there cannot be a session, so skip the probe.
    if (!document.cookie.split(';').some((c) => c.trim().startsWith('ks_auth='))) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api<Me>('/auth/me');
      setMe(data);
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('kosha-theme', theme);
  }, [theme]);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    setMe(null);
  }, []);

  const value = useMemo(
    () => ({ me, loading, refresh, theme, setTheme: setThemeState, logout }),
    [me, loading, refresh, theme, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
