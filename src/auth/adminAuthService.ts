export type AdminLoginFailure =
  | "username-required"
  | "password-required"
  | "invalid-username"
  | "invalid-password";

export type AdminLoginResult =
  | { success: true }
  | { success: false; reason: AdminLoginFailure };

export interface AdminSessionStore {
  get: () => Promise<string | null>;
  set: (value: string) => Promise<void>;
  remove: () => Promise<void>;
}

const ADMIN_USERNAME = "admin";
const DEMO_PASSWORD = "demo@123";
const AUTHENTICATED_SESSION = "authenticated";

export const createAdminAuthService = (sessionStore: AdminSessionStore) => ({
  async login(username: string, password: string): Promise<AdminLoginResult> {
    if (!username.trim()) {
      return { success: false, reason: "username-required" };
    }

    if (!password) {
      return { success: false, reason: "password-required" };
    }

    if (username.trim() !== ADMIN_USERNAME) {
      return { success: false, reason: "invalid-username" };
    }

    if (password !== DEMO_PASSWORD) {
      return { success: false, reason: "invalid-password" };
    }

    await sessionStore.set(AUTHENTICATED_SESSION);
    return { success: true };
  },

  async restoreSession(): Promise<boolean> {
    return (await sessionStore.get()) === AUTHENTICATED_SESSION;
  },

  logout(): Promise<void> {
    return sessionStore.remove();
  },
});
