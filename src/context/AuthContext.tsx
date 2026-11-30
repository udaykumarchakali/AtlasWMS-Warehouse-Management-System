import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AUTH_EXPIRED_EVENT,
  authService,
  clearStoredTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
} from '../api';
import type {
  AuthContextValue,
  AuthResult,
  AuthUser,
  LoginCredentials,
} from '../types/auth';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(() =>
    Boolean(getStoredAccessToken() || getStoredRefreshToken())
  );
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(
    null
  );

  // Verify any existing JWT session against GET /api/auth/me/ on initial mount
  useEffect(() => {
    const hasToken = Boolean(getStoredAccessToken() || getStoredRefreshToken());
    if (!hasToken) {
      setIsCheckingSession(false);
      return;
    }

    let cancelled = false;
    (async () => {
      const result = await authService.getCurrentUser();
      if (cancelled) return;

      if (result.ok) {
        setUser(result.data);
      } else {
        clearStoredTokens();
        setUser(null);
      }
      setIsCheckingSession(false);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Listen for unauthorized/expired session events emitted by HTTP transport
  useEffect(() => {
    const handleAuthExpired = (event: Event) => {
      const custom = event as CustomEvent<{ message?: string }>;
      clearStoredTokens();
      setUser(null);
      setSessionExpiredMessage(
        custom.detail?.message ?? 'Your session has expired. Please sign in again.'
      );
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const login = useCallback(async (credentials: LoginCredentials): Promise<AuthResult> => {
    const normalizedUsername = credentials.username.trim();
    const rawPassword = credentials.password;

    if (!normalizedUsername || !rawPassword) {
      return {
        ok: false,
        error: 'Username and password are required.',
      };
    }

    setIsAuthenticating(true);
    setSessionExpiredMessage(null);

    const result = await authService.login({
      username: normalizedUsername,
      password: rawPassword,
    });

    setIsAuthenticating(false);

    if (!result.ok) {
      return {
        ok: false,
        error:
          result.error.message ||
          'Invalid username or password. Please verify your credentials and try again.',
      };
    }

    const authenticatedUser = result.data.user;
    setUser(authenticatedUser);

    return { ok: true, user: authenticatedUser };
  }, []);

  const logout = useCallback(() => {
    void authService.logout();
    clearStoredTokens();
    setUser(null);
    setSessionExpiredMessage(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isAuthenticating,
      isCheckingSession,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      login,
      logout,
    }),
    [
      user,
      isAuthenticating,
      isCheckingSession,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      login,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
