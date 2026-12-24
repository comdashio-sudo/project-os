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
const VARIANTS = (process.env.VARIANTS ?? "today:3201,new:3202").split(",").map(item => { const [name, port] = item.split(":"); return { name, base: `http://127.0.0.1:${port}` }; });
const SCREENS = [{ name: "store", path: "/products" }, { name: "zde", path: "/products/zero-data-entry" }, { name: "policies", path: "/policies" }, { name: "workspace", path: "/workspace", signedInOnly: true }];
const WIDTHS = [{ width: 320, height: 700, mobile: true }, { width: 360, height: 780, mobile: true }, { width: 1440, height: 900, mobile: false }];
mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const report = [];
let failed = 0;
// "waiting": signed out, the sign-in check held unanswered, so the header shows its waiting slot as the drawn page does before the app knows who it is
for (const variant of VARIANTS) for (const mode of ["in", "out", "waiting"]) for (const language of ["ar", "en", "ur"]) for (const size of WIDTHS) {
  const signedIn = mode === "in";
  if (mode === "waiting" && size.width > 420) continue;
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 1, locale: language === "ar" ? "ar-SA" : language === "ur" ? "ur-PK" : "en-US", serviceWorkers: "block" });
  if (signedIn) await context.addCookies([{ name: "app_session_id", value: token, url: variant.base }]);
  if (mode === "waiting") await context.route(/\/api\/trpc\/[^?]*auth\.me/, () => undefined);
  await context.addInitScript(lang => { try { window.localStorage.setItem("project-os-language", lang); } catch { /* storage blocked */ } }, language);
  for (const screen of SCREENS) {
    if ((screen.signedInOnly && !signedIn) || (mode === "waiting" && screen.name === "policies")) continue;
    const page = await context.newPage();
    try {
      // ?lang= wins over the signed-in account's own language (Arabic for the demonstration company); the first English run came out in Arabic
      await page.goto(`${variant.base}${screen.path}${screen.path.includes("?") ? "&" : "?"}lang=${language}`, { waitUntil: mode === "waiting" ? "load" : "networkidle", timeout: 60_000 });
      if (mode === "waiting") await page.waitForTimeout(2500);
      if (await page.evaluate(() => document.documentElement.lang) !== language) throw new Error(`page opened in ${await page.evaluate(() => document.documentElement.lang)}, not ${language}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(800);
      const height = Math.min(1600, await page.evaluate(() => document.documentElement.scrollHeight));
      const file = `${screen.name}-${language}-${size.width}-${mode}-${variant.name}.png`;
      await page.screenshot({ path: path.join(OUT_DIR, file), fullPage: true, clip: { x: 0, y: 0, width: size.width, height } });
      const faces = await page.evaluate(() => [...document.fonts].filter(face => face.status === "loaded").map(face => `${face.family} ${face.weight}`).sort());
      const fontBytes = await page.evaluate(() => Math.round(performance.getEntriesByType("resource").filter(entry => entry.name.endsWith(".woff2")).reduce((sum, entry) => sum + (entry.encodedBodySize || entry.transferSize || 0), 0) / 1024));
      // the store header: the space left between the screen's edges and the first and last thing in it, and anything in it cut or pushed off screen
      const header = await page.evaluate(() => {
        const wrap = document.querySelector(".sl-top .sl-wrap"); if (!wrap) return null;
        const shown = [...wrap.querySelectorAll("a,button,img,span,[data-cta]")].filter(el => { const box = el.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden"; });
        const boxes = shown.map(el => el.getBoundingClientRect());
        const cut = shown.filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().left < 0 || el.getBoundingClientRect().right > innerWidth).map(el => (el.textContent || el.tagName).trim().slice(0, 30));
        const account = wrap.querySelector('[data-cta="sign-in"],[data-cta="my-workspace"],[data-cta="account-loading"]');
        return { left: Math.round(Math.min(...boxes.map(b => b.left))), right: Math.round(innerWidth - Math.max(...boxes.map(b => b.right))), cut, pageWider: document.documentElement.scrollWidth > innerWidth, account: account ? { cta: account.dataset.cta, width: Math.round(account.getBoundingClientRect().width), height: Math.round(account.getBoundingClientRect().height) } : null };
      });
      // which installed fonts the browser really drew each text with (Chrome's own answer, per element): a letter missing from a cut file shows up as
      // another font here (DejaVu, Noto, Liberation …) even when the picture looks right
      const cdp = await context.newCDPSession(page);
      await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
      const used = {};
      const walk = async node => {
        if (node.nodeType === 1 && (node.children ?? []).some(child => child.nodeType === 3 && child.nodeValue.trim())) {
          try { const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId: node.nodeId }); for (const font of fonts) used[font.familyName] = (used[font.familyName] ?? 0) + font.glyphCount; } catch { /* node gone */ }
        }
        for (const child of node.children ?? []) await walk(child);
      };
      await walk(root);
      await cdp.detach();
      report.push({ file, variant: variant.name, screen: screen.name, language, width: size.width, signedIn, faces, fontKB: fontBytes, lang: await page.evaluate(() => document.documentElement.lang), mode, header, drawnWith: used });
    } catch (error) { failed += 1; report.push({ variant: variant.name, screen: screen.name, language, width: size.width, signedIn, error: String(error).slice(0, 200) }); }
    await page.close();
  }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "fonts.json"), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ shots: report.filter(row => row.file).length, failed }));
process.exit(failed ? 1 : 0);
