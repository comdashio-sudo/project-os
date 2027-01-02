// Builds the Vercel deployment as a Build Output API v3 tree (.vercel/output): the client as static files on the CDN, the whole Express server as ONE
// self-contained function (every dependency bundled, so nothing depends on how the host resolves modules), the routing, and the cron schedule.
//
//   pnpm build:vercel      (runs under tsx: it reads the security headers from server/_core/securityHeaders.ts)
//
// The cron schedule lives here, in one place. Vercel Cron calls each path with GET and `Authorization: Bearer $CRON_SECRET`; the handlers refuse any
// other caller. The free plan (Hobby) allows a cron to run once a day, so by default ONE daily cron runs all the jobs (/api/scheduled/daily). On a Pro
// plan set the build variable CRON_PLAN=pro to get the five separate jobs (hourly e-mail, import sweep every 5 minutes, the monthly weights report after midnight Riyadh).
//
// Region: the functions run in Singapore (sin1) to sit next to the Supabase project (vercel.json "regions" and the function's own config).
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { toolWayStrip } from "./lib/toolWay.mjs";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DRAWN_PAGES, FREE_CV, SHORT_PAGES, STORE_PAGES, freeCvHtml, manifestKey, withAssets, fetchStoreSeed, installDrawingGlobals, languagePageFile, offerPageFile, offerSlugs, pageAssets, inLanguage, languageFonts, robotsTxt, seoHead, sitemapXml, storePageHtml, withSeoHead } from "./lib/storePages.mjs";
import { DEFAULT_OG_IMAGE, OG_IMAGE_SIZE, PAGE_CHANGED, SEO_LANGUAGES, SITE_NAME, SITE_ORIGIN, STORE_PAGE_SEO, pageUrl } from "../shared/storeSeo.ts";
import { PAGE_PRODUCTS, REMOVED_PATHS, STORE_REMOVED, toolSlug } from "../shared/storeCatalog.ts";
import { pathToFileURL } from "node:url";
import superjson from "superjson";
import { payPageSecurityHeaders, responseSecurityHeaders } from "../server/_core/securityHeaders.ts";
import { TABAQI_APP_PATH, TABAQI_PERMISSIONS_POLICY, tabaqiPage } from "../server/tabaqiPage.ts";
import { NO_CACHE, staticCacheRules } from "../server/_core/cacheRules.ts";
import { stagingMigrationPlan } from "./lib/stagingMigrate.mjs";
/** The two agents' own pictures (client/public/store/scenes), 1200 × 630, for a shared link to their pages. */
const AGENT_SHARE = { "/services/sinnara": "/store/scenes/hook-share.jpg", "/services/marketing-employee": "/store/scenes/magnet-share.jpg" };

const root = new URL("..", import.meta.url).pathname;
const output = join(root, ".vercel", "output");
const PRO_CRONS = process.env.CRON_PLAN === "pro";
const REGION = "sin1";
const MAX_DURATION_SECONDS = Number(process.env.VERCEL_FUNCTION_MAX_DURATION ?? 300);
// Vercel refuses a request body over 4.5 MB before it reaches the function. A file is sent as base64 inside the body (x4/3), so the largest file the
// screens accept is held below that: 3,000,000 bytes becomes about 4.0 MB on the wire.
const UPLOAD_LIMIT_BYTES = process.env.VITE_MAX_UPLOAD_BYTES ?? "3000000";

// The staging Preview (Moyasar test environment) brings its test database up to date first; every other build migrates nothing (scripts/lib/stagingMigrate.mjs).
const staging = stagingMigrationPlan(process.env);
if (staging.action === "refuse") { console.error(staging.reason); process.exit(1); }
if (staging.action === "migrate") {
  const migrated = spawnSync("node", ["scripts/migrate.mjs"], { cwd: root, stdio: "inherit", env: process.env });
  if (migrated.status !== 0) process.exit(migrated.status ?? 1);
}

rmSync(output, { recursive: true, force: true });
mkdirSync(join(output, "functions", "api.func"), { recursive: true });

const client = spawnSync("pnpm", ["exec", "vite", "build"], { cwd: root, stdio: "inherit", env: { ...process.env, VITE_MAX_UPLOAD_BYTES: UPLOAD_LIMIT_BYTES } });
if (client.status !== 0) process.exit(client.status ?? 1);
cpSync(join(root, "dist", "public"), join(output, "static"), { recursive: true, filter: source => !source.includes(`${join("dist", "public", ".vite")}`) });
// The store's own pages (owner's order 2026-12-23, speed): navy first paint, the page's scripts and the title font asked for at once (scripts/lib/storePages.mjs).
const viteManifest = JSON.parse(readFileSync(join(root, "dist", "public", ".vite", "manifest.json"), "utf8"));
const indexHtml = readFileSync(join(root, "dist", "public", "index.html"), "utf8");
for (const store of STORE_PAGES) writeFileSync(join(output, "static", store.file), storePageHtml(indexHtml, pageAssets(viteManifest, store.page)));
// ... and the store drawn at build time (client/src/ssr/storeEntry.tsx): the list and one page per offer show their content at the first byte
const ssr = spawnSync("pnpm", ["exec", "vite", "build", "--ssr", "src/ssr/storeEntry.tsx", "--outDir", join(root, "dist", "ssr"), "--emptyOutDir"], { cwd: root, stdio: "inherit" });
if (ssr.status !== 0) process.exit(ssr.status ?? 1);
installDrawingGlobals();
const { renderStorePage, allOfferPaths, ownFileOpenSlug, saleOpenSlug, storeSeoPages, servicePageMoves, sceneFileFor, FLAT_OPEN } = await import(pathToFileURL(join(root, "dist", "ssr", "storeEntry.js")).href);
// a tool taken off the store ships no page and no file; its old addresses lead to the products (routes below)
for (const slug of STORE_REMOVED.map(toolSlug)) { rmSync(join(output, "static", "tools", slug), { recursive: true, force: true }); rmSync(join(output, "static", "store", "og", `${slug}.png`), { force: true }); }
// which browser-only tools take the buyer's own file: every page is committed closed, and only a tool out of the one setting (shared/storeCatalog.ts
// OWN_FILE_CLOSED) is opened here, so a page the build does not reach stays closed
for (const slug of readdirSync(join(output, "static", "tools")).filter(name => name !== "kit")) {
  const page = join(output, "static", "tools", slug, "index.html");
  let html = readFileSync(page, "utf8");
  if (!/<html [^>]*data-own="closed"/.test(html)) throw new Error(`build-vercel: tools/${slug}/index.html must be written closed (data-own="closed"); the build opens it`);
  if (ownFileOpenSlug(slug)) html = html.replace(/(<html [^>]*?) data-own="closed"/, saleOpenSlug(slug) ? '$1 data-sale="open"' : "$1"); // data-sale: the tool asks for the purchase before its finished files, and only then
  // owner 2026-12-26: every tool page opens on the store's «رجوع» and «الرئيسية», drawn here as plain links so they work before any script runs
  if (!/<body[^>]*>/.test(html)) throw new Error(`build-vercel: tools/${slug}/index.html has no <body> for the way back`);
  html = html.replace(/<body[^>]*>/, open => `${open}${toolWayStrip(allOfferPaths().includes(`/products/${slug}`) ? `/products/${slug}` : "/products")}`);
  writeFileSync(page, html);
}
{
  const page = join(output, "static", FREE_CV.file);
  writeFileSync(page, freeCvHtml(readFileSync(page, "utf8"), FLAT_OPEN.includes("CV_WRITING")));
}
// the store's prices and payment mode as the live server gives them now (a public read), drawn into the pages and handed to the app; without an answer
// the pages are drawn as before, the prices showing their placeholder until the app has asked
const seed = await fetchStoreSeed(process.env.STORE_SEED_ORIGIN ?? "https://dashio.tasleemsa.com");
console.log(JSON.stringify({ storeSeed: seed ? "live prices drawn in" : "no answer: prices load in the browser" }));
const seedData = seed ? { storefront: superjson.deserialize(seed.storefront), paymentMode: seed.paymentMode ? superjson.deserialize(seed.paymentMode) : undefined } : null;
const seedText = seed ? JSON.stringify(seed) : "";
const readBuiltCss = file => readFileSync(join(output, "static", file), "utf8");
const listDrawn = renderStorePage("/products", seedData);
const [listPage, offerPage] = STORE_PAGES;
// how each written page is drawn in another language: its English and Urdu copies are the page itself in that language (below), not the Arabic page
const drawAgain = new Map();
const writeDrawn = (path, file, assets, drawn) => {
  writeFileSync(join(output, "static", file), storePageHtml(indexHtml, assets, undefined, drawn, seedText, readBuiltCss));
  drawAgain.set(file, language => inLanguage(storePageHtml(indexHtml, assets, languageFonts(language), renderStorePage(path, seedData, language), seedText, readBuiltCss), language));
};
writeDrawn("/products", listPage.file, pageAssets(viteManifest, listPage.page), listDrawn);
const drawnOffers = [...new Set([...offerSlugs(listDrawn), ...allOfferPaths().map(path => path.slice("/products/".length))])];
mkdirSync(join(output, "static", "store-pages"), { recursive: true });
for (const slug of drawnOffers) {
  const drawn = renderStorePage(`/products/${slug}`, seedData);
  // no offer page ships as an empty screen: each drawing holds its title, and, when the build had the prices, its price section
  if (!/<h1[\s>]/.test(drawn)) throw new Error(`build-vercel: the drawn page of /products/${slug} has no title`);
  if (seedData && /data-price(-line)?="loading"/.test(drawn)) throw new Error(`build-vercel: the drawn page of /products/${slug} still waits for its price`);
  // an offer with a working scene asks for that scene's file (and writes in its styles) with the page's own, and only that one (components/store/scenes/registry.ts)
  const scene = sceneFileFor(`/products/${slug}`);
  writeDrawn(`/products/${slug}`, offerPageFile(slug), scene ? withAssets(pageAssets(viteManifest, offerPage.page), pageAssets(viteManifest, manifestKey(viteManifest, scene))) : pageAssets(viteManifest, offerPage.page), drawn);
}
console.log(JSON.stringify({ drawnOfferPages: drawnOffers.length }));
for (const page of DRAWN_PAGES) {
  const drawn = renderStorePage(page.path, seedData);
  if (!/<h1[\s>]/.test(drawn)) throw new Error(`build-vercel: the drawn page of ${page.path} has no title`);
  writeDrawn(page.path, page.file, pageAssets(viteManifest, page.page), drawn);
}

// Search and link previews (coordinator's order 2026-12-24; shared/storeSeo.ts): each store page gets its own title, description, canonical, language
// addresses, sharing card and, with a true price, its product data, in Arabic (the page itself) and in an English and an Urdu copy that the CDN serves
// for ?lang=en and ?lang=ur. Each copy is drawn in its own language: until 2026-12-26 they held the Arabic page under an English or Urdu title, so a
// reader that runs no scripts (most AI assistants, link previews) and a visitor on a slow line met Arabic at an English address.
const seoPages = storeSeoPages(seedData?.storefront);
const seoFile = page => (page.path === "/" ? listPage.file : page.slug ? offerPageFile(page.slug) : DRAWN_PAGES.find(drawnPage => drawnPage.path === page.path).file);
const languageRoutes = [];
for (const page of seoPages) {
  const file = seoFile(page);
  const own = page.slug ? `/store/og/${page.slug}.png` : AGENT_SHARE[page.path] ?? null;
  const image = own && existsSync(join(output, "static", own)) ? own : DEFAULT_OG_IMAGE;
  if (!existsSync(join(output, "static", image))) throw new Error(`build-vercel: the sharing picture ${image} is missing`);
  for (const language of SEO_LANGUAGES) {
    const target = languagePageFile(file, language);
    mkdirSync(join(output, "static", target, ".."), { recursive: true });
    writeFileSync(join(output, "static", target), withSeoHead(language === "ar" ? readFileSync(join(output, "static", file), "utf8") : drawAgain.get(file)(language), seoHead(page, language, { origin: SITE_ORIGIN, siteName: SITE_NAME, image, imageSize: OG_IMAGE_SIZE, languages: SEO_LANGUAGES, pageUrl, site: STORE_PAGE_SEO["/"] })));
    if (language === "ar") continue;
    const paths = page.path === "/" ? ["^/$", "^/products/?$"] : [`^${page.path}/?$`];
    for (const src of paths) languageRoutes.push({ src, has: [{ type: "query", key: "lang", value: language }], dest: `/${target}`, headers: { "Cache-Control": NO_CACHE } });
  }
}
writeFileSync(join(output, "static", "sitemap.xml"), sitemapXml(seoPages.filter(page => !page.unlisted).map(page => page.path), SEO_LANGUAGES, pageUrl, [FREE_CV.path], PAGE_CHANGED));
writeFileSync(join(output, "static", "robots.txt"), robotsTxt(SITE_ORIGIN));
console.log(JSON.stringify({ seoPages: seoPages.length, withPrice: seoPages.filter(page => page.prices.length).map(page => page.path) }));

await build({
  entryPoints: [join(root, "server", "vercel.ts")],
  outfile: join(output, "functions", "api.func", "index.mjs"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  // pg's optional native binding is never used; everything else is bundled. `require` for the CommonJS packages inside the bundle:
  external: ["pg-native"],
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
  legalComments: "none",
  logLevel: "warning",
});

// D-47 (b): the PDF font is read from disk next to the function (server/reportExport/dailyReportPdf.ts)
cpSync(join(root, "server", "assets", "fonts"), join(output, "functions", "api.func", "fonts"), { recursive: true });
// طبقي's page goes with the function and never to the CDN: only its buyer gets it (server/tabaqiApp.ts)
cpSync(join(root, "server", "assets", "tabaqi"), join(output, "functions", "api.func", "tabaqi"), { recursive: true });

writeFileSync(join(output, "functions", "api.func", ".vc-config.json"), JSON.stringify({
  runtime: "nodejs22.x",
  handler: "index.mjs",
  launcherType: "Nodejs",
  shouldAddHelpers: false,
  maxDuration: MAX_DURATION_SECONDS,
  supportsResponseStreaming: true,
  regions: [REGION],
}, null, 2));
writeFileSync(join(output, "functions", "api.func", "package.json"), JSON.stringify({ type: "module" }));

writeFileSync(join(output, "config.json"), JSON.stringify({
  version: 3,
  routes: [
    // The old address dashio-lovat.vercel.app sends every visitor to the same path on dashio.tasleemsa.com (owner's move, 2026-12-23). It lives here, not
    // in vercel.json: a Build Output API deployment takes its routing from this file only.
    { src: "/(.*)", has: [{ type: "host", value: "dashio-lovat.vercel.app" }], status: 308, headers: { Location: "https://dashio.tasleemsa.com/$1" } },
    // The page and its files come from the CDN, not from Express, so the security headers (CSP, HSTS, ...) are attached here to every response.
    { src: "/(.*)", headers: responseSecurityHeaders(true), continue: true },
    // The card payment page alone also allows Moyasar's own form (server/_core/securityHeaders.ts); this later match replaces the policy for that path.
    { src: "/pay/([^/]+)/?", headers: payPageSecurityHeaders(true), continue: true },
    // How long a browser keeps each kind of static file: one table with Express (server/_core/cacheRules.ts) — hashed /assets a year (scripts, styles,
    // the fonts the styles import, images), /fonts a week, brand marks a day, the page and the service worker always asked again.
    ...staticCacheRules.map(rule => ({ src: rule.pattern, headers: { "Cache-Control": rule.cacheControl }, continue: true })),
    // طبقي, the bought page: its own policy (its inline scripts by their hashes, the microphone), then the function, which checks the purchase
    { src: `^${TABAQI_APP_PATH}/?$`, headers: { ...responseSecurityHeaders(true), "Content-Security-Policy": tabaqiPage().policy, "Permissions-Policy": TABAQI_PERMISSIONS_POLICY, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" }, continue: true },
    { src: `^${TABAQI_APP_PATH}/?$`, dest: "/api" },
    { src: "/api/(.*)", dest: "/api" },
    { src: "/healthz", dest: "/api" },
    // a done-for-you service has one address: its place on the services pages (owner, 2026-12-24)
    ...servicePageMoves().map(move => ({ src: `^${move.from}/?$`, status: 308, headers: { Location: move.to } })),
    // a tool taken off the store (shared/storeCatalog.ts STORE_REMOVED): 307, so no browser keeps the move if the tool comes back
    ...REMOVED_PATHS.map(src => ({ src, status: 307, headers: { Location: "/products", "Cache-Control": NO_CACHE } })),
    // the free CV page and the short address a video can say aloud (owner, 2026-12-27)
    { src: `^${FREE_CV.short}/?$`, status: 307, headers: { Location: FREE_CV.path } },
    // short addresses for the pages our posts name (critic's note 22)
    ...SHORT_PAGES.map(page => ({ src: `^${page.from}/?$`, status: 307, headers: { Location: page.to, "Cache-Control": NO_CACHE } })),
    // a bought page that is a public file (CV_NOW); طبقي's app is no file here: the function hands it to its buyer (above)
    ...Object.values(PAGE_PRODUCTS).filter(page => page.path !== TABAQI_APP_PATH).map(page => ({ src: `^${page.path}/?$`, dest: `/${page.file}`, headers: { "Cache-Control": NO_CACHE } })),
    { src: `^${FREE_CV.path}/?$`, dest: `/${FREE_CV.file}`, headers: { "Cache-Control": NO_CACHE } },
    // the site's root is the store for a visitor (client/src/App.tsx Root), so it opens on the store's drawn page (before the filesystem, which would answer "/" with index.html); a signed-in person moves on to the workspace
    // ?lang=en and ?lang=ur get the copy of the page whose <head> is in that language (search and link previews, above), before the Arabic page
    ...languageRoutes,
    { src: "^/$", dest: "/products.html", headers: { "Cache-Control": NO_CACHE } },
    { handle: "filesystem" },
    // the store's pages open on the store's own first page (see above); every other route on the app's
    ...drawnOffers.map(slug => ({ src: `^/products/${slug}/?$`, dest: `/${offerPageFile(slug)}`, headers: { "Cache-Control": NO_CACHE } })),
    ...DRAWN_PAGES.map(page => ({ src: `^${page.path}/?$`, dest: `/${page.file}`, headers: { "Cache-Control": NO_CACHE } })),
    ...STORE_PAGES.map(store => ({ src: store.route, dest: `/${store.file}`, headers: { "Cache-Control": NO_CACHE } })),
    { src: "/(.*)", dest: "/index.html", headers: { "Cache-Control": NO_CACHE } },
  ],
  crons: PRO_CRONS
    ? [
      { path: "/api/scheduled/licenseExpiry", schedule: "0 2 * * *" },
      { path: "/api/scheduled/profitabilitySnapshots", schedule: "10 2 * * *" },
      { path: "/api/scheduled/emailNotifications", schedule: "0 * * * *" },
      { path: "/api/scheduled/importJobs", schedule: "*/5 * * * *" },
      // 21:30 UTC = 00:30 Riyadh: the month that has just ended (every day; a stored month is skipped)
      { path: "/api/scheduled/weightsReports", schedule: "30 21 * * *" },
    ]
    : [{ path: "/api/scheduled/daily", schedule: "0 4 * * *" }] // 04:00 UTC = 07:00 Riyadh: the hour the morning mails (DAILY_MAIL_HOUR_UTC) are made,
}, null, 2));

console.log(JSON.stringify({ output: ".vercel/output", function: "api", maxDurationSeconds: MAX_DURATION_SECONDS, uploadLimitBytes: Number(UPLOAD_LIMIT_BYTES), crons: PRO_CRONS ? 5 : 1, region: REGION }));
