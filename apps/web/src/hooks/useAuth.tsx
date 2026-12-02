import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, RegisterInput, LoginInput, UpdateProfileInput } from '@chatso/shared';
import { api, setAuthToken, getAuthToken, formatConvexUser } from '../services/api.js';
import { convex, api as convexApi } from '../convex.js';
import { offlineStore } from '../services/offlineStore.js';
import { isNetworkOnline } from '../services/offlineSync.js';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: LoginInput) => Promise<void>;
  register: (data: RegisterInput) => Promise<void>;
  requestSignupVerification: (data: {
    username: string;
    email: string;
    displayName?: string;
    password?: string;
  }) => Promise<void>;
  verifyAndRegister: (data: RegisterInput & { code: string }) => Promise<void>;
  verifySignupByLink: (data: { email: string; code: string }) => Promise<void>;
  requestPasswordReset: (data: { email: string }) => Promise<void>;
  resetPasswordWithCode: (data: { email: string; code: string; newPassword: string }) => Promise<void>;
  logout: () => void;
  updateProfile: (data: UpdateProfileInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const hasSameUserProfile = (a: UserProfile | null, b: UserProfile | null): boolean => {
  if (!a || !b) return a === b;
  return (
    a.id === b.id &&
    a.username === b.username &&
    a.email === b.email &&
    a.phoneNumber === b.phoneNumber &&
    a.displayName === b.displayName &&
    a.avatarUrl === b.avatarUrl &&
    a.status === b.status &&
    a.bio === b.bio &&
    a.sendReadReceipts === b.sendReadReceipts &&
    a.sendTypingIndicators === b.sendTypingIndicators &&
    a.allowCalls === b.allowCalls &&
    (a.wallpaperSettings ?? null) === (b.wallpaperSettings ?? null) &&
    JSON.stringify(a.botUnlocks || {}) === JSON.stringify(b.botUnlocks || {})
  );
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setTokenState] = useState<string | null>(getAuthToken() || null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const initAuth = async () => {
      const storedToken = getAuthToken();
      if (storedToken) {
        const cachedUser = offlineStore.getUser();
        if (cachedUser && isMounted) {
          setUser(cachedUser);
          setIsLoading(false);
        }

        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const res = await Promise.race([
            api.getMe(),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => reject(new Error('Auth verification timed out')), 6000);
            }),
          ]);
          if (isMounted) {
            setUser(res.user);
            offlineStore.saveUser(res.user);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err || '');
          const isExplicitAuthFailure =
            isNetworkOnline() &&
            (msg.includes('User not found') || msg.includes('Not logged in'));
          if (!cachedUser && isExplicitAuthFailure && isMounted) {
            setAuthToken(null);
            setTokenState(null);
            setUser(null);
            offlineStore.saveUser(null);
          }
        } finally {
          if (timer !== undefined) clearTimeout(timer);
        }
      }
      if (isMounted) {
        setIsLoading(false);
      }
    };

    initAuth();
    return () => {
      isMounted = false;
    };
  }, []);

  // Reactive subscription on session state: immediately syncs profile updates & handles remote revocation
  useEffect(() => {
    if (!token) return;
    try {
      const watch = convex.watchQuery(convexApi.users.getMe, { sessionToken: token });
      const unsubscribe = watch.onUpdate(() => {
        try {
          const result = watch.localQueryResult();
          if (result === null) {
            // Session revoked or deleted remotely — only clear when online
            if (isNetworkOnline()) {
              setAuthToken(null);
              setTokenState(null);
              setUser(null);
              offlineStore.saveUser(null);
            }
          } else if (result) {
            const formatted = formatConvexUser(result);
            setUser((prev) => {
              if (hasSameUserProfile(prev, formatted)) {
                return prev;
              }
              offlineStore.saveUser(formatted);
              return formatted;
            });
          }
        } catch (e) {
          console.error('[useAuth] Error in session watch update:', e);
        }
      });
      return () => {
        if (unsubscribe) unsubscribe();
      };
    } catch (e) {
      console.warn('[useAuth] Could not watchQuery getMe:', e);
    }
  }, [token]);

  const login = async (data: LoginInput) => {
    setIsLoading(true);
    try {
      const res = await api.login(data);
      setAuthToken(res.token);
      setTokenState(res.token);
      setUser(res.user);
      offlineStore.saveUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterInput) => {
    setIsLoading(true);
    try {
      const res = await api.register(data);
      setAuthToken(res.token);
      setTokenState(res.token);
      setUser(res.user);
      offlineStore.saveUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const requestSignupVerification = async (data: {
    username: string;
    email: string;
    displayName?: string;
    password?: string;
  }) => {
    await api.requestSignupVerification(data);
  };

  const verifySignupByLink = async (data: { email: string; code: string }) => {
    setIsLoading(true);
    try {
      const res = await api.verifySignupByLink(data);
      setAuthToken(res.token);
      setTokenState(res.token);
      setUser(res.user);
      offlineStore.saveUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const verifyAndRegister = async (data: RegisterInput & { code: string }) => {
    setIsLoading(true);
    try {
      const res = await api.verifyAndRegister(data);
      setAuthToken(res.token);
      setTokenState(res.token);
      setUser(res.user);
      offlineStore.saveUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const requestPasswordReset = async (data: { email: string }) => {
    await api.requestPasswordReset(data);
  };

  const resetPasswordWithCode = async (data: { email: string; code: string; newPassword: string }) => {
    setIsLoading(true);
    try {
      const res = await api.resetPasswordWithCode(data);
      setAuthToken(res.token);
      setTokenState(res.token);
      setUser(res.user);
      offlineStore.saveUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    api.logout().catch(() => {});
    setAuthToken(null);
    setTokenState(null);
    setUser(null);
    offlineStore.saveUser(null);
  };

  const updateProfile = async (data: UpdateProfileInput) => {
    const res = await api.updateProfile(data);
    setUser(res.user);
    offlineStore.saveUser(res.user);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        requestSignupVerification,
        verifyAndRegister,
        verifySignupByLink,
        requestPasswordReset,
        resetPasswordWithCode,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
