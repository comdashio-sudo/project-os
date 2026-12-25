// Throw-away (never merge): where the first tap's time goes, and what moves on the ZDE page at 1440, in a built store served locally.
import { createRequire } from "node:module";
const base = process.argv[2];
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR);
const { chromium } = require("playwright");
const browser = await chromium.launch();
const desktop = { viewport: { width: 1440, height: 900 }, network: { latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 } };
async function ctx() {
  const context = await browser.newContext({ viewport: desktop.viewport, locale: "ar-SA", serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...desktop.network });
  return { context, page };
}
for (let round = 1; round <= 3; round++) {
  const { context, page } = await ctx();
  await page.addInitScript(() => {
    window.__t = { marks: [] };
    const mark = (name, extra) => window.__t.marks.push({ name, at: Math.round(performance.now()), ...(extra || {}) });
    window.__mark = mark;
    addEventListener("pointerdown", e => mark("pointerdown", { first: !!document.getElementById("store-first-paint") }), true);
    addEventListener("click", e => mark("click", { href: e.target.closest && e.target.closest("a") && e.target.closest("a").getAttribute("href"), prevented: e.defaultPrevented }), true);
    const seen = new Set();
    const poll = () => {
      for (const h of document.querySelectorAll("h1")) { const r = h.getBoundingClientRect(); const key = h.textContent.slice(0, 30); if (r.width && r.height && !seen.has(key)) { seen.add(key); mark("h1", { text: key, path: location.pathname }); } }
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
    addEventListener("popstate", () => mark("popstate"));
    const push = history.pushState; history.pushState = function (...a) { mark("pushState", { to: String(a[2]) }); return push.apply(this, a); };
  });
  const started = Date.now();
  await page.goto(`${base}/products`, { waitUntil: "commit" });
  await page.waitForTimeout(1000);
  const link = page.locator('a[href^="/products/"][data-cta="details"], #store-first-paint a[href^="/products/"]').first();
  await link.waitFor({ state: "visible" });
  const target = await link.getAttribute("href");
  const firstAtTap = await page.evaluate(() => !!document.getElementById("store-first-paint"));
  const pressed = Date.now();
  await link.click();
  const clicked = Date.now();
  await page.waitForURL(url => url.pathname === target, { waitUntil: "commit" });
  const urlAt = Date.now();
  await page.locator("h1:visible").first().waitFor({ state: "visible" });
  const done = Date.now();
  let marks = []; let res = [];
  try { marks = await page.evaluate(() => window.__t.marks); res = await page.evaluate(() => performance.getEntriesByType("resource").map(e => ({ n: e.name.replace(location.origin, ""), s: Math.round(e.startTime), d: Math.round(e.responseEnd) })).filter(e => e.s > 900)); } catch (e) { marks = [{ name: "eval failed (new document?)", err: String(e).slice(0, 80) }]; }
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return n ? { name: n.name.replace(location.origin, ""), start: Math.round(n.startTime) } : null; });
  console.log(JSON.stringify({ tapRound: round, target, firstAtTap, measured: done - pressed, clickCall: clicked - pressed, toUrl: urlAt - pressed, toH1: done - urlAt, navDoc: nav, marks, resAfter900: res }));
  await context.close();
}
for (let round = 1; round <= 3; round++) {
  const { context, page } = await ctx();
  await page.addInitScript(() => {
    window.__s = [];
    const desc = n => { if (!n || !n.tagName) return String(n && n.nodeName); return n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") + (n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\s+/).slice(0, 3).join(".") : ""); };
    new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__s.push({ v: +e.value.toFixed(3), at: Math.round(e.startTime), src: e.sources.map(s => ({ n: desc(s.node), p: [Math.round(s.previousRect.y), Math.round(s.previousRect.height)], c: [Math.round(s.currentRect.y), Math.round(s.currentRect.height)] })) }); }).observe({ type: "layout-shift", buffered: true });
    new MutationObserver(() => { if (!window.__gone && document.readyState !== "loading" && !document.getElementById("store-first-paint")) { window.__gone = Math.round(performance.now()); } }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${base}/products/zero-data-entry`, { waitUntil: "load" });
  await page.waitForTimeout(3000);
  const out = await page.evaluate(() => ({ shifts: window.__s, firstPaintGone: window.__gone, hero: (() => { const t = document.querySelector(".pd-hero-text"); const h = document.querySelector(".pd-hero"); return t && h ? { text: Math.round(t.getBoundingClientRect().height), hero: Math.round(h.getBoundingClientRect().height), minH: getComputedStyle(t).minHeight } : null; })() }));
  console.log(JSON.stringify({ clsRound: round, ...out }));
  await context.close();
}
await browser.close();
