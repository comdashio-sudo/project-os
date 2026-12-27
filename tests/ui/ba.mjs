import { createRequire } from "node:module"; import path from "node:path"; import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js")); const { chromium } = require("playwright");
const OUT = path.join(process.env.OUT_DIR, "services"); mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM }); const out = {};
for (const [w, h, mobile] of [[390, 844, true], [1440, 900, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, locale: "ar-SA", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${process.env.BASE_URL}/products?need=engineering`, { waitUntil: "domcontentloaded" }); await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(800);
  for (const img of await page.locator("#now img").all()) { await img.scrollIntoViewIfNeeded(); await page.waitForTimeout(150); }
  await page.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}" });
  await page.locator('.sf-now-part[data-path="done"]').screenshot({ path: path.join(OUT, `now-${w}.png`) });
  await page.locator("[data-open]").first().screenshot({ path: path.join(OUT, `eng-${w}.png`) });
  out[w] = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, cards: [...document.querySelectorAll('.sf-now-part[data-path="done"] .sf-card')].map(c => c.innerText.replace(/\s+/g, " ")) }));
}
writeFileSync(path.join(OUT, "ba.json"), JSON.stringify(out, null, 1)); await browser.close();
