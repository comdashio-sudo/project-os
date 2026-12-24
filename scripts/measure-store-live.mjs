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
  // a far, weak line (300 ms round trip, 750 kbit/s, CPU 4x): a buyer abroad on 3G (owner 2026-12-23, «no buyer lost from any country»)
  { name: "far3g", viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, network: { latency: 300, downloadThroughput: (750 * 1024) / 8, uploadThroughput: (250 * 1024) / 8 }, cpu: 4 },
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
    const nameOf = node => { const el = node && node.nodeType === 1 ? node : node?.parentElement; if (!el) return "?"; const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""; return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""}${el.dataset?.section ? `[data-section=${el.dataset.section}]` : ""}`; };
    new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) { window.__perf.cls += entry.value; window.__perf.shifts.push({ value: Math.round(entry.value * 1000) / 1000, at: Math.round(entry.startTime), moved: (entry.sources ?? []).map(source => `${nameOf(source.node)} ${Math.round(source.previousRect.y)}+${Math.round(source.previousRect.height)} → ${Math.round(source.currentRect.y)}+${Math.round(source.currentRect.height)}`) }); } }).observe({ type: "layout-shift", buffered: true });
    // the headline as the build-time drawing (#store-first-paint) shows it at first paint, and each largest-paint candidate with its words and place: a
    // late largest paint that is the same words in the same place is the app painting the drawn page again, which the visitor does not see
    const headOf = el => { if (!el) return null; const box = el.getBoundingClientRect(); const rtl = getComputedStyle(el).direction === "rtl"; return { text: (el.innerText ?? el.textContent ?? "").replace(/\s+/g, " ").trim(), top: Math.round(box.top + scrollY), start: Math.round(rtl ? box.right : box.left) }; };
    new PerformanceObserver(list => { for (const entry of list.getEntries()) if (entry.name === "first-contentful-paint") window.__perf.drawnHead = headOf(document.querySelector("#store-first-paint h1")); }).observe({ type: "paint", buffered: true });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) { window.__perf.lcp = entry.startTime; window.__perf.lcpHead = entry.element ? { ...headOf(entry.element), inDrawing: Boolean(entry.element.closest?.("#store-first-paint")) } : null; }
    }).observe({ type: "largest-contentful-paint", buffered: true });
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
    return { ttfb: Math.round(nav?.responseStart ?? 0), fcp: Math.round(fcp?.startTime ?? 0), lcp: Math.round(window.__perf.lcp), tbt: Math.round(window.__perf.tbt), cls: Math.round(window.__perf.cls * 1000) / 1000, shifts: window.__perf.shifts.filter(shift => shift.value >= 0.01), prices: Math.round(Math.max(0, ...api.map(entry => entry.responseEnd))), lcpHead: window.__perf.lcpHead ?? null, drawnHead: window.__perf.drawnHead ?? null,
      fontsDone: Math.round(Math.max(0, ...performance.getEntriesByType("resource").filter(entry => entry.name.endsWith(".woff2")).map(entry => entry.responseEnd))) };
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
      // the largest paint counts toward its 2 s limit unless it is the drawn headline painted again: same words, within 8 px of the same place
      const head = result.lcpHead; const drawn = result.drawnHead;
      const repaint = Boolean(head && (head.inDrawing || (drawn && head.text === drawn.text && Math.abs(head.top - drawn.top) <= 8 && Math.abs(head.start - drawn.start) <= 8)));
      rows.push({ profile: profile.name, path, round, ttfb: result.ttfb, fcp: result.fcp, lcp: result.lcp, ready: result.ready, prices: result.prices, tbt: result.tbt, cls: result.cls, kb: result.kb, fonts: result.fontsDone, lcpRepaint: repaint });
      if (result.shifts.length) console.log(JSON.stringify({ pageJump: { profile: profile.name, path, round, cls: result.cls, shifts: result.shifts } }));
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
  // timed inside the page, from the press itself to the first frame that shows the offer's title, by the page's own clock (2026-12-24: timed from this
  // script, the tool's own waits added about 450 ms live, and about 900 ms on a page that drew its title at once). The press time is kept in
  // sessionStorage, so a press that loads a new page (the drawn page's plain link) is timed the same way.
  await page.addInitScript(() => {
    const mark = () => { try { sessionStorage.setItem("speed-press", String(Date.now())); sessionStorage.setItem("speed-from", location.pathname); } catch { /* storage blocked */ } };
    addEventListener("pointerdown", mark, { capture: true });
    const watch = () => {
      let press = null; let from = null;
      try { press = Number(sessionStorage.getItem("speed-press")) || null; from = sessionStorage.getItem("speed-from"); } catch { /* storage blocked */ }
      if (press && location.pathname !== from && [...document.querySelectorAll("h1")].some(h1 => { const box = h1.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(h1).visibility !== "hidden"; })) { window.__titleShownAt = Date.now() - press; return; }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  try {
    await page.goto(`${base}/products`, { waitUntil: "commit", timeout: 60_000 });
    await page.waitForTimeout(1000);
    const link = page.locator('a[href^="/products/"][data-cta="details"], #store-first-paint a[href^="/products/"]').first();
    await link.waitFor({ state: "visible", timeout: 20_000 });
    await link.click({ timeout: 20_000 });
    // a press on the drawn page's plain link loads a new page, which ends the first page's context: then wait on the new one
    for (let attempt = 0; attempt < 3 && tap === null; attempt += 1) {
      try {
        await page.waitForFunction(() => typeof window.__titleShownAt === "number", null, { polling: "raf", timeout: 20_000 });
        tap = await page.evaluate(() => window.__titleShownAt);
      } catch (error) {
        if (!/context|navigat|destroyed/i.test(String(error))) throw error;
        await page.waitForLoadState("domcontentloaded", { timeout: 20_000 }).catch(() => undefined);
      }
    }
  } catch { tap = null; }
  taps.push({ profile: profile.name, tap });
  await context.close();
}
// the first press: on the store list, in Arabic and in English, «show all» pressed as soon as the page shows; measured from that moment until the list
// answers (the results line on screen). The drawn page answers it before the app has started (client/public/store-early.js); one press, no retry.
const presses = [];
for (const profile of PROFILES.filter(item => ["phone", "far3g", "desktop"].includes(item.name))) for (const language of ["ar", "en"]) {
  const context = await browser.newContext({ viewport: profile.viewport, isMobile: profile.isMobile, deviceScaleFactor: profile.deviceScaleFactor, hasTouch: profile.isMobile, locale: language === "ar" ? "ar-SA" : "en-GB", serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...profile.network });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
  let press = null; let shown = null;
  try {
    const started = Date.now();
    await page.goto(`${base}/products${language === "ar" ? "" : "?lang=en"}`, { waitUntil: "commit", timeout: 60_000 });
    const button = page.locator('[data-cta="show-all"]').first();
    await button.waitFor({ state: "visible", timeout: 30_000 });
    shown = Date.now() - started;
    const pressed = Date.now();
    await button.click({ timeout: 10_000, noWaitAfter: true });
    await page.locator("[data-results]:visible").first().waitFor({ state: "visible", timeout: 20_000 });
    press = Date.now() - pressed;
  } catch { press = press ?? null; }
  presses.push({ profile: profile.name, language, shown, press });
  await context.close();
}
await browser.close();

const table = ["profile  round   ttfb   fcp   lcp  ready prices   tbt   cls    kb fonts  path", ...rows.map(row => [row.profile.padEnd(8), row.round.padEnd(6), ...["ttfb", "fcp", "lcp", "ready", "prices", "tbt", "cls", "kb", "fonts"].map(key => String(row[key] ?? "-").padStart(5)), row.path].join(" "))].join("\n");
console.log(table);
console.log(JSON.stringify(details, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Live store speed (${base}), milliseconds\n\n\`\`\`\n${table}\n\`\`\`\n\n<details><summary>slowest requests</summary>\n\n\`\`\`json\n${JSON.stringify(details, null, 1)}\n\`\`\`\n</details>\n`);
const tapLine = `first tap (1 s after opening /products, until the offer's title shows): ${taps.map(item => `${item.profile} ${item.tap ?? "failed"} ms`).join(", ")}`;
console.log(tapLine);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n${tapLine}\n`);
const pressLine = `first press on «show all» as soon as the list shows (shown at, then answered after): ${presses.map(item => `${item.profile} ${item.language} shown ${item.shown ?? "-"} ms, answered ${item.press ?? "failed"} ms`).join("; ")}`;
console.log(pressLine);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n${pressLine}\n`);

// STORE_ASSERT=1 (the run after each production release): what a visitor feels, on the cold visit, fails the run when missed (owner 2026-12-23):
// something useful on screen (first paint and the page's own content) within 1 s on the phone, 1.6 s on the far 3G line (its connection alone takes
// about 1.2 s) and 0.8 s on the computer; the main thread blocked under 600 ms (phone) and 300 ms (computer); no visible jump; the first tap opens the
// offer within 1.5 s (phone) and 0.8 s (computer); the first press on the list answers within 1.5 s everywhere, in Arabic and in English.
// The store's fonts have all arrived within 2.5 s on the phone, so the drawn text does not change its look late.
// The largest paint keeps its 2 s limit on the phone (1 s on the computer), printed on every run, but counts only when it is not the drawn headline
// painted again by the app: the proof run of 2026-12-24 (/mnt/project-files/dashio/speed/lcp-proof-2026-12-24/, run 51607879514) showed the phone's
// 4.4 s largest paint is the same h1, same words, first drawn at 0.9 s (coordinator: «if the headline words or place ever differ, LCP counts again»).
export const LCP_LIMIT = { phone: 2000, desktop: 1000 };
export const TARGETS = {
  phone: { fcp: 1000, ready: 1000, tbt: 600, cls: 0.1, tap: 1500, press: 1500, fonts: 2500 },
  far3g: { fcp: 1600, ready: 1600, cls: 0.1, press: 1500 },
  desktop: { fcp: 800, ready: 800, tbt: 300, cls: 0.1, tap: 800, press: 1500 },
};
const lcpLine = `largest paint against its limit (cold visits; «repaint» = the drawn headline painted again, same words and place, not counted): ${rows.filter(row => row.round === "cold" && LCP_LIMIT[row.profile]).map(row => `${row.profile} ${row.path} ${row.lcp} ms / ${LCP_LIMIT[row.profile]} ${row.lcpRepaint ? "repaint" : row.lcp <= LCP_LIMIT[row.profile] ? "ok" : "OVER"}`).join("; ")}`;
console.log(lcpLine);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n${lcpLine}\n`);
if (process.env.STORE_ASSERT === "1") {
  const misses = [];
  for (const row of rows.filter(item => item.round === "cold" && TARGETS[item.profile])) {
    const target = TARGETS[row.profile];
    for (const key of ["fcp", "ready", "tbt", "cls", "fonts"]) if (key in target && !(row[key] !== null && row[key] <= target[key])) misses.push(`${row.profile} ${row.path} ${key} ${row[key]} > ${target[key]}`);
  }
  for (const row of rows.filter(item => item.round === "cold" && LCP_LIMIT[item.profile] && !item.lcpRepaint)) if (!(row.lcp <= LCP_LIMIT[row.profile])) misses.push(`${row.profile} ${row.path} lcp ${row.lcp} > ${LCP_LIMIT[row.profile]} (not a repaint of the drawn headline)`);
  for (const item of taps.filter(entry => TARGETS[entry.profile]?.tap)) if (!(item.tap !== null && item.tap <= TARGETS[item.profile].tap)) misses.push(`${item.profile} first tap ${item.tap ?? "failed"} > ${TARGETS[item.profile].tap}`);
  for (const item of presses.filter(entry => TARGETS[entry.profile]?.press)) if (!(item.press !== null && item.press <= TARGETS[item.profile].press)) misses.push(`${item.profile} ${item.language} first press ${item.press ?? "failed"} > ${TARGETS[item.profile].press}`);
  if (misses.length) { for (const miss of misses) console.error(`store speed target missed: ${miss}`); process.exit(1); }
}
