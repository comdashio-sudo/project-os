import { createRequire } from "node:module"; import path from "node:path"; import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js")); const { chromium } = require("playwright");
const OUT = path.join(process.env.OUT_DIR, "services"); mkdirSync(OUT, { recursive: true });
const PAGES = ["documents-to-excel", "sales-dashboard", "invoice-reminders", "website-test", "app-repair", "data", "dashboards", "automation", "planning", "cost", "real-estate", "ai"];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM }); const out = {};
for (const [when, base] of [["before", "https://dashio.tasleemsa.com"], ["after", process.env.BASE_URL]]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "ar-SA", reducedMotion: "reduce" });
  // the live store is only read: nothing is posted, so no visit is counted
  await ctx.route("**/*", r => (when === "before" && r.request().method() !== "GET" ? r.abort() : r.continue()));
  const page = await ctx.newPage();
  for (const p of PAGES) { try {
    await page.goto(`${base}/services/${p}`, { waitUntil: "domcontentloaded" }); await page.waitForLoadState("networkidle").catch(() => {}); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, `ba-${p}-${when}.png`) });
    out[`${p} ${when}`] = await page.evaluate(() => { const el = [...document.querySelectorAll(".sv-page *")].find(e => !e.children.length && /\d.*ريال/.test(e.textContent) && !e.closest("[data-sample]") && e.getClientRects().length); const b = document.querySelector(".sv-hero .sl-btn-main"); /*PRIV*/ return { price: el ? [Math.round(el.getBoundingClientRect().top + scrollY), el.textContent.trim()] : null, buttonEnds: Math.round(b.getBoundingClientRect().bottom + scrollY) }; });
    if (p === "documents-to-excel") { await page.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}" }); for (const [sel, n] of [["#prices .sv-buy", "card"], [".sv-how", "how"], ["#order", "order"]]) await page.locator(sel).first().screenshot({ path: path.join(OUT, `ba-doc-${n}-${when}.png`) }); }
  } catch (e) { out[`${p} ${when}`] = String(e).slice(0, 200); } }
}
writeFileSync(path.join(OUT, "ba.json"), JSON.stringify(out, null, 1)); await browser.close();
