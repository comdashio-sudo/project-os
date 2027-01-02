// D-33 (G-100): the app shell for a cold start with no network. What it keeps, on this device only:
//   - the page itself (index.html — the same static file for every route; it holds no company data),
//   - the built files it loads (/assets/… with a hash in the name, the fonts, the brand marks, the favicon and the manifest).
// What it NEVER keeps: anything under /api/ (every company figure, list or file comes from there) and /healthz. Those requests are not even
// looked at: they go to the network as if there were no worker, and fail offline as before. The field screen's own last-read data is kept by the
// screen in this device's storage (FieldEntry, offlineQueue), under the signed-in person, not here.
// Pages: network first (a new release is picked up at once when online), the kept shell when the network is gone.
// Files: kept on first use; a hashed file never changes, so the kept copy is served first.
// v2 (Q-73 (5)): the interface fonts are now same-origin files under /fonts/, kept like the rest.
// v3 (2026-12-22): the brand marks turned navy; the kept copies of the indigo ones are dropped on activate, or a returning visitor keeps the old logo.
// A brand file kept here is served first and never asked again, so any change under client/public/brand/ needs a new VERSION:
// serviceWorker.test.tsx fails until BRAND_FILES below matches the files' fingerprint.
const VERSION = "dashio-shell-v3";
const BRAND_FILES = "7f48e971812b";
const SHELL = "/index.html";
const KEPT_FILES = /^\/(?:assets\/|fonts\/|brand\/|favicon\.ico$|manifest\.webmanifest$)/;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.add(new Request(SHELL, { cache: "reload" }))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names.filter(name => name !== VERSION).map(name => caches.delete(name)))).then(() => self.clients.claim()));
});

/** What the worker does with a request: "network" (not touched), "page" or "file". Exposed for the unit test. */
function routeOf(request) {
  if (request.method !== "GET") return "network";
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return "network";
  // the free CV (client/public/free/cv) is a page of its own too, and /cv is its short address
  if (/^\/(?:free\/)?cv(?:\/|$)/.test(url.pathname)) return "network";
  if (url.pathname.startsWith("/api/") || url.pathname === "/healthz") return "network";
  // طبقي is a page of its own: its app is handed only to its buyer with no-store (server/tabaqiApp.ts), so it is never kept, least of all as the shell
  if (/^\/tabaqi(?:\/|$)/.test(url.pathname)) return "network";
  // the ready solutions are pages of their own (client/public/tools/, drizzle/0086), not the app: kept out, so a tool page never becomes the kept shell
  // and so are the samples a visitor opens (a PDF, a page to try)
  if (url.pathname.startsWith("/tools/") || url.pathname.startsWith("/store/samples/")) return "network";
  if (request.mode === "navigate") return "page";
  if (KEPT_FILES.test(url.pathname)) return "file";
  return "network";
}
self.dashioRouteOf = routeOf;

// A brand mark has no hash in its name, so the browser's own cache may still hold yesterday's copy for a day (server/_core/cacheRules.ts). The worker
// keeps what it fetches for good, so it asks the server to confirm the copy first (a 304 when unchanged) and never keeps a stale logo.
function freshRequest(input) {
  const url = new URL(typeof input === "string" ? input : input.url, self.location.origin);
  return url.pathname.startsWith("/brand/") ? new Request(input, { cache: "no-cache" }) : input;
}
self.dashioFreshRequest = freshRequest;

// The files the page loaded before this worker controlled it (the first visit) are named by the page itself (client/src/main.tsx); only the
// allowed kinds above are kept — a name outside KEPT_FILES (any /api/ URL included) is ignored.
self.addEventListener("message", event => {
  if (event.data?.type !== "keep" || !Array.isArray(event.data.urls)) return;
  const wanted = event.data.urls.filter(href => { try { const url = new URL(href); return url.origin === self.location.origin && KEPT_FILES.test(url.pathname); } catch { return false; } });
  event.waitUntil(caches.open(VERSION).then(cache => Promise.all(wanted.map(href => cache.match(href).then(kept => kept ?? cache.add(freshRequest(href)).catch(() => undefined))))));
});

self.addEventListener("fetch", event => {
  const route = routeOf(event.request);
  if (route === "network") return;
  if (route === "page") {
    // the store's pages are index.html with the store's own first paint (scripts/lib/storePages.mjs): they are not kept as the app's shell.
    // "/" is one of them since the site's root became the store (scripts/build-vercel.mjs serves it /products.html).
    const storePage = /^\/(?:$|products(?:\/|$))/.test(new URL(event.request.url).pathname);
    // the card payment page carries its own, wider security policy: it is never kept as the shell
    const payPage = new URL(event.request.url).pathname.startsWith("/pay/");
    event.respondWith(fetch(event.request).then(response => {
      if (response.ok && !storePage && !payPage) { const copy = response.clone(); caches.open(VERSION).then(cache => cache.put(SHELL, copy)); }
      return response;
    }).catch(() => caches.match(SHELL).then(kept => kept ?? Response.error())));
    return;
  }
  event.respondWith(caches.match(event.request).then(kept => kept ?? fetch(freshRequest(event.request)).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(VERSION).then(cache => cache.put(event.request, copy)); }
    return response;
  })));
});
