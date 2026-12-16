import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  createAdminAuthService,
  type AdminLoginResult,
} from "./adminAuthService";
import { adminSessionStore } from "./adminSessionStore";
import type { AuthStatus } from "./routeAccess";

export type { AuthStatus } from "./routeAccess";

interface AuthContextValue {
  status: AuthStatus;
  login: (username: string, password: string) => Promise<AdminLoginResult>;
  logout: () => Promise<void>;
  retryRestore: () => Promise<void>;
}

const authService = createAdminAuthService(adminSessionStore);
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [status, setStatus] = useState<AuthStatus>("loading");

  const retryRestore = useCallback(async () => {
    setStatus("loading");

    try {
      const restored = await authService.restoreSession();
      setStatus(restored ? "authenticated" : "unauthenticated");
    } catch (error) {
      console.error("Could not restore the admin session", error);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void retryRestore();
  }, [retryRestore]);

  const login = useCallback(
    async (username: string, password: string) => {
      const result = await authService.login(username, password);
      if (result.success) {
        setStatus("authenticated");
      }
      return result;
    },
    [],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setStatus("unauthenticated");
  }, []);

  const value = useMemo(
    () => ({ status, login, logout, retryRestore }),
    [status, login, logout, retryRestore],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};
