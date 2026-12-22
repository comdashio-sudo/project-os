// Preview only: the store's sign-in buttons say where they lead on the live site instead of leaving the preview.
export { COOKIE_NAME, SESSION_MAX_AGE_MS } from "@shared/const";
export const safeNext = (value: string | null | undefined): string => (value && value.startsWith("/") && !value.startsWith("//") ? value : "/");
export const loginPath = (next?: string) => (next ? `/login?next=${encodeURIComponent(safeNext(next))}` : "/login");
export const startLogin = () => { window.dispatchEvent(new CustomEvent("preview:login")); };
