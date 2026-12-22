// D126 (owner, 2026-12-21: «every screen fits the device it opens on», and direction C in DASHIO's own colours): the store /products photographed
// in Arabic and English (owner, 21-12: every product in both languages) at 390, 768, 1440 and 1920 px wide against the production build, signed out (the store is public) and signed in as the demo administrator.
// Hard failures (exit 1): text under WCAG AA contrast (4.5:1, 3:1 large), a page that scrolls sideways, content cut off at a side edge, a page that is not right to left, a control under 44px on a
// phone (40px on a tablet), a page error, or any of TASLEEM's own colours (navy #0F172A, sky #38BDF8) on the page: each brand stays whole on its platform.
// Writes OUT_DIR/store/store-<width>-<who>.png and report.json.
//
//   . env (BASE_URL, SESSION_FILE, OUT_DIR; PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM as for tests/ui/audit.mjs)
//   node tests/ui/storeShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT_DIR = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "store");
const token = process.env.SESSION_FILE ? readFileSync(process.env.SESSION_FILE, "utf8").trim() : null;
mkdirSync(OUT_DIR, { recursive: true });
const VIEWPORTS = [{ width: 390, height: 844, touch: 44 }, { width: 768, height: 1024, touch: 40 }, { width: 1440, height: 900, touch: 0 }, { width: 1920, height: 1080, touch: 0 }];
const FOREIGN = ["rgb(15, 23, 42)", "rgb(56, 189, 248)"]; // TASLEEM navy and sky

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const report = [];
let hard = 0;
for (const lang of ["ar", "en"]) for (const who of token ? ["visitor", "signed-in"] : ["visitor"]) {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: lang === "ar" ? "ar-SA" : "en-GB", hasTouch: vp.touch > 0, isMobile: vp.width < 500, deviceScaleFactor: 1 });
    await context.addInitScript(language => { try { window.localStorage.setItem("project-os-language", language); } catch { /* storage blocked */ } }, lang);
    if (who === "signed-in") await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
    // Signed in, the account's saved language wins over the device (LanguageAccountSync); ?lang= is the app's own per-visit choice, so the shot asks for it.
    await page.goto(`${BASE_URL}/products?lang=${lang}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const facts = await page.evaluate(({ touch, foreign }) => {
      const vw = document.documentElement.clientWidth;
      const insideScroller = el => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; return false; };
      const visible = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const all = [...document.querySelectorAll("main *")];
      const offscreen = all.filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.left < -1 || b.right > vw + 1) && getComputedStyle(el).position !== "fixed" && !insideScroller(el); })
        .slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
      const targets = [...document.querySelectorAll("main button, main a[href], main [role=radio]")].filter(visible).filter(el => el.getAttribute("aria-hidden") !== "true");
      const small = touch ? targets.filter(el => el.getBoundingClientRect().height < touch).map(el => `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}» ${Math.round(el.getBoundingClientRect().height)}px`) : [];
      const foreignColour = all.filter(visible).filter(el => { const s = getComputedStyle(el); return foreign.includes(s.backgroundColor) || foreign.includes(s.color); })
        .slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 24)}»`);
      // Contrast (22-12, found on the live store: the language buttons were white on white and the filters under 2:1): every visible element with its own text,
      // its colour against the background it actually sits on (semi-transparent layers blended up to the first opaque one). WCAG AA: 4.5:1, or 3:1 for large text.
      // A disabled control is exempt (WCAG 1.4.3); a background image or gradient under the text cannot be measured here and is skipped, never passed as a guess.
      const rgba = value => { const m = /rgba?\(([^)]+)\)/.exec(value); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
      const over = (top, under) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)).concat(1); };
      const ground = el => { const layers = []; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage && s.backgroundImage !== "none") return null; const c = rgba(s.backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let out = [255, 255, 255, 1]; for (const layer of layers.reverse()) out = over(layer, out); return out; };
      const lum = c => { const [r, g, b] = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
      const ownText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 0);
      const lowContrast = [...document.body.querySelectorAll("*")].filter(visible).filter(ownText).filter(el => !el.closest("[aria-hidden=true], [disabled], .sr-only")).flatMap(el => {
        const bg = ground(el); const fg = rgba(getComputedStyle(el).color); if (!bg || !fg) return [];
        const s = getComputedStyle(el); const size = parseFloat(s.fontSize); const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
        const value = ratio(over(fg, bg), bg); return value < (large ? 3 : 4.5) ? [`${el.tagName.toLowerCase()} «${el.textContent.trim().slice(0, 24)}» ${value.toFixed(2)}:1`] : [];
      }).slice(0, 8);
      return { lowContrast, dir: document.documentElement.dir || getComputedStyle(document.body).direction, sideScroll: document.documentElement.scrollWidth - vw, offscreen, small, foreignColour, ground: getComputedStyle(document.querySelector("main")).backgroundColor, viewport: vw };
    }, { touch: vp.touch, foreign: FOREIGN });
    const file = path.join(OUT_DIR, `store-${lang}-${vp.width}-${who}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const failures = [];
    if (facts.dir !== (lang === "ar" ? "rtl" : "ltr")) failures.push(`direction ${facts.dir} for ${lang}`);
    if (facts.sideScroll > 1) failures.push(`page scrolls sideways by ${facts.sideScroll}px`);
    if (facts.offscreen.length) failures.push(`cut off at a side edge: ${facts.offscreen.join("; ")}`);
    if (facts.small.length) failures.push(`controls under ${vp.touch}px: ${facts.small.join("; ")}`);
    if (facts.foreignColour.length) failures.push(`TASLEEM colours on DASHIO's store: ${facts.foreignColour.join("; ")}`);
    if (facts.lowContrast.length) failures.push(`text under WCAG AA contrast: ${facts.lowContrast.join("; ")}`);
    // «الوردية الحية» (owner's choice 2026-12-22, client/src/components/store/liveShift.css): the store stands on DASHIO's night indigo #15133D, not the bright indigo
    if (facts.ground !== "rgb(21, 19, 61)") failures.push(`ground is ${facts.ground}, not DASHIO night indigo #15133D`);
    if (errors.length) failures.push(`page errors: ${errors.join("; ")}`);
    hard += failures.length;
    report.push({ lang, width: vp.width, who, file: path.basename(file), ...facts, failures });
    console.log(`${failures.length ? "FAIL" : "ok  "} ${lang} ${vp.width}px ${who}${failures.length ? " | " + failures.join(" | ") : ""}`);
    await context.close();
  }
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify({ widths: VIEWPORTS.map(v => v.width), hard, shots: report }, null, 2));
process.exit(hard ? 1 : 0);
