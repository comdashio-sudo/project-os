export { COOKIE_NAME, SESSION_MAX_AGE_MS } from "@shared/const";

/** A path on this site only; anything else becomes "/". */
export const safeNext = (value: string | null | undefined): string => {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
};

export const loginPath = (next?: string) => (next && safeNext(next) !== "/" ? `/login?next=${encodeURIComponent(safeNext(next))}` : "/login");

/** For a button whose action, for a visitor who is not signed in, is only the sign-in page: the same address as data, so the store page drawn at build
 *  time (always drawn for a visitor) can follow it before the app has started (client/public/store-early.js), keeping the chosen product as the app does. */
export const signedOut = (next?: string, keep?: string) => ({
  "data-signed-out-href": loginPath(next ?? (typeof window === "undefined" ? "/" : `${window.location.pathname}${window.location.search}`)),
  ...(keep ? { "data-keep": keep } : {}),
});

// Send the visitor to the sign-in page and bring them back to where they were.
// Call it from an event handler or an effect, never during render.
/** Opens the sign-in page; after signing in the person comes back to `next` (a path on this site), or to the page they were on. */
export const startLogin = (next?: string) => {
  window.location.assign(loginPath(typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : `${window.location.pathname}${window.location.search}`));
};
