// Coordinator's live measure, 2026-12-24: on a first visit the store's hero jumped when the app took over (layout shift 0.249 on ZDE, 0.198 on Instant
// Dashboard) and a strained phone's largest paint came at 4.2 s against a 2 s limit. This visits the drawn list page (the Vercel build's static output,
// served here with /api passed to the production server) cold, on a strained phone line, with the fonts and the app's code held back, and measures the
// layout shift until the app has taken over and the largest paint. Pictures of the first screen while drawn and after the app.
// Hard failures (exit 1): a layout shift over 0.1, no window on the drawn page, or a drawn page whose tabs do not switch before the app arrives.
//   BASE_URL, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM, STATIC_DIR (.vercel/output/static)   node tests/ui/storeColdVisit.mjs
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const STATIC = path.resolve(process.env.STATIC_DIR ?? ".vercel/output/static");
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "store-nav");
// LABEL names a second run (today's main build, to compare against): its pictures and figures carry it, and its jump is reported, not failed
const LABEL = process.env.LABEL ? `${process.env.LABEL}-` : "";
mkdirSync(OUT, { recursive: true });
const HOLD_MS = 3000; // fonts and the app's code arrive this late
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp", ".json": "application/json", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };

// the drawn pages as Vercel routes them: / and /products to the drawn list, /products/<slug> to its drawn page
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://local");
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/trpc")) {
    const answer = await fetch(`${BASE_URL}${url.pathname}${url.search}`, { method: req.method, headers: { "content-type": req.headers["content-type"] ?? "application/json" } }).catch(() => null);
    if (!answer) { res.writeHead(502); res.end(); return; }
    res.writeHead(answer.status, { "content-type": answer.headers.get("content-type") ?? "application/json" });
    res.end(Buffer.from(await answer.arrayBuffer())); return;
  }
  let file = url.pathname === "/" || url.pathname === "/products" ? "products.html" : url.pathname.startsWith("/products/") ? `store-pages/${url.pathname.slice(10)}.html` : url.pathname.slice(1);
  if (!existsSync(path.join(STATIC, file)) && existsSync(path.join(STATIC, file, "index.html"))) file = path.join(file, "index.html");
  const full = path.join(STATIC, file);
  if (!full.startsWith(STATIC) || !existsSync(full)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(full)] ?? "application/octet-stream" });
  res.end(readFileSync(full));
});
await new Promise(done => server.listen(3300, "127.0.0.1", done));
const ORIGIN = "http://127.0.0.1:3300";

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const report = [];
let hard = 0;
const fail = (where, what) => { hard += 1; report.push({ where, fail: what }); console.error(`FAIL ${where}: ${what}`); };

for (const [vp, lang] of [[{ width: 360, height: 780 }, "ar"], [{ width: 390, height: 844 }, "ar"], [{ width: 1440, height: 900 }, "ar"], [{ width: 360, height: 780 }, "en"], [{ width: 1440, height: 900 }, "en"]]) {
  const phone = vp.width < 500;
  const context = await browser.newContext({ viewport: vp, locale: lang === "en" ? "en-US" : "ar-SA", isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: "block" });
  await context.addInitScript(chosen => { try { window.localStorage.setItem("project-os-language", chosen); } catch { /* blocked */ } }, lang);
  await context.addInitScript(() => {
    window.__shift = 0; window.__lcp = 0;
    window.__shifts = [];
    // just before the drawing is taken away, where its parts sit against the app's own copy under it: any difference is the jump the visitor sees
    window.__handover = null;
    const remove = Element.prototype.remove;
    Element.prototype.remove = function () {
      if (this.id === "store-first-paint") {
        const at = (root, sel) => { const el = root?.querySelector(sel); const r = el?.getBoundingClientRect(); return r ? `${Math.round(r.top)}+${Math.round(r.height)}` : "none"; };
        const app = document.getElementById("root");
        window.__handover = { at: Math.round(performance.now()), scrollY: Math.round(window.scrollY), parts: ["header", "h1", ".sl-lead", ".sw-tabs", "[data-pane=zde] .sw-buy", "[data-pane=zde] .sw-scene", "[data-section=offers]"].map(sel => `${sel}: drawn ${at(this, sel)} app ${at(app, sel)}`) };
      }
      return remove.call(this);
    };
    const name = node => { if (!node || !node.tagName) return "?"; const id = node.id ? `#${node.id}` : ""; const cls = typeof node.className === "string" && node.className ? `.${node.className.trim().split(/\s+/).slice(0, 2).join(".")}` : ""; const sec = node.closest?.("[data-section]")?.getAttribute("data-section"); return `${node.tagName.toLowerCase()}${id}${cls}${sec ? `@${sec}` : ""}`; };
    new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) { window.__shift += entry.value; window.__shifts.push({ at: Math.round(entry.startTime), value: Math.round(entry.value * 1000) / 1000, moved: (entry.sources ?? []).slice(0, 4).map(source => `${name(source.node)} ${Math.round(source.previousRect.y)}→${Math.round(source.currentRect.y)} h${Math.round(source.previousRect.height)}→${Math.round(source.currentRect.height)}`) }); } }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__lcp = entry.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  // the fonts and the app's code held back, as on a far first visit
  await context.route(/\/(fonts\/|assets\/.*\.js)/, async route => { await new Promise(done => setTimeout(done, HOLD_MS)); await route.continue(); });
  const page = await context.newPage();
  if (phone) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const where = name => `${vp.width} ${lang} ${name}`;
  await page.goto(`${ORIGIN}/products`, { waitUntil: "commit" });
  await page.waitForSelector('[data-section="window"]', { timeout: 15000 }).catch(() => fail(where("drawn page"), "no window"));
  await page.waitForTimeout(600);
  const where_ = () => page.evaluate(() => Object.fromEntries([["header", "header"], ["h1", "h1"], ["lead", ".sl-lead"], ["window", "[data-section=window]"], ["pane", "[data-pane=zde]"], ["offers", "[data-section=offers]"], ["root", "#root"], ["drawn", "[data-first-paint], #first-paint, .first-paint"]].map(([k, sel]) => { const el = document.querySelector(sel); const r = el?.getBoundingClientRect(); return [k, r ? `${Math.round(r.top)}+${Math.round(r.height)}` : "none"]; })));
  await page.screenshot({ path: path.join(OUT, `${LABEL}${vp.width}-40-cold-${lang}-drawn-first.png`) });
  const drawnAt = await where_();
  // the tabs switch on the drawing, before the app arrives
  await page.locator('#store-first-paint label[data-tab="dash"]').click({ timeout: 5000 }).catch(() => undefined);
  const switched = await page.evaluate(() => { const pane = document.querySelector('#store-first-paint [data-pane="dash"]'); return pane ? getComputedStyle(pane).display !== "none" : false; });
  if (!switched) fail(where("drawn tabs"), "the dashboard tab did not open before the app");
  await page.locator('#store-first-paint label[data-tab="zde"]').click({ timeout: 5000 }).catch(() => undefined);
  // the app takes over, then the shift and the largest paint are read
  await page.waitForTimeout(HOLD_MS + (phone ? 12000 : 4000));
  await page.screenshot({ path: path.join(OUT, `${LABEL}${vp.width}-41-cold-${lang}-app-first.png`) });
  await page.screenshot({ path: path.join(OUT, `${LABEL}${vp.width}-42-cold-${lang}-app-full.png`), fullPage: true });
  const appAt = await where_();
  console.log(`  PLACES ${vp.width} drawn ${JSON.stringify(drawnAt)}`);
  console.log(`  PLACES ${vp.width} app   ${JSON.stringify(appAt)}`);
  const handover = await page.evaluate(() => window.__handover);
  console.log(`  HANDOVER ${vp.width} ${lang} ${JSON.stringify(handover)}`);
  const measured = await page.evaluate(() => ({ shift: Math.round(window.__shift * 1000) / 1000, lcp: Math.round(window.__lcp), shifts: window.__shifts }));
  for (const one of measured.shifts) console.log(`  SHIFT ${vp.width} ${lang} at ${one.at} ms: ${one.value} ${one.moved.join(" | ")}`);
  report.push({ where: where("cold first visit"), ...measured, switched });
  console.log(`COLD ${vp.width} ${lang}: layout shift ${measured.shift}, largest paint ${measured.lcp} ms, tabs before the app ${switched ? "switch" : "do not switch"}`);
  if (measured.shift > 0.1) fail(where("cold first visit"), `layout shift ${measured.shift}`);
  await context.close();
}
await browser.close();
server.close();
writeFileSync(path.join(OUT, `${LABEL}cold-visit.json`), JSON.stringify({ hard, report }, null, 2));
process.exit(hard ? 1 : 0);
