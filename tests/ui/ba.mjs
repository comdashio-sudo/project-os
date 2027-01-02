import { createRequire } from "node:module"; import path from "node:path"; import { mkdirSync, writeFileSync } from "node:fs";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js")); const { chromium } = require("playwright");
const OUT = path.join(process.env.OUT_DIR, "services"); mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM }); const out = {};
for (const [w, h, mobile] of [[360, 780, true], [1440, 900, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 1.5 : 1, locale: "ar-SA", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  for (const [n, p] of [["sinnara", "/services/sinnara?lang=ar"], ["staff", "/services/marketing-employee?lang=ar"], ["services", "/services?lang=ar"], ["sinnara-en", "/services/sinnara?lang=en"], ["staff-en", "/services/marketing-employee?lang=en"], ["services-en", "/services?lang=en"], ["sinnara-ur", "/services/sinnara?lang=ur"], ["staff-ur", "/services/marketing-employee?lang=ur"], ["services-ur", "/services?lang=ur"]]) try {
    await page.goto(`${process.env.BASE_URL}${p}`, { waitUntil: "domcontentloaded" }); await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `u-${n}-top-${w}.png`) });
    if (n.startsWith("staff")) { const both = page.locator('#calculator [data-both="W3"]'); if (await both.count()) await both.click(); }
    for (const [part, sel] of [["start", "#start"], ["pulls", "[data-section=pulls]"], ["ask", "#try-sample"], ["sample", "#sample"], ["calc", "#calculator"], ["order", "#order"], ["limits", "[data-honest]"], ["lead", "[data-lead-form]"]]) { const at = page.locator(sel).first(); if (await at.count()) await at.screenshot({ path: path.join(OUT, `u-${n}-${part}-${w}.png`) }); }
    await page.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}" }); await page.locator("img").evaluateAll(all => all.forEach(i => { i.loading = "eager"; })); await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, `u-${n}-full-${w}.png`), fullPage: true });
    out[`${n} ${w}`] = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, price: document.querySelector("[data-price-top],[data-flat]")?.textContent }));
  } catch (e) { out[`error ${n} ${w}`] = String(e).slice(0, 300); }
  // the first screen of every open service, as a phone shows it
  if (mobile) for (const n of ["video-ad","company-profile","presentations","product-pictures","shop-assistant","ai-agent","ai-reading","booking-app","cv","month-content","shop-website","month-plan","invitations","motion-video","made-for-you","menu","invoices-to-table","sales-analysis","contractor-bill","documents-to-excel","sales-dashboard","invoice-reminders","branch-closing","website-test","app-repair","digital-team"]) try {
    await page.goto(`${process.env.BASE_URL}/services/${n}?lang=ar`, { waitUntil: "domcontentloaded" }); await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, `t-${n}.png`) });
  } catch (e) { out[`error ${n}`] = String(e).slice(0, 200); }
}
writeFileSync(path.join(OUT, "ba.json"), JSON.stringify(out, null, 1)); await browser.close();
