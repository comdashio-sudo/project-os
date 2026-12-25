// a few pictures the phone walk does not take: 1440 px, English and Urdu
import { mkdirSync } from "node:fs"; import { createRequire } from "node:module"; import path from "node:path";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js")); const { chromium } = require("playwright");
const OUT = process.env.OUT_DIR; mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM }); let bad = 0;
for (const [lang, w] of [["ar", 1440], ["en", 1440], ["ur", 390], ["en", 390]]) {
  const c = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 500, hasTouch: w < 500, reducedMotion: "reduce" }); await c.addInitScript(l => { try { localStorage.setItem("project-os-language", l); } catch {} }, lang);
  const p = await c.newPage(); p.on("pageerror", e => { bad++; console.error(lang, w, String(e).slice(0, 200)); });
  for (const u of ["/", "/products/profit-lens", "/products/tsl-money", "/products/project", "/for-companies"]) {
    await p.goto(process.env.BASE_URL + u + "?lang=" + lang, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready); if (u === "/") { await p.locator('label[data-tab="lens"]').first().click(); } await p.waitForTimeout(400);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (wide > 1) { bad++; console.error("wide", lang, w, u, wide); }
    await p.screenshot({ path: path.join(OUT, `${lang}-${w}-${u.replace(/\W+/g, "_") || "home"}.png`), fullPage: u !== "/" });
  }
}
await b.close(); process.exit(bad ? 1 : 0);
