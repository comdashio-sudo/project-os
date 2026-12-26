import path from "node:path"; import { mkdirSync } from "node:fs"; import { createRequire } from "node:module";
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js"))("playwright");
const OUT = process.env.OUT_DIR; mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM }); let bad = 0;
for (const [lang, width] of [["ar", 360], ["en", 360], ["ur", 360], ["ar", 1440]]) {
  const phone = width < 500, c = await b.newContext({ viewport: { width, height: phone ? 780 : 900 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "reduce" });
  await c.addInitScript(l => { try { localStorage.setItem("project-os-language", l); } catch {} }, lang);
  const p = await c.newPage(); await p.goto(`${process.env.BASE_URL}/services/branch-closing?lang=${lang}`); await p.waitForLoadState("networkidle").catch(() => 0); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); console.log(lang, width, "sideways", wide); if (wide > 1) bad++;
  await p.screenshot({ path: `${OUT}/${lang}-${width}-closing-open.png` }); await p.screenshot({ path: `${OUT}/${lang}-${width}-closing-full.png`, fullPage: true });
}
for (const lang of ["ar", "en", "ur"]) { const c = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" }); await c.addInitScript(l => { try { localStorage.setItem("project-os-language", l); } catch {} }, lang); const p = await c.newPage();
  for (const u of ["branch-closing", "documents-to-excel", "sales-dashboard", "invoice-reminders", "website-test", "app-repair"]) { await p.goto(`${process.env.BASE_URL}/services/${u}?lang=${lang}`); await p.waitForLoadState("networkidle").catch(() => 0); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const e = await p.evaluate(() => [".sv-top", ".sv-hero .sl-ctas .sl-btn-main"].map(w => Math.round((document.querySelector(w)?.getBoundingClientRect().bottom ?? 9999) + scrollY))); console.log("first screen 780:", lang, u, e.join(" ")); } }
await b.close(); process.exit(bad);
