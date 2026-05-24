import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../api';
import type { AuthSession, User } from '../api/types';
import type { LoginInput, RegisterInput } from '../api/Api';

const STORAGE_KEY = 'kindred.session.v1';

type Status = 'loading' | 'unauthenticated' | 'authenticated';

interface AuthContextValue {
  status: Status;
  user: User | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  // Allow other parts of the app (e.g. questionnaire submission) to refresh the
  // cached User after a side-effect changes onboardingComplete on the server.
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface PersistedSession {
  user: User;
  refreshToken: string;
}

const loadPersisted = (): PersistedSession | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedSession;
  } catch {
    return null;
  }
};

const persist = (session: AuthSession | null): void => {
  if (!session) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  const value: PersistedSession = {
    user: session.user,
    refreshToken: session.tokens.refreshToken,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);

  // On mount: try to rehydrate session from storage.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const persisted = loadPersisted();
      if (!persisted) {
        if (!cancelled) setStatus('unauthenticated');
        return;
      }
      try {
        const session = await api.refresh(persisted.refreshToken);
        if (cancelled) return;
        persist(session);
        setUser(session.user);
        setStatus('authenticated');
      } catch {
        if (cancelled) return;
        persist(null);
        setStatus('unauthenticated');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const session = await api.login(input);
    persist(session);
    setUser(session.user);
    setStatus('authenticated');
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const session = await api.register(input);
    persist(session);
    setUser(session.user);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      persist(null);
      setUser(null);
      setStatus('unauthenticated');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.getMe();
      setUser(me);
      // Update persisted user so a hard refresh keeps the latest flags
      // (e.g. onboardingComplete) without an extra round-trip.
      const persisted = loadPersisted();
      if (persisted) {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...persisted, user: me }),
        );
      }
      return me;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, refreshUser }),
    [status, user, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
