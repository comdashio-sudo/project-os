// Owner's order 2026-12-23 ("the store is slow, fix it now"): the store's own first page. Measured on the live store (scripts/measure-store-live.mjs, a phone on
// a mobile network): every store page opened on the app's LIGHT dashboard placeholder (a white bar and a side menu) for about 2.7 s, and only then
// fetched the store page's own script, its picture's script and its display font, one after the other. These pages are the same index.html with three
// changes, made at build time from Vite's manifest:
//   1. the first paint is the store's navy frame (its top bar and the shape of its title), not the dashboard's;
//   2. the page's own scripts and styles are asked for at once (modulepreload / preload), beside the main script, instead of after it has run;
//   3. the display font of the titles (Alexandria) is asked for at once too, so the title is drawn in its own face the first time.
// Nothing else differs: the same main script, the same security headers, the same single-page app. The CDN serves products.html for /products and
// product.html for /products/<offer> (scripts/build-vercel.mjs).

import { readFileSync } from "node:fs";

/** The store's text faces (IBM Plex Sans Arabic and Inter) made `optional` in a stylesheet: used on the drawn pages' inlined copy only. */
export const storeFaces = css => css.replace(/@font-face\s*\{[^}]*\}/g, face => (/font-family:\s*["']?(?:IBM Plex Sans Arabic|Inter)["']?\s*;/.test(face) ? face.replace(/font-display:\s*swap/g, "font-display:optional") : face));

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
  // a page that another page imports too is a shared chunk, keyed by its name and not its source path (manifestKey); live 2026-12-25: #993's documents
  // page imports Services.tsx, and the release stopped at "src/pages/Services.tsx is not in the Vite manifest"
  walk(manifest[key] ? key : manifestKey(manifest, key));
  if (!scripts.length) throw new Error(`storePages: ${key} is not in the Vite manifest`);
  return { scripts: [...new Set(scripts)], styles: [...new Set(styles)] };
}

/** The Vite manifest key of a source file that another page imports too: Vite keys such a shared chunk by its name ("_ZeroDataEntryScene-<hash>.js"),
 *  not by its source path. */
export function manifestKey(manifest, source) {
  if (manifest[source]) return source;
  const name = source.split("/").pop().replace(/\.[jt]sx?$/, "");
  const shared = Object.keys(manifest).filter(key => key.startsWith(`_${name}-`) && key.endsWith(".js"));
  if (shared.length !== 1) throw new Error(`storePages: ${source} is not in the Vite manifest (${shared.length} shared chunks by its name)`);
  return shared[0];
}

/** Two pages' assets together (a page and the one scene it shows), each file once, the page's first. */
export const withAssets = (first, second) => ({ scripts: [...new Set([...first.scripts, ...second.scripts])], styles: [...new Set([...first.styles, ...second.styles])] });

// read as text, because this script runs before anything is built
const FLAT_OPEN = readFileSync(new URL("../../shared/flatOpen.ts", import.meta.url), "utf8").match(/FLAT_OPEN[^=]*= \[([^\]]*)\]/)[1].match(/[A-Z_]+/g) ?? [];
export const STORE_FONTS = ["/fonts/alexandria-arabic-variable.woff2"];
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
export function storePageHtml(indexHtml, { scripts, styles }, fonts = STORE_FONTS, drawn = "", seed = "", readCss = null) {
  // a drawn page's styles are written into it (readCss gives a built stylesheet's text), so the first paint waits for the page alone and not for two more
  // requests sharing a slow line with the script and the fonts (measured live 2026-12-23: the phone's first paint was 1.8 s, the stylesheet arriving at 1.4 s)
  // Each written-in stylesheet keeps a disabled link to its file (never fetched, never applied), because the app's loader adds a stylesheet link for every
  // file of a page it opens unless one is there already: added again at the end of the head, each file took its turn as the last one while it arrived,
  // and the rule that won changed and changed back (measured live 2026-12-25: the store's title on a phone went 28 px, 34 px for 120 ms, then 28 px again,
  // and the page below it jumped 36 px down and back; desktop 0.279)
  // the drawn copy draws the text faces optional (live speed check, 2027-01-02): liveShift.css's optional faces alone were not enough, because a face that
  // misses its moment falls back to index.css's swap face of the same family and weight, which then swaps in and re-breaks the drawn lines (ZDE, 0.101 and
  // 0.144). So in the copy inlined here those two families are optional only; the app's own stylesheet, elsewhere, keeps swap.
  const inline = drawn && readCss ? file => `<style data-inline="/${file}">${storeFaces(readCss(file)).replace(/<\/style/gi, "<\\/style")}</style><link rel="stylesheet" href="/${file}" disabled />` : null;
  const boot = /<div id="root">[\s\S]*<\/div>\s*<\/body>/;
  const style = /<style>[\s\S]*?<\/style>/;
  if (!boot.test(indexHtml) || !style.test(indexHtml) || !indexHtml.includes("</head>")) throw new Error("storePages: index.html no longer has the first-paint block this build replaces");
  // the drawn page's own first picture (an <img fetchpriority="high">, the front's first offer) is asked for first: found deep in the page, after the
  // written-in styles, it shared the slow line with the main script and painted last (measured 2026-12-26: the front's main content at 1.72 s on a weak phone)
  const firstPicture = drawn ? (drawn.match(/<img\b[^>]*>/gi) ?? []).find(tag => /fetchpriority="high"/i.test(tag))?.match(/\ssrc="([^"]+)"/)?.[1] : null;
  const hints = [
    ...(firstPicture ? [`<link rel="preload" as="image" href="${firstPicture}" fetchpriority="high" />`] : []),
    ...fonts.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin fetchpriority="high" />`),
    // with a drawn page the scripts are not needed for the first paint, so they wait behind its styles and font (measured live 2026-12-23: asked for at
    // full priority they slowed the first paint on a slow phone line from 1.0 s to 1.7 s)
    ...scripts.map(file => `<link rel="modulepreload" crossorigin href="/${file}"${drawn ? ' fetchpriority="low"' : ""} />`),
    // with a drawn page its styles are needed for the first paint, so they are stylesheets; without, they are only asked for early
    ...styles.map(file => inline ? inline(file) : drawn ? `<link rel="stylesheet" crossorigin href="/${file}" />` : `<link rel="preload" as="style" crossorigin href="/${file}" />`),
    // a drawn page asks the browser to get the next store page ready while the pointer rests on its link (or the finger presses it), so it opens at once
    ...(drawn ? [`<script type="speculationrules">${JSON.stringify({ prerender: [{ where: { and: [{ href_matches: "/products/*" }, { not: { selector_matches: "[data-no-prerender]" } }] }, eagerness: "moderate" }], prefetch: [{ where: { href_matches: "/products*" }, eagerness: "moderate" }] })}</script>`] : []),
  ].map(line => `    ${line}`).join("\n");
  let page = indexHtml;
  if (inline) page = page.replace(/<link rel="stylesheet" crossorigin href="\/(assets\/[^"]+\.css)">/g, (_, file) => inline(file));
  // and its main script waits behind the drawn page: the page is on screen and its links work before the script has run
  if (drawn) page = page.replace(/<script type="module" crossorigin src="/g, '<script type="module" crossorigin fetchpriority="low" src="');
  return page
    .replace(/<!-- Q-18: first paint\.[\s\S]*?-->\s*/, "<!-- the store's first paint: its navy frame (scripts/lib/storePages.mjs) -->\n    ")
    .replace(/<meta name="theme-color"[^>]*>\s*/g, "")
    .replace("<meta charset=\"UTF-8\" />", `<meta charset="UTF-8" />\n    <meta name="theme-color" content="#0b1a2e" />`)
    // a drawn page is already on screen when the app takes over, so the app's fade-in (which dimmed the whole page for a moment) is off there; and the
    // app's own copy stays transparent under the drawing until the drawing is taken away, so the browser does not count it as a second, later "largest
    // paint" (measured live 2026-12-23: the visitor saw the page at 0.6 s on a slow phone, the browser reported 3.9 s)
    .replace(style, `<style>${STORE_BOOT_STYLE}${drawn ? "      #root > :not(.boot) { animation: none; }\n      body:has(#store-first-paint) #root { opacity: 0; }\n    " : ""}</style>`)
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
  // the automatic sales assistant (owner, 2026-12-26): its first question and answers are links, so it works before the app has started
  { path: "/assistant", page: "src/pages/StoreAssistant.tsx", file: "store-pages/_assistant.html" },
  // the free VAT invoice-check template (critic's note 21): drawn, so a search engine and a link preview read its words, not an empty page
  { path: "/free/vat-invoice-check", page: "src/pages/FreeVatTemplate.tsx", file: "store-pages/_free-vat-invoice-check.html" },
  // the done-for-you services (owner, 2026-12-24): the seven groups, then a page for each (shared/storeServices.ts SERVICE_GROUPS; a test keeps them equal)
  { path: "/services", page: "src/pages/Services.tsx", file: "store-pages/_services.html" },
  ...["automation", "data", "dashboards", "ai", "planning", "cost", "real-estate"].map(group => ({ path: `/services/${group}`, page: "src/pages/Services.tsx", file: `store-pages/_services-${group}.html` })),
  // a service with a worked sample has a page of its own (shared/storeServices.ts SAMPLE_PATHS)
  { path: "/services/documents-to-excel", page: "src/pages/ServiceDocuments.tsx", file: "store-pages/_services-documents-to-excel.html" },
  { path: "/services/sales-dashboard", page: "src/pages/ServiceDashboard.tsx", file: "store-pages/_services-sales-dashboard.html" },
  { path: "/services/invoice-reminders", page: "src/pages/ServiceAutomation.tsx", file: "store-pages/_services-invoice-reminders.html" },
  { path: "/services/website-test", page: "src/pages/ServiceSiteTest.tsx", file: "store-pages/_services-website-test.html" },
  { path: "/services/app-repair", page: "src/pages/ServiceAppRepair.tsx", file: "store-pages/_services-app-repair.html" },
  { path: "/services/branch-closing", page: "src/pages/ServiceBranchClosing.tsx", file: "store-pages/_services-branch-closing.html" },
  // a service at one price is drawn only once it can be ordered (shared/flatOpen.ts); its row waits here until then
  ...[
    { of: "AI_ADS", path: "/services/video-ad", page: "src/pages/ServiceVideoAd.tsx", file: "store-pages/_services-video-ad.html" },
    { of: "COMPANY_PROFILES", path: "/services/company-profile", page: "src/pages/ServiceProfile.tsx", file: "store-pages/_services-company-profile.html" },
    { of: "PRESENTATIONS", path: "/services/presentations", page: "src/pages/ServiceDeck.tsx", file: "store-pages/_services-presentations.html" },
    { of: "PRODUCT_PICTURES", path: "/services/product-pictures", page: "src/pages/ServiceProductPictures.tsx", file: "store-pages/_services-product-pictures.html" },
    { of: "AI_SUPPORT", path: "/services/shop-assistant", page: "src/pages/ServiceShopAssistant.tsx", file: "store-pages/_services-shop-assistant.html" },
    { of: "AI_REPLIES", path: "/services/ai-agent", page: "src/pages/ServiceAgent.tsx", file: "store-pages/_services-ai-agent.html" },
    { of: "AI_VISIBILITY", path: "/services/ai-reading", page: "src/pages/ServiceReading.tsx", file: "store-pages/_services-ai-reading.html" },
    { of: "AI_APPS", path: "/services/booking-app", page: "src/pages/ServiceBookingApp.tsx", file: "store-pages/_services-booking-app.html" },
    { of: "CV_WRITING", path: "/services/cv", page: "src/pages/ServiceCv.tsx", file: "store-pages/_services-cv.html" },
    { of: "MONTHLY_CONTENT", path: "/services/month-content", page: "src/pages/ServiceMonth.tsx", file: "store-pages/_services-month-content.html" },
    { of: "SHOP_SITE", path: "/services/shop-website", page: "src/pages/ServiceSite.tsx", file: "store-pages/_services-shop-website.html" },
    { of: "MONTH_PLAN", path: "/services/month-plan", page: "src/pages/ServicePlan.tsx", file: "store-pages/_services-month-plan.html" },
    { of: "MARKETING_STAFF", path: "/services/marketing-employee", page: "src/pages/ServiceStaff.tsx", file: "store-pages/_services-marketing-employee.html" },
    { of: "SINNARA", path: "/services/sinnara", page: "src/pages/ServiceSinnara.tsx", file: "store-pages/_services-sinnara.html" },
    { of: "INVITATIONS", path: "/services/invitations", page: "src/pages/ServiceInvite.tsx", file: "store-pages/_services-invitations.html" },
    { of: "MOTION_VIDEO", path: "/services/motion-video", page: "src/pages/ServiceMotion.tsx", file: "store-pages/_services-motion-video.html" },
    { of: "MADE_FOR_YOU", path: "/services/made-for-you", page: "src/pages/ServiceMadeForYou.tsx", file: "store-pages/_services-made-for-you.html" },
    { of: "MENU_DESIGN", path: "/services/menu", page: "src/pages/ServiceMenu.tsx", file: "store-pages/_services-menu.html" },
    { of: "SMALL_TABLE", path: "/services/invoices-to-table", page: "src/pages/ServiceOffer.tsx", file: "store-pages/_services-invoices-to-table.html" },
    { of: "SALES_ANSWER", path: "/services/sales-analysis", page: "src/pages/ServiceOffer.tsx", file: "store-pages/_services-sales-analysis.html" },
    { of: "SMALL_CLAIM", path: "/services/contractor-bill", page: "src/pages/ServiceOffer.tsx", file: "store-pages/_services-contractor-bill.html" },
  ].filter(page => FLAT_OPEN.includes(page.of)).map(({ of: _, ...page }) => page),
  // «موظفك الرقمي»: three of them as a team of three, drawn while each of the three can be ordered (shared/storeServices.ts TEAM_OPEN)
  ...(["AI_REPLIES", "SMALL_TABLE", "MENU_DESIGN"].every(of => FLAT_OPEN.includes(of)) ? [{ path: "/services/digital-team", page: "src/pages/ServiceTeam.tsx", file: "store-pages/_services-digital-team.html" }] : []),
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

// ---- search and link previews (coordinator's order 2026-12-24, shared/storeSeo.ts): each store page's <head>, one copy per language ----
const OG_LOCALE = { ar: "ar_SA", en: "en_US", ur: "ur_PK" };
const attr = text => String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const jsonBlock = (type, value, id) => `<script type="${type}"${id ? ` id="${id}"` : ""}>${JSON.stringify(value).replace(/</g, "\\u003c")}</script>`;
export const SEO_ID = "store-seo";
/** The title's own face in each language, asked for at once with the page. */
export const languageFonts = language => ({ en: ["/fonts/alexandria-latin-variable.woff2"], ur: ["/fonts/noto-nastaliq-urdu-arabic-400.woff2"] })[language] ?? STORE_FONTS;
/** A built page marked with the language it is drawn in, so its styles, its direction and a reader that runs no scripts take it for what it is. */
export function inLanguage(html, language) {
  if (!/<html lang="ar" dir="rtl"/.test(html)) throw new Error("storePages: index.html no longer opens with <html lang=\"ar\" dir=\"rtl\">");
  return html.replace('<html lang="ar" dir="rtl"', `<html lang="${language}" dir="${language === "en" ? "ltr" : "rtl"}"`);
}
/** Where an English or Urdu copy of a store page is kept (the Arabic one is the page itself). */
export const languagePageFile = (file, language) => (language === "ar" ? file : file.replace(/^(store-pages\/)?/, `store-pages/${language}/`));

/**
 * The <head> lines of one store page in one language: its title and description, canonical and the three language addresses (hreflang), the sharing
 * card (og: and twitter:), the product data (schema.org Product, only with a true price, no rating, no stock claim), and the page's own words in all three
 * languages for the app (#store-seo, read by ProductDetail when the visitor switches language). `page` comes from storeEntry's storeSeoPages.
 */
export function seoHead(page, language, { origin, siteName, image, imageSize, languages, pageUrl, site = null }) {
  const url = pageUrl(page.path, language);
  const title = page.seo.title[language]; const description = page.seo.description[language];
  const imageUrl = `${origin}${image}`;
  const lines = [
    `<title>${attr(title)}</title>`,
    `<meta name="description" content="${attr(description)}" />`,
    `<link rel="canonical" href="${attr(url)}" />`,
    ...languages.map(other => `<link rel="alternate" hreflang="${other}" href="${attr(pageUrl(page.path, other))}" />`),
    `<link rel="alternate" hreflang="x-default" href="${attr(pageUrl(page.path, "ar"))}" />`,
    `<meta property="og:site_name" content="${attr(siteName)}" />`,
    `<meta property="og:type" content="${page.kind === "product" ? "product" : "website"}" />`,
    `<meta property="og:title" content="${attr(title)}" />`,
    `<meta property="og:description" content="${attr(description)}" />`,
    `<meta property="og:url" content="${attr(url)}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[language]}" />`,
    ...languages.filter(other => other !== language).map(other => `<meta property="og:locale:alternate" content="${OG_LOCALE[other]}" />`),
    `<meta property="og:image" content="${attr(imageUrl)}" />`,
    `<meta property="og:image:width" content="${imageSize.width}" />`,
    `<meta property="og:image:height" content="${imageSize.height}" />`,
    `<meta property="og:image:alt" content="${attr(title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${attr(title)}" />`,
    `<meta name="twitter:description" content="${attr(description)}" />`,
    `<meta name="twitter:image" content="${attr(imageUrl)}" />`,
  ];
  if (page.path === "/") lines.push(jsonBlock("application/ld+json", { "@context": "https://schema.org", "@type": "WebSite", name: siteName, url: pageUrl("/", language), inLanguage: language }));
  if (page.kind === "product" && page.prices.length) {
    lines.push(jsonBlock("application/ld+json", {
      "@context": "https://schema.org", "@type": "Product", name: title.split(" | ")[0], description, url, image: imageUrl, brand: { "@type": "Brand", name: siteName },
      // the price a buyer pays, VAT included, as the live server gave it at build time; no availability and no rating are claimed
      offers: page.prices.map(price => ({ "@type": "Offer", url, priceCurrency: "SAR", price: ((price.amountHalalas + price.vatHalalas) / 100).toFixed(2),
        priceSpecification: { "@type": "UnitPriceSpecification", price: ((price.amountHalalas + price.vatHalalas) / 100).toFixed(2), priceCurrency: "SAR", valueAddedTaxIncluded: true, ...(price.unit === "month" ? { unitCode: "MON" } : {}) } })),
    }));
  }
  // the store list's words ride with every page, so the list keeps its own title when the visitor reaches it inside the app
  lines.push(jsonBlock("application/json", { path: page.path, title: page.seo.title, description: page.seo.description, ...(site && page.path !== "/" ? { site } : {}) }, SEO_ID));
  return lines.map(line => `    ${line}`).join("\n");
}

/** A built page with its <title> replaced by the head lines of seoHead. */
export function withSeoHead(html, head) {
  if (!/<title>[^<]*<\/title>/.test(html)) throw new Error("storePages: the page has no <title> to replace");
  return html.replace(/[ \t]*<title>[^<]*<\/title>/, head.replace(/\$/g, "$$$$"));
}

/** sitemap.xml: every store page in its three languages, each with its language siblings; `alone` are pages with one address (the free CV). `changed` holds the day a page's
 *  own words or pictures last really changed (shared/storeSeo.ts); a page without one says no date. */
export function sitemapXml(paths, languages, pageUrl, alone = [], changed = {}) {
  const day = path => (changed[path] ? `\n    <lastmod>${changed[path]}</lastmod>` : "");
  const entry = path => languages.map(language => `  <url>\n    <loc>${attr(pageUrl(path, language))}</loc>${day(path)}\n${languages.map(other => `    <xhtml:link rel="alternate" hreflang="${other}" href="${attr(pageUrl(path, other))}" />`).join("\n")}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${attr(pageUrl(path, "ar"))}" />\n  </url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...paths.map(entry), ...alone.map(path => `  <url>\n    <loc>${attr(pageUrl(path, "ar"))}</loc>${day(path)}\n  </url>`)].join("\n")}\n</urlset>\n`;
}

/** The free CV page (client/public/free/cv, owner 2026-12-27) is a small page of its own, not the app. It is written with the paid CV service closed; the build names that
 *  service on it only while its sale is open (shared/flatOpen.ts). */
export const FREE_CV = { path: "/free/cv", file: "free/cv/index.html", short: "/cv" };
/** Short addresses that a post or a video can say aloud (critic's note 22, owner 2027-01-01 «اغلق كل ملاحظات الناقد»): each sends the visitor to the service
 *  page our posts name most. 307 and no caching, so a page can move later. None may shadow an app route (server/testing/storePages.test.ts checks). */
export const SHORT_PAGES = [
  { from: "/ad", to: "/services/video-ad" },
  { from: "/custom", to: "/services/made-for-you" },
  { from: "/site", to: "/services/shop-website" },
  { from: "/menu", to: "/services/menu" },
  { from: "/deck", to: "/services/presentations" },
  { from: "/invite", to: "/services/invitations" },
  { from: "/pics", to: "/services/product-pictures" },
  { from: "/mycv", to: "/services/cv" },
];
export function freeCvHtml(html, serviceOpen) {
  if (!/<html [^>]*data-cv-service="closed"/.test(html)) throw new Error("storePages: free/cv/index.html must be written with data-cv-service=\"closed\"; the build opens it");
  return serviceOpen ? html.replace('data-cv-service="closed"', 'data-cv-service="open"') : html;
}

/** robots.txt: the store is open to search engines; the signed-in app and the API are not pages to index. */
export const robotsTxt = origin => `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /workspace\nDisallow: /store-admin\n\nSitemap: ${origin}/sitemap.xml\n`;
