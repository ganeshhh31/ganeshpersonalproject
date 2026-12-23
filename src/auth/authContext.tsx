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
  onAuthStateChange,
  isEmailVerified,
  getCurrentUser,
  loginWithEmailPassword,
  logoutUser,
} from "./firebaseAuthService";
import { initializeFirebase, getFirebaseAuth, isFirebaseConfigured, getInitializationError } from "../config/firebase";
import type { AuthStatus } from "./routeAccess";

export type { AuthStatus } from "./routeAccess";

interface AuthContextValue {
  status: AuthStatus;
  user: any;
  isVerified: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: { message: string } }>;
  logout: () => Promise<void>;
  retryRestore: () => Promise<void>;
  isFirebaseReady: boolean;
  initializationError: Error | null;
}

let initializationError: Error | null = null;
let firebaseReady = false;

// Initialize Firebase at module level (synchronously check config)
try {
  initializeFirebase();
  firebaseReady = true;
} catch (error) {
  initializationError = error as Error;
  console.warn("Firebase not configured:", (error as Error).message);
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<any>(null);
  const isMountedRef = useRef(true);
  const restoreSequenceRef = useRef(0);
  const loginPromiseRef = useRef<Promise<{ success: boolean; error?: { message: string } }> | null>(null);
  const logoutPromiseRef = useRef<Promise<void> | null>(null);
  const authListenerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Set up Firebase auth state listener only if Firebase is configured
  useEffect(() => {
    if (!firebaseReady) {
      if (isMountedRef.current) {
        setStatus(initializationError ? "error" : "unauthenticated");
      }
      return;
    }

    authListenerRef.current = onAuthStateChange((firebaseUser) => {
      if (!isMountedRef.current) return;
      setUser(firebaseUser);
      if (firebaseUser) {
        setStatus(firebaseUser.emailVerified ? "authenticated" : "unauthenticated");
      } else {
        setStatus("unauthenticated");
      }
    });

    return () => {
      if (authListenerRef.current) {
        authListenerRef.current();
        authListenerRef.current = null;
      }
    };
  }, []);

  const retryRestore = useCallback(async () => {
    const requestId = ++restoreSequenceRef.current;
    if (isMountedRef.current) {
      setStatus("loading");
    }

    if (!firebaseReady) {
      if (!isMountedRef.current || requestId !== restoreSequenceRef.current) {
        return;
      }
      setStatus(initializationError ? "error" : "unauthenticated");
      return;
    }

    try {
      // Firebase auth state listener handles this automatically
      // Just trigger a status check
      const currentUser = getCurrentUser();
      if (!isMountedRef.current || requestId !== restoreSequenceRef.current) {
        return;
      }
      if (currentUser) {
        setStatus(currentUser.emailVerified ? "authenticated" : "unauthenticated");
      } else {
        setStatus("unauthenticated");
      }
    } catch (error) {
      console.error("Could not restore the auth session", error);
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
    async (email: string, password: string): Promise<{ success: boolean; error?: { message: string } }> => {
      if (loginPromiseRef.current) {
        return loginPromiseRef.current;
      }

      const promise = (async () => {
        // Cancel any pending restore result so it cannot override this login.
        restoreSequenceRef.current += 1;
        try {
          const result = await loginWithEmailPassword(email, password);
          if (result.success && isMountedRef.current) {
            // Firebase auth state listener will update status
            return { success: true };
          }
          return { success: false, error: result.error };
        } catch (error) {
          console.error("Login error:", error);
          return { success: false, error: { message: "An unexpected error occurred." } };
        }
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
      try {
        await logoutUser();
        if (isMountedRef.current) {
          setStatus("unauthenticated");
          setUser(null);
        }
      } catch (error) {
        console.error("Logout error:", error);
      }
    })().finally(() => {
      logoutPromiseRef.current = null;
    });

    logoutPromiseRef.current = promise;
    return promise;
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      isVerified: isEmailVerified(),
      login,
      logout,
      retryRestore,
      isFirebaseReady: firebaseReady,
      initializationError,
    }),
    [status, user, login, logout, retryRestore, firebaseReady, initializationError],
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