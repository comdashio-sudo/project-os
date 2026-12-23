// Owner's order 2026-12-23 ("the store is slow, fix it now"): the store's own first page. Measured on the live store (scripts/measure-store-live.mjs, a phone on
// a mobile network): every store page opened on the app's LIGHT dashboard placeholder (a white bar and a side menu) for about 2.7 s, and only then
// fetched the store page's own script, its picture's script and its display font, one after the other. These pages are the same index.html with three
// changes, made at build time from Vite's manifest:
//   1. the first paint is the store's navy frame (its top bar and the shape of its title), not the dashboard's;
//   2. the page's own scripts and styles are asked for at once (modulepreload / preload), beside the main script, instead of after it has run;
//   3. the display font of the titles (Alexandria) is asked for at once too, so the title is drawn in its own face the first time.
// Nothing else differs: the same main script, the same security headers, the same single-page app. The CDN serves products.html for /products and
// product.html for /products/<offer> (scripts/build-vercel.mjs).

/** The scripts and styles a lazily loaded page needs beyond the main entry, from Vite's manifest (build.manifest). */
export function pageAssets(manifest, key) {
  const scripts = []; const styles = [];
  const seen = new Set();
  const walk = name => {
    const chunk = manifest[name];
    if (!chunk || seen.has(name) || chunk.isEntry) return;
    seen.add(name);
    scripts.push(chunk.file);
    for (const css of chunk.css ?? []) styles.push(css);
    for (const imported of chunk.imports ?? []) walk(imported);
  };
  walk(key);
  if (!scripts.length) throw new Error(`storePages: ${key} is not in the Vite manifest`);
  return { scripts: [...new Set(scripts)], styles: [...new Set(styles)] };
}

export const STORE_FONTS = ["/fonts/alexandria-arabic-variable.woff2"];
// the fonts each language's drawn page asks for at once: only its own script's (an English visitor fetches no Arabic font, and the reverse)
export const LANGUAGE_FONTS = {
  ar: STORE_FONTS,
  en: ["/fonts/alexandria-latin-variable.woff2", "/fonts/inter-latin-400-normal.woff2"],
  ur: ["/fonts/noto-nastaliq-urdu-arabic-400.woff2"],
};
/** The languages the store's pages are drawn in: Arabic at the page's own address, the others where scripts/build-vercel.mjs routes ?lang= and the cookie. */
export const DRAWN_LANGUAGES = ["ar", "en", "ur"];
/** Where the CDN keeps a drawn page in one language: Arabic at its own file, the others under lang/<language>/. */
export const languageFile = (file, language) => (language === "ar" ? file : `lang/${language}/${file}`);
const SITE = "https://dashio.tasleemsa.com";
const escapeHtml = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = html => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const clip = (text, length) => (text.length > length ? `${text.slice(0, length - 1).replace(/\s+\S*$/, "")}…` : text);
/** The address of a page in one language: Arabic at the page's own address, the others with ?lang=. */
export const languageUrl = (path, language) => `${SITE}${path}${language === "ar" ? "" : `?lang=${language}`}`;
/** The head a drawn page carries for a shared link and a search engine, which read the page with no script running (owner 2026-12-23, «no buyer lost
 *  from any country»): its title and description in its language (the offer's own, or else the drawn page's title and first paragraph), the share card's
 *  title, description and picture, its own address, and the addresses of its other language versions. */
export function drawnHead(drawn, path, language, meta = null) {
  const heading = plain(drawn.match(/<h1[\s>][\s\S]*?<\/h1>/)?.[0] ?? "");
  const afterHeading = drawn.slice(drawn.search(/<\/h1>/) + 5);
  const paragraph = plain(afterHeading.match(/<p[\s>][\s\S]*?<\/p>/)?.[0] ?? "");
  const title = meta?.title || (heading ? `${heading} · DASHIO` : "DASHIO");
  const description = clip(meta?.description || paragraph || heading, 200);
  const locale = { ar: "ar_SA", en: "en_US", ur: "ur_PK" }[language];
  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${languageUrl(path, language)}" />`,
    ...DRAWN_LANGUAGES.map(other => `<link rel="alternate" hreflang="${other}" href="${languageUrl(path, other)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${languageUrl(path, "ar")}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="DASHIO" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${languageUrl(path, language)}" />`,
    `<meta property="og:image" content="${SITE}/brand/appicon-512.png" />`,
    `<meta property="og:locale" content="${locale}" />`,
    ...DRAWN_LANGUAGES.filter(other => other !== language).map(other => `<meta property="og:locale:alternate" content="${{ ar: "ar_SA", en: "en_US", ur: "ur_PK" }[other]}" />`),
    `<meta name="twitter:card" content="summary" />`,
  ].join("\n    ");
}

/** The routes that serve a drawn page in the visitor's language: ?lang= first (a link that names it), then the cookie of a choice made on this device,
 *  then Arabic, the default for a visitor whose language is not known. */
export function languageRoutes(src, file, headers) {
  const extra = DRAWN_LANGUAGES.filter(language => language !== "ar");
  return [
    ...DRAWN_LANGUAGES.map(language => ({ src, has: [{ type: "query", key: "lang", value: language }], dest: `/${languageFile(file, language)}`, headers })),
    ...extra.map(language => ({ src, has: [{ type: "cookie", key: "dashio_lang", value: language }], dest: `/${languageFile(file, language)}`, headers })),
    { src, dest: `/${file}`, headers },
  ];
}
// the same id as client/src/components/store/firstPaint.ts (a test keeps them equal)
export const FIRST_PAINT_ID = "store-first-paint";
// the store's prices as the live server gave them at build time (superjson, as /api/trpc answers), so the drawn page and the app show them at once and
// the app refreshes them quietly (client/src/lib/storeSeed.ts); the same id there
export const SEED_ID = "store-seed";

// Same colours as the store's frame (liveShift.css: --sl-night #0B1A2E, --sl-deep #102440, --sl-line #2A4C7A) and StoreSkeleton.
const STORE_BOOT_STYLE = `
      html, body { margin: 0; background: #0B1A2E; color: #fff; }
      html { font-family: "IBM Plex Sans Arabic", system-ui, "Segoe UI", Tahoma, sans-serif; }
      .boot { min-height: 100vh; background: #0B1A2E; }
      .boot-top { height: 68px; border-bottom: 1px solid #2A4C7A; box-sizing: border-box; }
      .boot-top div, .boot-main { width: min(1320px, 100% - 32px); margin: 0 auto; }
      .boot-top div { display: flex; height: 100%; align-items: center; gap: 10px; }
      .boot-top img { width: 36px; height: 36px; border-radius: 10px; }
      .boot-main { display: flex; flex-direction: column; gap: 18px; padding: 64px 0; }
      .boot-bar { display: block; max-width: 100%; border-radius: 10px; background: #102440; animation: boot-pulse 1.6s ease-in-out infinite; }
      @keyframes boot-pulse { 50% { opacity: .55; } }
      @keyframes app-in { from { opacity: 0; } }
      #root > :not(.boot) { animation: app-in .18s ease-out; }
      @media (prefers-reduced-motion: reduce) { .boot-bar, #root > :not(.boot) { animation: none; } }
    `;

const STORE_BOOT = `<div class="boot" role="status" aria-busy="true" aria-label="Dashio">
      <div class="boot-top"><div><img src="/brand/icon-primary.svg" alt="" width="36" height="36" /></div></div>
      <div class="boot-main"><span class="boot-bar" style="width:120px;height:14px"></span><span class="boot-bar" style="width:560px;height:44px"></span><span class="boot-bar" style="width:420px;height:44px"></span><span class="boot-bar" style="width:300px;height:18px;margin-top:8px"></span><span class="boot-bar" style="width:220px;height:48px;margin-top:18px;border-radius:12px"></span></div>
    </div>`;

/** index.html turned into a store page: navy first paint, the page's own files and the title font asked for at once, and, when given, the page itself drawn
 *  at build time (client/src/ssr/storeEntry.tsx) over the app until the live page has started (client/src/components/store/firstPaint.ts). */
export function storePageHtml(indexHtml, { scripts, styles }, fonts = STORE_FONTS, drawn = "", seed = "", readCss = null, language = "ar", head = "") {
  // a drawn page's own head (drawnHead) in place of the app's one-word title
  if (head) indexHtml = indexHtml.replace(/<title>[^<]*<\/title>/, head);
  if (language !== "ar") {
    // the page in its language from the first byte: its direction, and no Arabic font asked for ahead of the page's own
    indexHtml = indexHtml.replace('<html lang="ar" dir="rtl">', `<html lang="${language}" dir="${language === "en" ? "ltr" : "rtl"}">`).replace(/\s*<link rel="preload" href="\/fonts\/ibm-plex-sans-arabic[^>]*>/, "");
    if (fonts === STORE_FONTS) fonts = LANGUAGE_FONTS[language];
  }
  // a drawn page's styles are written into it (readCss gives a built stylesheet's text), so the first paint waits for the page alone and not for two more
  // requests sharing a slow line with the script and the fonts (measured live 2026-12-23: the phone's first paint was 1.8 s, the stylesheet arriving at 1.4 s)
  const inline = drawn && readCss ? file => `<style data-inline="/${file}">${readCss(file).replace(/<\/style/gi, "<\\/style")}</style>` : null;
  const boot = /<div id="root">[\s\S]*<\/div>\s*<\/body>/;
  const style = /<style>[\s\S]*?<\/style>/;
  if (!boot.test(indexHtml) || !style.test(indexHtml) || !indexHtml.includes("</head>")) throw new Error("storePages: index.html no longer has the first-paint block this build replaces");
  const hints = [
    ...fonts.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin />`),
    // the page's scripts at once, at their normal priority: with its styles written into a drawn page they no longer hold its first paint, and asked for at
    // low priority they waited behind the fonts (A/B on a strained phone 2026-12-23: the app started at 3.55 s instead of 3.95 s, the first paint unchanged)
    ...scripts.map(file => `<link rel="modulepreload" crossorigin href="/${file}" />`),
    // with a drawn page its styles are needed for the first paint, so they are stylesheets; without, they are only asked for early
    ...styles.map(file => inline ? inline(file) : drawn ? `<link rel="stylesheet" crossorigin href="/${file}" />` : `<link rel="preload" as="style" crossorigin href="/${file}" />`),
    // a drawn page asks the browser to get the next store page ready while the pointer rests on its link (or the finger presses it), so it opens at once
    ...(drawn ? [`<script type="speculationrules">${JSON.stringify({ prerender: [{ where: { and: [{ href_matches: "/products/*" }, { not: { selector_matches: "[data-no-prerender]" } }] }, eagerness: "moderate" }], prefetch: [{ where: { href_matches: "/products*" }, eagerness: "moderate" }] })}</script>`] : []),
  ].map(line => `    ${line}`).join("\n");
  let page = indexHtml;
  if (inline) page = page.replace(/<link rel="stylesheet" crossorigin href="\/(assets\/[^"]+\.css)">/g, (_, file) => inline(file));
  // a press on a drawn page's button is answered there or kept until the app has started (client/public/store-early.js): async, so it listens from the
  // first moments, before the rest of the page has arrived
  if (drawn) page = page.replace(/<script type="module" crossorigin src="/g, '<script src="/store-early.js" async></script>\n    <script type="module" crossorigin src="');
  return page
    .replace(/<!-- Q-18: first paint\.[\s\S]*?-->\s*/, "<!-- the store's first paint: its navy frame (scripts/lib/storePages.mjs) -->\n    ")
    .replace(/<meta name="theme-color"[^>]*>\s*/g, "")
    .replace("<meta charset=\"UTF-8\" />", `<meta charset="UTF-8" />\n    <meta name="theme-color" content="#0b1a2e" />`)
    // a drawn page is already on screen when the app takes over, so the app's fade-in (which dimmed the whole page for a moment) is off there; and the
    // app's own copy stays transparent under the drawing until the drawing is taken away, so the browser does not count it as a second, later "largest
    // paint" (measured live 2026-12-23: the visitor saw the page at 0.6 s on a slow phone, the browser reported 3.9 s)
    .replace(style, `<style>${STORE_BOOT_STYLE}${drawn ? "      #root > :not(.boot) { animation: none; }\n      body:has(#store-first-paint) #root { opacity: 0; }\n      #store-first-paint [data-waiting] { opacity: .7; cursor: progress; }\n    " : ""}</style>`)
    .replace("</head>", `${hints}\n  </head>`)
    .replace(boot, `<div id="root">${STORE_BOOT}</div>${seed ? `\n    <script type="application/json" id="${SEED_ID}">${seed.replace(/</g, "\\u003c")}</script>` : ""}${drawn ? `\n    <div id="${FIRST_PAINT_ID}" style="position:absolute;inset:0 0 auto 0;z-index:60">${drawn}</div>` : ""}\n  </body>`);
}

/** The two store pages the build writes: name, the Vite manifest key of the page, and the route the CDN sends to it. */
export const STORE_PAGES = [
  { file: "products.html", page: "src/pages/Products.tsx", route: "^/products/?$" },
  { file: "product.html", page: "src/pages/ProductDetail.tsx", route: "^/products/[^/]+/?$" },
];

/** Public pages outside the store drawn the same way (owner 2026-12-23, «fix every slowness»: on a slow phone they showed an empty frame for 2–4 s):
 *  the path, the Vite manifest key of its page, and where the CDN keeps the drawing. The live page takes the drawing away when it mounts (App.tsx lazyPage). */
export const DRAWN_PAGES = [
  { path: "/for-companies", page: "src/pages/ForCompanies.tsx", file: "store-pages/_for-companies.html" },
  { path: "/dashio", page: "src/pages/Home.tsx", file: "store-pages/_dashio.html" },
  // the store's policies (owner, 2026-12-23 «انشره»): its seller details arrive live; only what he has set shows
  { path: "/policies", page: "src/pages/StorePolicies.tsx", file: "store-pages/_policies.html" },
];

/** What the browser-only code of the pages reads while they are drawn at build time: an empty storage, no stored language, no motion preference. */
export function installDrawingGlobals() {
  const storage = () => { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: key => kept.delete(key), clear: () => kept.clear(), key: () => null, length: 0 }; };
  const quiet = { matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} };
  Object.assign(globalThis, { window: globalThis, localStorage: storage(), sessionStorage: storage(), matchMedia: () => quiet, location: new URL("https://dashio.tasleemsa.com/products") });
}

/** The offers' own pages, as the list page links them (/products/<slug>), each once. */
export const offerSlugs = listHtml => [...new Set([...listHtml.matchAll(/href="\/products\/([a-z0-9-]+)"/g)].map(match => match[1]))];

/** Where the CDN keeps the drawn page of one offer. */
export const offerPageFile = slug => `store-pages/${slug}.html`;

/** The store's public reads (prices, payment mode) from the live server, as superjson ({ json, meta }); null when it does not answer in 8 s or answers
 *  anything but both reads. `fetchImpl` is injected by the tests. */
export async function fetchStoreSeed(origin, fetchImpl = fetch) {
  const input = encodeURIComponent(JSON.stringify({ 0: { json: null, meta: { values: ["undefined"] } }, 1: { json: null, meta: { values: ["undefined"] } } }));
  try {
    const response = await fetchImpl(`${origin.replace(/\/+$/, "")}/api/trpc/storeCommerce.storefront,storeCommerce.paymentMode?batch=1&input=${input}`, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "dashio-build" } });
    if (!response.ok) return null;
    const [storefront, paymentMode] = await response.json();
    if (!storefront?.result?.data?.json) return null;
    return { storefront: storefront.result.data, paymentMode: paymentMode?.result?.data };
  } catch {
    return null;
  }
}
