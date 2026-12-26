// The pictures a shared store link shows (WhatsApp, Instagram, X): 1200 x 630 PNG in client/public/store/og, one for the store and one per product that
// has its own search words in shared/storeSeo.ts (STORE_SEO). A product without its picture shares the store's (scripts/build-vercel.mjs).
//
//   pnpm exec tsx scripts/make-store-og.mjs [path-to-chromium] [file.png ...]
//
// With file names after the browser's path, only those pictures are drawn again. Each picture's words come from shared/storeOg.ts (what the product's page
// opens), and the title drawn is written to client/public/store/og/titles.json, which shared/storeOg.test.ts holds to those words.
//
// Needs Playwright (any install that `require("playwright")` finds, or PLAYWRIGHT_DIR pointing at the folder that holds it). The pictures are committed;
// the build never runs this. Only the store's own words go on them: the product's search title without «| DASHIO», and the store's address.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ogJobs } from "../shared/storeOg.ts";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(process.env.PLAYWRIGHT_DIR ? join(process.env.PLAYWRIGHT_DIR, "x.js") : import.meta.url);
const { chromium } = require("playwright");
const font = file => `data:font/woff2;base64,${readFileSync(join(root, "client", "public", "fonts", file)).toString("base64")}`;
const icon = `data:image/svg+xml;base64,${readFileSync(join(root, "client", "public", "brand", "icon-primary.svg")).toString("base64")}`;
const out = join(root, "client", "public", "store", "og");
mkdirSync(out, { recursive: true });

const escape = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const card = (title, line) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
  @font-face { font-family: Alexandria; src: url(${font("alexandria-arabic-variable.woff2")}) format("woff2"); font-weight: 100 900; }
  @font-face { font-family: Alexandria; src: url(${font("alexandria-latin-variable.woff2")}) format("woff2"); font-weight: 100 900; unicode-range: U+0000-00FF; }
  @font-face { font-family: Plex; src: url(${font("ibm-plex-sans-arabic-arabic-400-normal.woff2")}) format("woff2"); }
  @font-face { font-family: Plex; src: url(${font("inter-latin-400-normal.woff2")}) format("woff2"); unicode-range: U+0000-00FF; }
  html, body { margin: 0; width: 1200px; height: 630px; }
  body { background: radial-gradient(900px 500px at 15% 110%, #123A63 0%, #0B1A2E 70%); color: #fff; font-family: Plex, sans-serif; display: flex; flex-direction: column;
    justify-content: space-between; padding: 64px 80px; box-sizing: border-box; }
  .top { display: flex; align-items: center; gap: 18px; font-family: Alexandria; font-weight: 700; font-size: 34px; letter-spacing: .5px; }
  .top img { width: 64px; height: 64px; border-radius: 16px; }
  h1 { font-family: Alexandria; font-weight: 700; font-size: 62px; line-height: 1.3; margin: 0; max-width: 1040px; }
  .line { font-size: 30px; color: #B9C8DC; margin-top: 22px; max-width: 1000px; line-height: 1.5; }
  .bottom { display: flex; justify-content: space-between; align-items: center; font-size: 26px; color: #2ED3C6; direction: ltr; }
  .bar { width: 120px; height: 8px; border-radius: 4px; background: #2ED3C6; }
</style></head><body>
  <div class="top"><img src="${icon}" alt="">DASHIO</div>
  <div><h1>${escape(title)}</h1>${line ? `<div class="line">${escape(line)}</div>` : ""}</div>
  <div class="bottom"><span>dashio.tasleemsa.com</span><span class="bar"></span></div>
</body></html>`;

const only = process.argv.slice(3);
const jobs = ogJobs().filter(job => !only.length || only.includes(job.file));
const manifestFile = join(out, "titles.json");
const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : {};
const browser = await chromium.launch(process.argv[2] ? { executablePath: process.argv[2] } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const job of jobs) {
  await page.setContent(card(job.title, job.line), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(out, job.file), type: "png" });
  manifest[job.file] = job.title;
  console.log(job.file);
}
await browser.close();
writeFileSync(manifestFile, `${JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 2)}\n`);
