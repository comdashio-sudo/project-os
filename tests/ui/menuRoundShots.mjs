// Daily round 2026-12-26: Menu Profit and Profit Lens offer pages at phone and desktop width, with the price section and the Menu Profit scene
// photographed on their own, in Arabic, English and Urdu. Fails when a price section does not put the with-VAT price first.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "playwright"));
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "store-nav");
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const report = [];
let failed = 0;
for (const [w, h, phone] of [[390, 844, true], [1440, 900, false]]) {
  for (const lang of ["ar", "en", "ur"]) {
    if (!phone && lang === "ur") continue;
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "reduce" });
    await context.addInitScript(language => { try { localStorage.setItem("project-os-language", language); } catch {} }, lang);
    for (const slug of ["menu-profit", "profit-lens"]) {
      const page = await context.newPage();
      await page.goto(`${BASE}/products/${slug}?lang=${lang}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(OUT, `${w}-${lang}-${slug}-top.png`) });
      const price = page.locator('[data-section="price"]').first();
      if (await price.count()) {
        await price.scrollIntoViewIfNeeded();
        await price.screenshot({ path: path.join(OUT, `${w}-${lang}-${slug}-price.png`) });
        const first = await price.locator("li[data-price]").first().evaluate(li => ({ text: li.textContent, firstB: li.querySelector("b")?.textContent, vatFirst: li.hasAttribute("data-vat-first") })).catch(() => null);
        report.push({ w, lang, slug, price: first });
        if (!first || !first.vatFirst) { failed += 1; console.error(`FAIL ${w} ${lang} ${slug}: price section not with-VAT first`); }
      }
      const top = await page.locator(".pd-price [data-price-line]").first().evaluate(el => ({ text: el.textContent, vatFirst: el.hasAttribute("data-vat-first") })).catch(() => null);
      report.push({ w, lang, slug, top });
      if (top && !top.vatFirst && /\d/.test(top.text ?? "")) { failed += 1; console.error(`FAIL ${w} ${lang} ${slug}: top line not with-VAT first`); }
      if (slug === "menu-profit") {
        const scene = page.locator('[data-scene="menu-profit"]').first();
        if (await scene.count()) {
          await page.addStyleTag({ content: "[style*='position: sticky'],[style*='position:sticky'],.sl-top,.sl-mbar,.pd-bar{visibility:hidden!important}" });
          await scene.scrollIntoViewIfNeeded();
          await scene.screenshot({ path: path.join(OUT, `${w}-${lang}-menu-scene.png`) });
          // the same scene once the price is raised to the top step, to show the hall against the app in profit
          const range = scene.locator("#sc-menu-price");
          await range.evaluate(el => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, el.max); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); });
          await page.waitForTimeout(500);
          await scene.screenshot({ path: path.join(OUT, `${w}-${lang}-menu-scene-top-price.png`) });
          const width = await page.evaluate(() => Math.max(...[...document.querySelectorAll('[data-scene="menu-profit"] *')].map(el => el.getBoundingClientRect().right)) - document.documentElement.clientWidth);
          report.push({ w, lang, sceneOverflowPx: Math.round(width) });
        } else { failed += 1; console.error(`FAIL ${w} ${lang}: no Menu Profit scene`); }
      }
      await page.close();
    }
    await context.close();
  }
}
writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ failed, report }, null, 2));
await browser.close();
console.log(`failed ${failed}`);
if (failed) process.exit(1);
