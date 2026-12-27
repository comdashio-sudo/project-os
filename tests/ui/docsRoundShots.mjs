// Daily round 2026-12-27: the documents-to-Excel service page at phone and desktop width in Arabic, English and Urdu, with the before/after ledger photographed on
// its own. Fails when the order button is not on the first screen, the ledger is missing or not whole, a figure differs from the sample, or the scene is wider than the page.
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
const runs = [[390, 844, true, "reduce"], [1440, 900, false, "reduce"], [390, 844, true, "no-preference"]];
for (const [w, h, phone, motion] of runs) {
  for (const lang of motion === "reduce" ? ["ar", "en", "ur"] : ["ar"]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: motion });
    await context.addInitScript(language => { try { localStorage.setItem("project-os-language", language); } catch {} }, lang);
    const page = await context.newPage();
    const tag = `${w}-${lang}${motion === "reduce" ? "" : "-moving"}`;
    await page.goto(`${BASE}/services/documents-to-excel?lang=${lang}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    if (motion === "reduce") await page.screenshot({ path: path.join(OUT, `${tag}-top.png`) });
    const order = await page.locator('[data-cta="order-service"]').first().evaluate(el => Math.round(el.getBoundingClientRect().bottom)).catch(() => null);
    if (motion === "reduce") { report.push({ tag, orderButtonBottom: order, viewport: h }); if (order === null || order > h) fail(`${tag}: order button not on the first screen (${order})`); }
    const box = page.locator('[data-section="before-after"]').first();
    if (!(await box.count())) { fail(`${tag}: no before/after`); await context.close(); continue; }
    await page.addStyleTag({ content: "[style*='position: sticky'],[style*='position:sticky'],.sl-top,.sl-mbar,.pd-bar{visibility:hidden!important}" });
    await box.scrollIntoViewIfNeeded();
    await page.waitForTimeout(motion === "reduce" ? 400 : 3200);
    await box.screenshot({ path: path.join(OUT, `${tag}-before-after.png`) });
    const facts = await box.evaluate(node => ({
      img: !!node.querySelector("img"), rows: node.querySelectorAll(".dm-ledger tbody tr:not(.dm-set)").length, papers: node.querySelectorAll(".dm-papers li").length,
      foot: node.querySelector(".dm-ledger tfoot")?.textContent ?? "", gaps: [...node.querySelectorAll("td[data-gap]")].map(cell => cell.getAttribute("data-gap")),
      hidden: [...node.querySelectorAll(".dm-ledger tr, .dm-papers li")].filter(el => Number(getComputedStyle(el).opacity) < 0.99).length,
      overflow: Math.round(Math.max(...[...node.querySelectorAll("*")].map(el => el.getBoundingClientRect().right)) - document.documentElement.clientWidth),
      leftOverflow: Math.round(Math.min(...[...node.querySelectorAll("*")].map(el => el.getBoundingClientRect().left))),
      gapsOff: [...node.querySelectorAll("td[data-gap]")].filter(cell => { const box = cell.getBoundingClientRect(); return box.left < 0 || box.right > document.documentElement.clientWidth || box.width < 20; }).length,
      tableScroll: Math.round((node.querySelector(".dm-after")?.scrollWidth ?? 0) - (node.querySelector(".dm-after")?.clientWidth ?? 0)),
      title: node.querySelector("h2")?.textContent }));
    report.push({ tag, ...facts });
    if (facts.img) fail(`${tag}: a picture still stands in the before/after`);
    if (facts.rows !== 10 || facts.papers !== 11) fail(`${tag}: ${facts.rows} notes, ${facts.papers} pages`);
    if (!facts.foot.includes("106,476.50") || facts.gaps.some(gap => gap !== "0")) fail(`${tag}: totals ${facts.foot} gaps ${facts.gaps}`);
    if (facts.hidden) fail(`${tag}: ${facts.hidden} rows still hidden after the motion`);
    if (facts.overflow > 0 || facts.leftOverflow < 0) fail(`${tag}: scene wider than the page (${facts.overflow}, ${facts.leftOverflow})`);
    if (facts.gapsOff || facts.tableScroll > 1) fail(`${tag}: the gap column is off screen (${facts.gapsOff} cells, table scrolls ${facts.tableScroll} px)`);
    await context.close();
  }
}
writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ failed, report }, null, 2));
await browser.close();
console.log(`failed ${failed}`);
if (failed) process.exit(1);
