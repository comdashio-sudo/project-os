/**
 * How long a browser may keep each kind of static file (I3 04-12, the network and caching review). One table, read by the Vercel build
 * (scripts/build-vercel.mjs, the CDN routes) and by Express when it serves the built client itself (server/_core/vite.ts), so both say the same.
 *
 * - Files Vite names with a content hash (/assets/name-XXXXXXXX.ext: scripts, styles, the fonts the design styles import, images): a new build gives a
 *   new name, so the old name never changes — kept a year, never re-asked (`immutable`).
 * - The interface fonts under /fonts/ (preloaded by index.html, no hash in the name; they change only with the font itself): a week, then used while
 *   checked again in the background.
 * - The brand marks, the guide's pictures, favicon and manifest: a day, then checked in the background.
 * - The page (index.html — every route) and the service worker: always asked again (`no-cache`), so a new release is seen on the next visit.
 * Nothing under /api/ is here: the API says `no-store` itself (server/_core/app.ts).
 */
export const IMMUTABLE = "public, max-age=31536000, immutable";
export const NO_CACHE = "no-cache";
export const staticCacheRules: ReadonlyArray<{ pattern: string; cacheControl: string }> = [
  { pattern: "^/assets/[^/]+-[A-Za-z0-9_-]{8}\\.(?:js|css|woff2?|svg|png|webp|jpe?g|gif|ico)$", cacheControl: IMMUTABLE },
  { pattern: "^/fonts/[^/]+\\.woff2?$", cacheControl: "public, max-age=604800, stale-while-revalidate=2592000" },
  { pattern: "^/(?:brand/[^/]+|guide/[^/]+\\.(?:webp|png|jpe?g)|favicon\\.ico|manifest\\.webmanifest)$", cacheControl: "public, max-age=86400, stale-while-revalidate=604800" },
  { pattern: "^/(?:sw\\.js|index\\.html)?$", cacheControl: NO_CACHE },
];

/** The Cache-Control for a static path, or null when no rule names it (the host's default applies). */
export function cacheControlFor(pathname: string): string | null {
  for (const rule of staticCacheRules) if (new RegExp(rule.pattern).test(pathname)) return rule.cacheControl;
  return null;
}
