// Throw-away diagnostic (never merge): which elements move while the live store opens, and in which copy (drawn or app).
import { createRequire } from "node:module";
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR + "/");
const { chromium } = require("playwright");
const base = process.argv[2] || "https://dashio.tasleemsa.com";
const slow = { latency: 150, down: 1.6e6 / 8, up: 750e3 / 8 };
const runs = [
  ...["/products/shop-stock", "/products/zero-data-entry", "/services", "/services/documents-to-excel", "/services/data"].map(path => ({ name: "phone360", path, viewport: { width: 360, height: 780 }, cpu: 4, net: slow, mobile: true })),
  ...["/products", "/services", "/services/documents-to-excel", "/services/data"].map(path => ({ name: "desktop1440", path, viewport: { width: 1440, height: 900 }, cpu: 1, net: null })),
];
const init = () => {
  const t0 = performance.timeOrigin;
  const log = window.__log = [];
  const now = () => Math.round(performance.now());
  const where = n => { const e = n && (n.nodeType === 1 ? n : n.parentElement); if (!e) return "?"; return e.closest("#store-first-paint") ? "drawn" : e.closest("#root") ? "app" : "other"; };
  const name = n => { const e = n && (n.nodeType === 1 ? n : n.parentElement); if (!e) return "?"; return e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : "") + (e.dataset?.section ? `[${e.dataset.section}]` : ""); };
  const fonts = () => [...document.fonts].filter(f => f.status !== "unloaded").map(f => `${f.family}/${f.weight}:${f.status}`).join(" ");
  new PerformanceObserver(list => { for (const e of list.getEntries()) { if (e.hadRecentInput) continue; log.push({ at: now(), kind: "shift", value: Math.round(e.value * 1000) / 1000, sources: (e.sources || []).map(s => `${where(s.node)} ${name(s.node)} y${Math.round(s.previousRect.y)} h${Math.round(s.previousRect.height)} → y${Math.round(s.currentRect.y)} h${Math.round(s.currentRect.height)}`), drawnPresent: !!document.getElementById("store-first-paint"), fonts: fonts() }); } }).observe({ type: "layout-shift", buffered: true });
  const watch = () => {
    const ro = new ResizeObserver(entries => { for (const en of entries) { const el = en.target; const cs = getComputedStyle(el); log.push({ at: now(), kind: "size", el: where(el) + " " + name(el), h: Math.round(en.contentRect.height), w: Math.round(en.contentRect.width), font: cs.fontFamily.slice(0, 60), size: cs.fontSize, text: (el.textContent || "").slice(0, 50), fonts: fonts() }); } });
    const seen = new WeakSet();
    const scan = () => { for (const el of document.querySelectorAll("h1, .sl-lead, .sl-ctas, .pd-facts, .sw-proof, #store-window, .sl-hero")) if (!seen.has(el)) { seen.add(el); ro.observe(el); } };
    new MutationObserver(muts => { scan(); for (const m of muts) for (const r of m.removedNodes) if (r.id === "store-first-paint") log.push({ at: now(), kind: "drawn-removed" }); }).observe(document.documentElement, { childList: true, subtree: true });
    scan();
  };
  if (document.documentElement) watch(); else document.addEventListener("readystatechange", watch, { once: true });
  new PerformanceObserver(list => { for (const e of list.getEntries()) log.push({ at: now(), kind: "lcp", time: Math.round(e.startTime), size: e.size, el: where(e.element) + " " + name(e.element), text: (e.element?.textContent || "").slice(0, 40) }); }).observe({ type: "largest-contentful-paint", buffered: true });
  document.fonts.addEventListener("loadingdone", e => log.push({ at: now(), kind: "fonts-done", fonts: e.fontfaces.map(f => `${f.family}/${f.weight}`).join(" ") }));
};
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
for (const run of runs) {
  for (let round = 0; round < 1; round++) {
    const context = await browser.newContext({ viewport: run.viewport, isMobile: !!run.mobile, hasTouch: !!run.mobile, deviceScaleFactor: run.mobile ? 3 : 1, locale: "ar-SA" });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (run.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: run.cpu });
    if (run.net) { await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: run.net.latency, downloadThroughput: run.net.down, uploadThroughput: run.net.up }); }
    await page.addInitScript(init);
    await page.goto(base + run.path + `?t=${Date.now()}`, { waitUntil: "load" });
    await page.waitForTimeout(7000);
    const cls = await page.evaluate(() => (window.__log || []).filter(l => l.kind === "shift").reduce((sum, l) => sum + l.value, 0));
    console.log(`SUMMARY ${run.name} ${run.path} cls=${cls.toFixed(3)}`);
    const log = await page.evaluate(() => window.__log);
    console.log(`\n=== ${run.name} ${run.path} round ${round}`);
    for (const line of log) console.log(JSON.stringify(line));
    await context.close();
  }
}
await browser.close();
