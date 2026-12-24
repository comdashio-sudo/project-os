// Fonts compared in pictures (store-speed thread, 2026-12-24, coordinator: «I'll choose from the pictures»): the same screens drawn by three builds
// that differ only in their fonts, served side by side by .github/workflows/font-compare.yml: today (four full weights), two weights (400 for
// 400-500, 700 for 600-700) and three weights (400 for 400-500, 600, 700), each file cut to its letters.
// Screens: the store front, the Zero Data Entry product page and the workspace, in Arabic and English, at 360 and 1440 px.
// Writes OUT_DIR/<screen>-<language>-<width>-<variant>.png (the top 1600 px of the page, after its fonts have loaded) and fonts.json
// (which faces each screen used). Nothing is sent anywhere: the servers are local, on the demonstration company.
//   . env (VARIANTS=today:3201,two:3202,three:3203, SESSION_FILE, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM)
//   node tests/ui/fontCompareShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const OUT_DIR = process.env.OUT_DIR ?? "./font-compare-out";
const token = readFileSync(process.env.SESSION_FILE, "utf8").trim();
const VARIANTS = (process.env.VARIANTS ?? "today:3201,two:3202,three:3203").split(",").map(item => { const [name, port] = item.split(":"); return { name, base: `http://127.0.0.1:${port}` }; });
const SCREENS = [{ name: "store", path: "/products" }, { name: "zde", path: "/products/zero-data-entry" }, { name: "workspace", path: "/workspace" }];
const WIDTHS = [{ width: 360, height: 780, mobile: true }, { width: 1440, height: 900, mobile: false }];
mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const report = [];
let failed = 0;
for (const variant of VARIANTS) for (const language of ["ar", "en"]) for (const size of WIDTHS) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 1, locale: language === "ar" ? "ar-SA" : "en-US", serviceWorkers: "block" });
  await context.addCookies([{ name: "app_session_id", value: token, url: variant.base }]);
  await context.addInitScript(lang => { try { window.localStorage.setItem("project-os-language", lang); } catch { /* storage blocked */ } }, language);
  for (const screen of SCREENS) {
    const page = await context.newPage();
    try {
      // ?lang= wins over the signed-in account's own language (Arabic for the demonstration company); the first English run came out in Arabic
      await page.goto(`${variant.base}${screen.path}${screen.path.includes("?") ? "&" : "?"}lang=${language}`, { waitUntil: "networkidle", timeout: 60_000 });
      if (await page.evaluate(() => document.documentElement.lang) !== language) throw new Error(`page opened in ${await page.evaluate(() => document.documentElement.lang)}, not ${language}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(800);
      const height = Math.min(1600, await page.evaluate(() => document.documentElement.scrollHeight));
      const file = `${screen.name}-${language}-${size.width}-${variant.name}.png`;
      await page.screenshot({ path: path.join(OUT_DIR, file), fullPage: true, clip: { x: 0, y: 0, width: size.width, height } });
      const faces = await page.evaluate(() => [...document.fonts].filter(face => face.status === "loaded").map(face => `${face.family} ${face.weight}`).sort());
      const fontBytes = await page.evaluate(() => Math.round(performance.getEntriesByType("resource").filter(entry => entry.name.endsWith(".woff2")).reduce((sum, entry) => sum + (entry.encodedBodySize || entry.transferSize || 0), 0) / 1024));
      report.push({ file, variant: variant.name, screen: screen.name, language, width: size.width, faces, fontKB: fontBytes, lang: await page.evaluate(() => document.documentElement.lang) });
    } catch (error) { failed += 1; report.push({ variant: variant.name, screen: screen.name, language, width: size.width, error: String(error).slice(0, 200) }); }
    await page.close();
  }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "fonts.json"), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ shots: report.filter(row => row.file).length, failed }));
process.exit(failed ? 1 : 0);
