export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

export const getAuthRouteGuards = (status: AuthStatus) => ({
  protectedRoutes: status === "authenticated" || status === "loading",
  modal: status === "authenticated",
  login: status === "unauthenticated" || status === "error",
});
