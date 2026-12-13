import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiFetch, auth, logOutFirebase, setLocalSessionToken, signInWithGoogle } from '../lib/firebase.ts';
import type { LangCode } from '../lib/i18n.ts';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  preferredLanguage: string;
}

export interface PropertySummary {
  id: string;
  slug: string;
  name: string;
  nepaliName?: string | null;
  propertyType: string;
  district?: string | null;
  country: string;
  isPublished: boolean;
  verificationStatus: string;
  guestPortalPin?: string;
  onboardingStep: number;
  coverImageUrl?: string | null;
}

interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  lang: LangCode;
  setLang: (l: LangCode) => void;
  properties: PropertySummary[];
  activeProperty: PropertySummary | null;
  setActivePropertyId: (id: string) => void;
  refreshProperties: () => Promise<PropertySummary[]>;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    role?: 'hotel_owner' | 'guest' | 'travel_partner';
  }) => Promise<void>;
  logout: () => Promise<void>;
  toast: (title: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('pahuno_theme') === 'dark') return 'dark';
    return 'light';
  });
  const [lang, setLangState] = useState<LangCode>(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('pahuno_lang') === 'ne') return 'ne';
    return 'en';
  });
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [activePropertyId, setActivePropertyIdState] = useState<string>(() => {
    return typeof window !== 'undefined' ? localStorage.getItem('pahuno_active_prop') || '' : '';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((title: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('pahuno_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setLang = useCallback((next: LangCode) => {
    setLangState(next);
    localStorage.setItem('pahuno_lang', next);
  }, []);

  const refreshProperties = useCallback(async (): Promise<PropertySummary[]> => {
    try {
      const res = await apiFetch('/api/properties');
      if (!res.ok) return [];
      const data = (await res.json()) as { properties: PropertySummary[] };
      const list = data.properties || [];
      setProperties(list);
      setActivePropertyIdState((current) => {
        if (current && list.some((p) => p.id === current)) return current;
        const chosen = list[0]?.id || '';
        if (chosen) localStorage.setItem('pahuno_active_prop', chosen);
        else localStorage.removeItem('pahuno_active_prop');
        return chosen;
      });
      return list;
    } catch {
      return [];
    }
  }, []);

  const fetchMe = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/me');
      if (res.ok) {
        const data = (await res.json()) as { user: UserProfile | null };
        setUser(data.user);
      }
    } catch {
      // ignore
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async () => {
      await fetchMe();
      await refreshProperties();
    });
    return () => unsub();
  }, [fetchMe, refreshProperties]);

  const setActivePropertyId = useCallback((id: string) => {
    setActivePropertyIdState(id);
    localStorage.setItem('pahuno_active_prop', id);
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setLocalSessionToken(null);
    await signInWithGoogle();
    await fetchMe();
    await refreshProperties();
    toast('Signed in with Google', 'success');
  }, [fetchMe, refreshProperties, toast]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sign in failed');
      setLocalSessionToken(data.token);
      setUser(data.user);
      await refreshProperties();
      toast('Welcome back to PAHUNO', 'success');
    },
    [refreshProperties, toast],
  );

  const registerWithEmail = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      role?: 'hotel_owner' | 'guest' | 'travel_partner';
    }) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      setLocalSessionToken(data.token);
      setUser(data.user);
      await refreshProperties();
      toast('Account created — free forever at launch', 'success');
    },
    [refreshProperties, toast],
  );

  const logout = useCallback(async () => {
    setLocalSessionToken(null);
    await logOutFirebase().catch(() => {});
    setUser(null);
    await refreshProperties();
    toast('Signed out safely', 'info');
  }, [refreshProperties, toast]);

  const activeProperty = properties.find((p) => p.id === activePropertyId) || properties[0] || null;

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        theme,
        toggleTheme,
        lang,
        setLang,
        properties,
        activeProperty,
        setActivePropertyId,
        refreshProperties,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        toast,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm no-print">
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className={`px-4 py-3 rounded-lg text-sm font-medium shadow-lg border transition-all ${
              item.type === 'success'
                ? 'bg-[#123D32] text-[#FAF7F0] border-[#1E5949]'
                : item.type === 'error'
                  ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                  : 'bg-[#171717] text-[#FAF7F0] border-neutral-700'
            }`}
          >
            {item.title}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
