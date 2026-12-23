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
  { name: "desktop", viewport: { width: 1440, height: 900 }, isMobile: false, deviceScaleFactor: 1, network: { latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 }, cpu: 1 },
];
// the store's own frame (its navy top bar, drawn by the page itself, not by the grey placeholder), or the start page's title
const READY = ".store-live .sl-top, section h1";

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
    window.__perf = { lcp: 0, tbt: 0, ready: 0 };
    new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__perf.lcp = entry.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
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
    return { ttfb: Math.round(nav?.responseStart ?? 0), fcp: Math.round(fcp?.startTime ?? 0), lcp: Math.round(window.__perf.lcp), tbt: Math.round(window.__perf.tbt), prices: Math.round(Math.max(0, ...api.map(entry => entry.responseEnd))) };
  });
  const kb = Math.round(requests.reduce((sum, item) => sum + (item.bytes > 0 ? item.bytes : 0), 0) / 1024);
  return { ...metrics, ready, kb, requests };
}

const rows = []; const details = [];
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
for (const profile of PROFILES) {
  for (const path of paths) {
    const context = await browser.newContext({ viewport: profile.viewport, isMobile: profile.isMobile, deviceScaleFactor: profile.deviceScaleFactor, hasTouch: profile.isMobile, locale: "ar-SA", serviceWorkers: "block" });
    for (const round of ["cold", "repeat"]) {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, ...profile.network });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
      const result = await visit(page, `${base}${path}`);
      rows.push({ profile: profile.name, path, round, ttfb: result.ttfb, fcp: result.fcp, lcp: result.lcp, ready: result.ready, prices: result.prices, tbt: result.tbt, kb: result.kb });
      if (round === "cold") details.push({ profile: profile.name, path, slowest: result.requests.sort((a, b) => b.ms - a.ms).slice(0, 10) });
      await page.close();
    }
    await context.close();
  }
}
await browser.close();

const table = ["profile  round   ttfb   fcp   lcp  ready prices   tbt    kb  path", ...rows.map(row => [row.profile.padEnd(8), row.round.padEnd(6), ...["ttfb", "fcp", "lcp", "ready", "prices", "tbt", "kb"].map(key => String(row[key] ?? "-").padStart(5)), row.path].join(" "))].join("\n");
console.log(table);
console.log(JSON.stringify(details, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Live store speed (${base}), milliseconds\n\n\`\`\`\n${table}\n\`\`\`\n\n<details><summary>slowest requests</summary>\n\n\`\`\`json\n${JSON.stringify(details, null, 1)}\n\`\`\`\n</details>\n`);
