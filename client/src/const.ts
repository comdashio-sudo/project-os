export { COOKIE_NAME, SESSION_MAX_AGE_MS } from "@shared/const";

/** A path on this site only; anything else becomes `fallback` ("/" unless given). */
export const safeNext = (value: string | null | undefined, fallback = "/"): string => {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
};

export const loginPath = (next?: string) => (next && safeNext(next) !== "/" ? `/login?next=${encodeURIComponent(safeNext(next))}` : "/login");

// Send the visitor to the sign-in page and bring them back to where they were.
// Call it from an event handler or an effect, never during render.
/** Opens the sign-in page; after signing in the person comes back to `next` (a path on this site), or to the page they were on. */
export const startLogin = (next?: string) => {
  window.location.assign(loginPath(typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : `${window.location.pathname}${window.location.search}`));
};
