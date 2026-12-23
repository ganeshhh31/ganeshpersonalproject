export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

export const getAuthRouteGuards = (status: AuthStatus) => ({
  // During loading or error, allow access to protected routes to show loading/error state
  // but the Stack.Protected guard will block actual content
  protectedRoutes: status === "authenticated" || status === "loading" || status === "error",
  modal: status === "authenticated",
  login: status === "unauthenticated" || status === "error",
});