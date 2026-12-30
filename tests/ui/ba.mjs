import { createRequire } from "node:module"; import path from "node:path"; import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js")); const { chromium } = require("playwright");
const OUT = path.join(process.env.OUT_DIR, "services"); mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM }); const out = {};
for (const [w, h, mobile] of [[360, 780, true], [1440, 900, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 1.5 : 1, locale: "ar-SA", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  for (const [n, p] of [["home", "/products"], ["month", "/services/month-content"], ["video", "/services/video-ad"], ["cv", "/services/cv"], ["pictures", "/services/product-pictures"], ["dash", "/services/dashboards"], ["menu", "/services/menu"], ["made", "/services/made-for-you"], ["agent", "/services/ai-agent"], ["deck", "/services/presentations"], ["reading", "/services/ai-reading"], ["services", "/services"], ["mp", "/tools/menu-profit/"], ["vat", "/free/vat-invoice-check"], ["home-en", "/products?lang=en"], ["cv-ur", "/services/cv?lang=ur"]]) try {
    await page.goto(`${process.env.BASE_URL}${p}`, { waitUntil: "domcontentloaded" }); await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `u-${n}-top-${w}.png`) });
    if (n !== "home") for (const [part, sel] of [["order", "#order"], ["limits", "[data-section=limits]"]]) { const at = page.locator(sel).first(); if (await at.count()) await at.screenshot({ path: path.join(OUT, `u-${n}-${part}-${w}.png`) }); }
    await page.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}" }); await page.locator("img").evaluateAll(all => all.forEach(i => { i.loading = "eager"; })); await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, `u-${n}-full-${w}.png`), fullPage: true });
    out[`${n} ${w}`] = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, price: document.querySelector("[data-price-top],[data-flat]")?.textContent }));
  } catch (e) { out[`error ${n} ${w}`] = String(e).slice(0, 300); }
}
writeFileSync(path.join(OUT, "ba.json"), JSON.stringify(out, null, 1)); await browser.close();
