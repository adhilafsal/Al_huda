import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { services } from '../services';
import type { AuthResult, AuthSession, LoginCredentials, Permission, UserAccount } from '../types';
import { hasPermission as checkPermission } from '../utils/rbac';

interface AuthContextValue {
  session: AuthSession | null;
  user: UserAccount | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authNotice: string | null;
  login: (credentials: LoginCredentials) => Promise<AuthResult>;
  logout: () => Promise<void>;
  clearNotice: () => void;
  hasPermission: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const { session: restored, expired } = await services.auth.restoreSession();
      if (!active) return;

      setSession(restored);
      if (expired) {
        setAuthNotice('Your session has expired. Please sign in again.');
      }
      setIsLoading(false);
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials: LoginCredentials): Promise<AuthResult> => {
    const result = await services.auth.login(credentials);
    if (result.success && result.session) {
      setSession(result.session);
      setAuthNotice(null);
    }
    return result;
  }, []);

  const logout = useCallback(async () => {
    await services.auth.logout();
    setSession(null);
    setAuthNotice(null);
  }, []);

  const clearNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const user = session?.user ?? null;

  const hasPermission = useCallback(
    (permission: Permission) => checkPermission(user?.role, permission),
    [user?.role],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      isAuthenticated: Boolean(session?.user),
      isLoading,
      authNotice,
      login,
      logout,
      clearNotice,
      hasPermission,
    }),
    [session, user, isLoading, authNotice, login, logout, clearNotice, hasPermission],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
