// Times the LIVE store in a real browser, the way a visitor sees it: a phone on a mobile network (Lighthouse's "slow 4G": 150 ms round trip,
// 1.6 Mbit/s down, CPU 4x slower) and a computer on a fast line. Plain visits of public pages: no sign-in, no secret, nothing written.
//
//   node scripts/measure-store-live.mjs [base=https://dashio.tasleemsa.com] [paths=/products,/products/zero-data-entry,/]
//
// For each page and profile: a cold visit (empty cache, as a first-time buyer) and a repeat visit (same browser). Reported per visit:
//   ttfb      the page's first byte;  fcp  first paint of anything;  lcp  the largest paint;
//   ready     the store's own content on screen (an offer card, or the product page's title), not the grey placeholder;
//   prices    the last /api call of the page has answered (the prices are on the cards);
//   tbt       total blocking time of the main thread (long tasks over 50 ms), and kb: bytes transferred.
// The slowest requests of the cold phone visit are listed, with the Vercel function region of each API call. Playwright is not a project
// dependency: PLAYWRIGHT_MODULE_DIR points at a copy installed outside the repository (as .github/workflows/perf-weekly.yml does).
import { appendFileSync } from "node:fs";
import { createRequire } from "node:module";

const base = (process.argv[2] ?? "https://dashio.tasleemsa.com").replace(/\/+$/, "");
const paths = (process.argv[3] ?? "/products,/products/zero-data-entry,/products/invest,/").split(",").map(item => item.trim()).filter(Boolean);
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/");
const { chromium } = require("playwright");

const PROFILES = [
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, network: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }, cpu: 4 },
  // an ordinary phone on a normal 4G line (40 ms, 9 Mbit/s, CPU 2x slower than the runner), to compare with one's own phone
  { name: "phone4g", viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, network: { latency: 40, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 }, cpu: 2 },
  { name: "phone6x", viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, network: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }, cpu: 6, tapOnly: true },
  { name: "desktop", viewport: { width: 1440, height: 900 }, isMobile: false, deviceScaleFactor: 1, network: { latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 }, cpu: 1 },
];
// the store's own frame (its navy top bar, drawn by the page itself, not by the grey placeholder), or the start page's title
const READY = ".store-live .sl-top, section h1, main h1, h1";

async function visit(page, url) {
  const requests = [];
  page.on("requestfinished", async request => {
    try {
      const timing = request.timing();
      const response = await request.response();
      const sizes = await request.sizes();
      requests.push({ url: request.url().replace(base, ""), type: request.resourceType(), start: Math.round(timing.startTime), ms: Math.round(timing.responseEnd), bytes: sizes.responseBodySize + sizes.responseHeadersSize, status: response?.status(), vercel: response ? await response.headerValue("x-vercel-id") : null, cache: response ? await response.headerValue("x-vercel-cache") : null });
    } catch { /* a request of a page that was left */ }
  });
  await page.addInitScript(() => {
    window.__perf = { lcp: 0, tbt: 0, ready: 0, cls: 0 };
    // each shift keeps what moved (its element, and its top and height before and after), so a page jump names its cause, not only its size
    window.__perf.shifts = [];
    // where a node sat when its entry was read: in the page drawn at build time, in the live app, or already taken away (the drawing is removed on mount)
    const whereOf = node => { const el = node && node.nodeType === 1 ? node : node?.parentElement; if (!el) return "?"; if (!el.isConnected) return "gone"; return el.closest("#store-first-paint") ? "drawn" : el.closest("#root") ? "live" : "other"; };
    window.__perf.dropped = 0;
    // which font files finished loading and when, so a jump can be laid beside them
    // and when a stylesheet or a style element joins the page after the first paint
    window.__perf.sheets = []; new MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1 && (node.tagName === "STYLE" || (node.tagName === "LINK" && /stylesheet/.test(node.rel)))) window.__perf.sheets.push({ at: Math.round(performance.now()), what: node.tagName === "LINK" ? (node.getAttribute("href") ?? "").slice(-40) : `style ${node.textContent.length}` }); }).observe(document.documentElement, { childList: true, subtree: true });
    window.__perf.fonts = []; document.fonts?.addEventListener?.("loadingdone", event => window.__perf.fonts.push({ at: Math.round(performance.now()), faces: event.fontfaces.map(face => `${face.family} ${face.weight} ${face.display}`) }));
    new MutationObserver((records, watch) => { for (const record of records) for (const node of record.removedNodes) if (node.id === "store-first-paint") { window.__perf.dropped = Math.round(performance.now()); watch.disconnect(); } }).observe(document, { childList: true, subtree: true });
    const nameOf = node => { const el = node && node.nodeType === 1 ? node : node?.parentElement; if (!el) return "?"; const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""; return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""}${el.dataset?.section ? `[data-section=${el.dataset.section}]` : ""}`; };
    new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) { window.__perf.cls += entry.value; window.__perf.shifts.push({ value: Math.round(entry.value * 1000) / 1000, at: Math.round(entry.startTime), moved: (entry.sources ?? []).map(source => `${nameOf(source.node)} (${whereOf(source.node)}) x${Math.round(source.previousRect.x)}→${Math.round(source.currentRect.x)} w${Math.round(source.previousRect.width)}→${Math.round(source.currentRect.width)} ${Math.round(source.previousRect.y)}+${Math.round(source.previousRect.height)} → ${Math.round(source.currentRect.y)}+${Math.round(source.currentRect.height)}`) }); } }).observe({ type: "layout-shift", buffered: true });
    // the largest paint keeps what it was (element, picture, size), so a slow one names its cause
    window.__perf.lcps = [];
    new PerformanceObserver(list => { for (const entry of list.getEntries()) { window.__perf.lcp = entry.startTime; window.__perf.lcps.push({ at: Math.round(entry.startTime), what: `${nameOf(entry.element)} (${whereOf(entry.element)})`, url: (entry.url || "").replace(location.origin, "").slice(0, 80), size: entry.size }); } }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__perf.tbt += Math.max(0, entry.duration - 50); }).observe({ type: "longtask", buffered: true });
  });
  const started = Date.now();
  await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
  let ready = null;
  try { await page.waitForSelector(READY, { state: "visible", timeout: 30_000 }); ready = Date.now() - started; } catch { ready = null; }
  await page.waitForLoadState("networkidle", { timeout: 45_000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    const api = performance.getEntriesByType("resource").filter(entry => entry.name.includes("/api/"));
    return { dropped: window.__perf.dropped, ttfb: Math.round(nav?.responseStart ?? 0), fcp: Math.round(fcp?.startTime ?? 0), lcp: Math.round(window.__perf.lcp), tbt: Math.round(window.__perf.tbt), cls: Math.round(window.__perf.cls * 1000) / 1000, fonts: window.__perf.fonts, sheets: window.__perf.sheets, shifts: window.__perf.shifts.filter(shift => shift.value >= 0.01), lcps: window.__perf.lcps.slice(-3), prices: Math.round(Math.max(0, ...api.map(entry => entry.responseEnd))) };
  });
  const kb = Math.round(requests.reduce((sum, item) => sum + (item.bytes > 0 ? item.bytes : 0), 0) / 1024);
  return { ...metrics, ready, kb, requests };
}

const rows = []; const details = []; const taps = [];
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
for (const profile of PROFILES.filter(item => !item.tapOnly)) {
  for (const path of paths) {
    const context = await browser.newContext({ viewport: profile.viewport, isMobile: profile.isMobile, deviceScaleFactor: profile.deviceScaleFactor, hasTouch: profile.isMobile, locale: "ar-SA", serviceWorkers: "block" });
    for (const round of ["cold", "repeat"]) {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, ...profile.network });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
      const result = await visit(page, `${base}${path}`);
      rows.push({ profile: profile.name, path, round, ttfb: result.ttfb, fcp: result.fcp, lcp: result.lcp, ready: result.ready, prices: result.prices, tbt: result.tbt, cls: result.cls, kb: result.kb });
      if (result.shifts.length) console.log(JSON.stringify({ pageJump: { profile: profile.name, path, round, dropped: result.dropped, cls: result.cls, fonts: result.fonts, sheets: result.sheets, shifts: result.shifts } }));
      if (round === "cold") console.log(JSON.stringify({ largestPaint: { profile: profile.name, path, dropped: result.dropped, lcp: result.lcp, last: result.lcps } }));
      if (round === "cold") details.push({ profile: profile.name, path, slowest: result.requests.sort((a, b) => b.ms - a.ms).slice(0, 10) });
      await page.close();
    }
    await context.close();
  }
}

// the first tap: on the store list, one second after the address is opened, a tap on the first offer's "details" link; measured until the offer's
// title is on screen (the owner, 2026-12-23: «I could not do anything when the store opened»)
for (const profile of PROFILES) {
  const context = await browser.newContext({ viewport: profile.viewport, isMobile: profile.isMobile, deviceScaleFactor: profile.deviceScaleFactor, hasTouch: profile.isMobile, locale: "ar-SA", serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...profile.network });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
  let tap = null;
  try {
    await page.goto(`${base}/products`, { waitUntil: "commit", timeout: 60_000 });
    await page.waitForTimeout(1000);
    const link = page.locator('a[href^="/products/"][data-cta^="now-"], a[href^="/products/"][data-cta="details"], #store-first-paint a[href^="/products/"]').first();
    await link.waitFor({ state: "visible", timeout: 20_000 });
    const target = await link.getAttribute("href");
    const pressed = Date.now();
    await link.click({ timeout: 20_000 });
    await page.waitForURL(url => url.pathname === target, { timeout: 20_000, waitUntil: "commit" }); // not its load: the title, not every file of the page
    // the offer's title as the visitor sees it: in the drawn page or in the app, whichever shows first
    await page.locator("h1:visible").first().waitFor({ state: "visible", timeout: 20_000 });
    tap = Date.now() - pressed;
  } catch { tap = null; }
  taps.push({ profile: profile.name, tap });
  await context.close();
}
await browser.close();

const table = ["profile  round   ttfb   fcp   lcp  ready prices   tbt   cls    kb  path", ...rows.map(row => [row.profile.padEnd(8), row.round.padEnd(6), ...["ttfb", "fcp", "lcp", "ready", "prices", "tbt", "cls", "kb"].map(key => String(row[key] ?? "-").padStart(5)), row.path].join(" "))].join("\n");
console.log(table);
console.log(JSON.stringify(details, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Live store speed (${base}), milliseconds\n\n\`\`\`\n${table}\n\`\`\`\n\n<details><summary>slowest requests</summary>\n\n\`\`\`json\n${JSON.stringify(details, null, 1)}\n\`\`\`\n</details>\n`);
const tapLine = `first tap (1 s after opening /products, until the offer's title shows): ${taps.map(item => `${item.profile} ${item.tap ?? "failed"} ms`).join(", ")}`;
console.log(tapLine);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n${tapLine}\n`);

// STORE_ASSERT=1 (the run after each production release): the targets the owner was promised, on the cold visit, fail the run when missed.
// phone (CPU 4x): main content within 2 s, the main thread blocked under 600 ms; computer: within 1 s; no visible layout jump; the first tap opens the offer
// within 1.5 s on the phone and 0.8 s on the computer. The 6x phone is reported only.
export const TARGETS = { phone: { lcp: 2000, tbt: 600, cls: 0.1, tap: 1500 }, desktop: { lcp: 1000, tbt: 300, cls: 0.1, tap: 800 } };
if (process.env.STORE_ASSERT === "1") {
  const misses = [];
  for (const row of rows.filter(item => item.round === "cold" && TARGETS[item.profile])) {
    const target = TARGETS[row.profile];
    for (const key of ["lcp", "tbt", "cls"]) if (!(row[key] <= target[key])) misses.push(`${row.profile} ${row.path} ${key} ${row[key]} > ${target[key]}`);
  }
  for (const item of taps.filter(entry => TARGETS[entry.profile])) if (!(item.tap !== null && item.tap <= TARGETS[item.profile].tap)) misses.push(`${item.profile} first tap ${item.tap ?? "failed"} > ${TARGETS[item.profile].tap}`);
  if (misses.length) { for (const miss of misses) console.error(`store speed target missed: ${miss}`); process.exit(1); }
}
