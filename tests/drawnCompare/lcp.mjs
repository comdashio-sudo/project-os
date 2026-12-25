// Throw-away (never merge): which element is the phone's largest paint on / and /products, and when, against when the drawn copy goes and the app's parts arrive.
import { createRequire } from "node:module";
const base = process.argv[2];
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR);
const { chromium } = require("playwright");
const browser = await chromium.launch();
for (const path of ["/products/zero-data-entry", "/products/zero-data-entry", "/products/zero-data-entry"]) for (let round = 1; round <= 1; round++) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, hasTouch: true, locale: "ar-SA", serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    window.__l = []; window.__m = [];
    const desc = n => !n ? "null" : n.tagName ? n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") + (typeof n.className === "string" && n.className ? "." + n.className.trim().split(/\s+/).slice(0, 3).join(".") : "") + (n.closest && n.closest("#store-first-paint") ? " [in drawn copy]" : "") : n.nodeName;
    new PerformanceObserver(list => { for (const e of list.getEntries()) window.__l.push({ at: Math.round(e.startTime), render: Math.round(e.renderTime || 0), load: Math.round(e.loadTime || 0), size: e.size, el: desc(e.element), text: e.element && e.element.textContent ? e.element.textContent.trim().slice(0, 40) : "", url: e.url ? e.url.replace(location.origin, "") : "" }); }).observe({ type: "largest-contentful-paint", buffered: true });
    const mark = name => window.__m.push({ name, at: Math.round(performance.now()) });
    let gone = false, root = false;
    new MutationObserver(() => {
      if (!gone && document.readyState !== "loading" && !document.getElementById("store-first-paint")) { gone = true; mark("drawn copy removed"); }
      const r = document.getElementById("root"); if (!root && r && r.childElementCount) { root = true; mark("app rendered into #root"); }
    }).observe(document, { childList: true, subtree: true });
    document.fonts && document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", () => mark("fonts loaded"));
    addEventListener("securitypolicyviolation", e => mark("CSP " + e.violatedDirective + " " + String(e.blockedURI).slice(0, 30)));
    setTimeout(() => { const d = document.querySelector("#store-first-paint .pd-hero"); if (!d) { mark("no drawn hero"); return; } const r = d.getBoundingClientRect(); const a = getComputedStyle(d, "::after"); mark(`drawn hero ${Math.round(r.width)}x${Math.round(r.height)} family=${d.dataset.family} after=${a.width}x${a.height} top=${a.top} op=${a.opacity} bg=${a.backgroundImage.slice(0, 24)} mask=${a.maskImage.slice(0,40)}`); }, 1300);
    addEventListener("DOMContentLoaded", () => mark("DOMContentLoaded")); addEventListener("load", () => mark("load"));
  });
  await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(4000);
  const out = await page.evaluate(() => ({ lcp: window.__l, marks: window.__m, res: performance.getEntriesByType("resource").filter(e => /\.(js|css|woff2)/.test(e.name)).map(e => ({ n: e.name.replace(location.origin, "").slice(0, 60), s: Math.round(e.startTime), d: Math.round(e.responseEnd), kb: Math.round((e.encodedBodySize || 0) / 1024) })), fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0) }));
  console.log(JSON.stringify({ path, round, ...out }));
  await context.close();
}
await browser.close();
