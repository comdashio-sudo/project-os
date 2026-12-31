// Daily round 2026-12-31: the contractor-bill service page with its before/after check, and the shop-website page, at phone and desktop width in Arabic,
// English and Urdu. Fails when the check is missing or not whole, a figure differs from the sample, or the scene is wider than the page.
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
const fail = message => { failed += 1; console.error(`FAIL ${message}`); };
const hide = "[style*='position: sticky'],[style*='position:sticky'],.sl-top,.sl-mbar,.pd-bar{visibility:hidden!important}";
const runs = [[390, 844, true, "reduce"], [1440, 900, false, "reduce"], [390, 844, true, "no-preference"]];
for (const [w, h, phone, motion] of runs) {
  for (const lang of motion === "reduce" ? ["ar", "en", "ur"] : ["ar"]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: motion });
    await context.addInitScript(language => { try { localStorage.setItem("project-os-language", language); } catch {} }, lang);
    const tag = `${w}-${lang}${motion === "reduce" ? "" : "-moving"}`;
    const page = await context.newPage();
    await page.goto(`${BASE}/services/contractor-bill?lang=${lang}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    if (motion === "reduce") await page.screenshot({ path: path.join(OUT, `${tag}-bill-top.png`) });
    const scene = page.locator('[data-scene="claim-check"]').first();
    if (!(await scene.count())) { fail(`${tag}: no claim check`); await context.close(); continue; }
    await page.addStyleTag({ content: hide });
    await scene.scrollIntoViewIfNeeded();
    await page.waitForTimeout(motion === "reduce" ? 400 : 2600);
    await scene.screenshot({ path: path.join(OUT, `${tag}-bill-scene.png`) });
    const facts = await scene.evaluate(node => ({
      rows: node.querySelectorAll(".cc-table tbody tr:not(.cc-open)").length, cut: node.querySelectorAll(".cc-table tr[data-cut]").length,
      sum: node.querySelector(".cc-sum")?.textContent ?? "", why: node.querySelector(".cc-why")?.textContent ?? "",
      hidden: [...node.querySelectorAll(".cc-table tr, .cc-bar button")].filter(el => Number(getComputedStyle(el).opacity) < 0.99).length,
      right: Math.round(Math.max(...[...node.querySelectorAll("*")].map(el => el.getBoundingClientRect().right)) - document.documentElement.clientWidth),
      left: Math.round(Math.min(...[...node.querySelectorAll("*")].map(el => el.getBoundingClientRect().left))),
      scroll: Math.round(node.scrollWidth - node.clientWidth) }));
    report.push({ tag, ...facts });
    if (facts.rows !== 12 || facts.cut !== 4) fail(`${tag}: ${facts.rows} items, ${facts.cut} cut`);
    if (!/537,956/.test(facts.sum) || !/515,100/.test(facts.sum) || !/22,856/.test(facts.sum)) fail(`${tag}: totals ${facts.sum}`);
    if (!/29,760/.test(facts.why)) fail(`${tag}: the first item's reason is not open`);
    if (facts.hidden) fail(`${tag}: ${facts.hidden} parts still hidden after the motion`);
    if (facts.right > 0 || facts.left < 0 || facts.scroll > 1) fail(`${tag}: scene wider than the page (${facts.right}, ${facts.left}, ${facts.scroll})`);
    if (motion === "reduce" && lang === "ar") {
      await scene.locator(".cc-table td button").last().click();
      await page.waitForTimeout(300);
      await scene.screenshot({ path: path.join(OUT, `${tag}-bill-scene-block.png`) });
    }
    if (motion === "reduce") {
      await page.goto(`${BASE}/services/shop-website?lang=${lang}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, `${tag}-site-top.png`) });
      const hero = await page.locator('[data-section="service-hero"], main').first().evaluate(el => el.innerText.slice(0, 2500)).catch(() => "");
      report.push({ tag, siteHero: hero });
    }
    await context.close();
  }
}
writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ failed, report }, null, 2));
await browser.close();
console.log(`failed ${failed}`);
if (failed) process.exit(1);
