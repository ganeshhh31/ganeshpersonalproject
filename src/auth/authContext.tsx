import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  const isMountedRef = useRef(true);
  const restoreSequenceRef = useRef(0);
  const loginPromiseRef = useRef<Promise<AdminLoginResult> | null>(null);
  const logoutPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const retryRestore = useCallback(async () => {
    const requestId = ++restoreSequenceRef.current;
    if (isMountedRef.current) {
      setStatus("loading");
    }

    try {
      const restored = await authService.restoreSession();
      if (!isMountedRef.current || requestId !== restoreSequenceRef.current) {
        return;
      }
      setStatus(restored ? "authenticated" : "unauthenticated");
    } catch (error) {
      console.error("Could not restore the admin session", error);
      if (!isMountedRef.current || requestId !== restoreSequenceRef.current) {
        return;
      }
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void retryRestore();
  }, [retryRestore]);

  const login = useCallback(
    (username: string, password: string): Promise<AdminLoginResult> => {
      if (loginPromiseRef.current) {
        return loginPromiseRef.current;
      }

      const promise = (async () => {
        // Cancel any pending restore result so it cannot override this login.
        restoreSequenceRef.current += 1;
        const result = await authService.login(username, password);
        if (result.success && isMountedRef.current) {
          setStatus("authenticated");
        }
        return result;
      })().finally(() => {
        loginPromiseRef.current = null;
      });

      loginPromiseRef.current = promise;
      return promise;
    },
    [],
  );

  const logout = useCallback((): Promise<void> => {
    if (logoutPromiseRef.current) {
      return logoutPromiseRef.current;
    }

    const promise = (async () => {
      // Cancel any pending restore result so it cannot re-authenticate after logout.
      restoreSequenceRef.current += 1;
      await authService.logout();
      if (isMountedRef.current) {
        setStatus("unauthenticated");
      }
    })().finally(() => {
      logoutPromiseRef.current = null;
    });

    logoutPromiseRef.current = promise;
    return promise;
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
