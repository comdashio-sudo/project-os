import { createRequire } from "node:module"; import path from "node:path"; import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js")); const { chromium } = require("playwright");
const OUT = path.join(process.env.OUT_DIR, "services"); mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM }); const out = {};
for (const [w, h, mobile] of [[390, 844, true], [1440, 900, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, locale: "ar-SA", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const go = async p => { await page.goto(`${process.env.BASE_URL}${p}`, { waitUntil: "domcontentloaded" }); await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(700); await page.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}" }); };
  const shot = async (sel, n) => page.locator(sel).first().screenshot({ path: path.join(OUT, `u-${n}-${w}.png`) });
  try {
    await go("/services/planning"); await page.screenshot({ path: path.join(OUT, `u-top-${w}.png`) }); await shot('[data-service-item="SCHEDULE_CHECK"] .sv-buy', "buy");
    out[w] = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, days: document.querySelectorAll(".sv-buy em, .sv-top em").length }));
    await page.locator('[data-service-item="SCHEDULE_CHECK"] [data-cta="order-this"]').click(); await page.waitForTimeout(500); await shot("#order", "form");
    await go("/services/branch-closing"); await shot(".bc", "bc");
    await go("/services"); await shot(`article[data-service-group="planning"]`, "group"); await shot(`article[data-service-group="dashboards"]`, "gdash"); await go("/services/dashboards"); await page.screenshot({ path: path.join(OUT, `u-dash-${w}.png`), fullPage: true });
  } catch (e) { out[`error ${w}`] = String(e).slice(0, 300); }
}
writeFileSync(path.join(OUT, "ba.json"), JSON.stringify(out, null, 1)); await browser.close();
