import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService } from '../services/authService';
import type { LoginPayload, SecuritySummary, User } from '../types/auth';

interface AuthContextValue {
  user: User | null;
  security: SecuritySummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [security, setSecurity] = useState<SecuritySummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const response = await authService.getMe();
      setUser(response.data.user);
      setSecurity(response.data.security);
    } catch {
      setUser(null);
      setSecurity(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        await authService.initCsrf();
        const response = await authService.getMe();
        if (active) {
          setUser(response.data.user);
          setSecurity(response.data.security);
        }
      } catch {
        if (active) {
          setUser(null);
          setSecurity(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const response = await authService.login(payload);
    setUser(response.data.user);
    try {
      const me = await authService.getMe();
      setUser(me.data.user);
      setSecurity(me.data.security);
      return me.data.user;
    } catch {
      return response.data.user;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setSecurity(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      security,
      isLoading,
      isAuthenticated: Boolean(user && user.is_email_verified),
      login,
      logout,
      refreshSession,
      setUser,
    }),
    [user, security, isLoading, login, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
