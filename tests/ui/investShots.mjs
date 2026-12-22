// D126-INVEST (owner 2026-12-22: «موافق ل اصلاح النقط», after the report said nobody had looked at the Invest screens): the Dashio Invest
// feasibility page photographed in Arabic and English at 390, 768, 1440 and 1920 px wide, in four states: as it opens (the labelled sample),
// after «calculate», after «compare options» and after «read the study on the facts». Real production build, real server, real page: the sample
// is free and never starts a trial, so nothing here is mocked.
//
// Hard failures (exit 1), the same measures as tests/ui/zeroDataEntryShots.mjs: a page that scrolls sideways, content cut off at a side edge
// outside a table's own scrolling frame, text clipped by its box, text on top of a button, the wrong direction, a control under 44px on a phone
// (40px on a tablet), a page error, and an action that does not say it worked (no done line). The bar that stays at the bottom of the screen floats over
// the page by design, so its buttons are left out of the overlap measure.
// Writes OUT_DIR/invest/invest-<language>-<width>-<state>.png and report.json.
//
//   . env (BASE_URL, SESSION_FILE, OUT_DIR, SHOTS_LANGUAGES=ar,en; PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM as for tests/ui/audit.mjs)
//   node --import tsx tests/ui/investShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT_DIR = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "invest");
const SESSION_FILE = process.env.SESSION_FILE;
if (!SESSION_FILE) throw new Error("SESSION_FILE is required");
const token = readFileSync(SESSION_FILE, "utf8").trim();
const LANGUAGES = (process.env.SHOTS_LANGUAGES ?? "ar,en").split(",").map(s => s.trim()).filter(Boolean);
mkdirSync(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { width: 390, height: 844, touch: 44 }, { width: 768, height: 1024, touch: 40 },
  { width: 1440, height: 900, touch: 0 }, { width: 1920, height: 1080, touch: 0 },
];
// each action: the button to press, and what the page must show afterwards to say it worked
const ACTIONS = {
  calculated: { ar: { press: "احسب النتائج", shows: "تم الحساب على المثال" }, en: { press: "Calculate", shows: "Calculated on the sample" } },
  compared: { ar: { press: "قارن الخيارات", shows: "تمت المقارنة" }, en: { press: "Compare options", shows: "Compared. Results below." } },
  followed: { ar: { press: "اقرأ الدراسة على الواقع", shows: "تمت القراءة على الواقع" }, en: { press: "Read the study on the facts", shows: "Read on the facts. The result is below." } },
};

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const report = [];
let hard = 0;
for (const language of LANGUAGES) for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: language === "ar" ? "ar-SA" : "en-US", hasTouch: vp.touch > 0, isMobile: vp.width < 500, deviceScaleFactor: 1 });
  await context.addInitScript(l => { try { window.localStorage.setItem("project-os-language", l); } catch { /* storage blocked */ } }, language);
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  const languageFailures = [];
  await page.goto(`${BASE_URL}/invest`, { waitUntil: "networkidle" });
  if ((await page.evaluate(() => document.documentElement.lang)) !== language) {
    const toggle = page.locator(`button[lang=${language}]`).first();
    await toggle.click({ timeout: 5_000 }).catch(async error => { languageFailures.push(`the ${language} switch could not be pressed (${String(error.message).split("\n")[0].slice(0, 80)})`); await toggle.dispatchEvent("click").catch(() => undefined); });
    await page.waitForFunction(l => document.documentElement.lang === l, language, { timeout: 10_000 }).catch(() => undefined);
  }
  await page.evaluate(() => document.fonts.ready);
  for (const state of ["open", "calculated", "compared", "followed"]) {
    const actionFailures = [];
    const action = ACTIONS[state]?.[language];
    if (action) {
      await page.getByRole("button", { name: action.press, exact: true }).first().click({ timeout: 10_000 }).catch(() => actionFailures.push(`no «${action.press}» button`));
      await page.getByText(action.shows).first().waitFor({ timeout: 15_000 }).catch(() => actionFailures.push(`nothing said «${action.shows}» after «${action.press}»`));
    }
    await page.waitForTimeout(400);
    const facts = await page.evaluate(touch => {
      const vw = document.documentElement.clientWidth;
      const insideScroller = el => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; return false; };
      const visible = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const offscreen = [...document.querySelectorAll("main *")].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.left < -1 || b.right > vw + 1) && getComputedStyle(el).position !== "fixed" && !insideScroller(el); })
        .slice(-3).map(el => { const b = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal === undefined ? String(el.className) : "").split(" ")[0]} «${(el.textContent ?? "").trim().slice(0, 24)}» ${Math.round(b.left)}..${Math.round(b.right)} of ${vw}, scrollX ${Math.round(window.scrollX)}`; });
      const clipped = [...document.querySelectorAll("main *")].filter(el => { const s = getComputedStyle(el); return visible(el) && /(hidden|clip)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== "ellipsis" && !insideScroller(el) && el.tagName !== "INPUT"; })
        .slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
      const targets = [...document.querySelectorAll("main button, main a[href], main label[data-file-button]")].filter(visible).filter(el => el.getAttribute("aria-hidden") !== "true");
      const small = touch ? targets.filter(el => el.getBoundingClientRect().height < touch).map(el => `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}» ${Math.round(el.getBoundingClientRect().height)}px`).slice(0, 6) : [];
      // the owner's rule: nothing sits on top of anything else. Every line of text is measured where it is drawn (its own boxes, not its
      // element's), and a line that crosses a button it does not belong to is an overlap.
      // a button in the bar that stays at the bottom of the screen (position sticky or fixed) floats over the page by design: the text under it scrolls
      // into view, so it is not an overlap; a full-page picture would otherwise count every line the bar happens to sit on
      const floating = el => { for (let n = el; n && n !== document.body; n = n.parentElement) if (/(sticky|fixed)/.test(getComputedStyle(n).position)) return true; return false; };
      const buttons = [...document.querySelectorAll("main button, main a[href], main label[data-file-button]")].filter(visible).filter(el => !floating(el)).map(el => ({ el, b: el.getBoundingClientRect() }));
      const overlaps = [];
      const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node && overlaps.length < 4; node = walker.nextNode()) {
        if (!node.textContent.trim() || !node.parentElement || !visible(node.parentElement)) continue;
        const range = document.createRange(); range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          const hit = buttons.find(({ el, b }) => !el.contains(node) && r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1);
          if (hit) { overlaps.push(`«${node.textContent.trim().slice(0, 24)}» over «${(hit.el.textContent ?? "").trim().slice(0, 24)}»`); break; }
        }
      }
      const result = [...document.querySelectorAll("main [role=status]")].map(el => (el.textContent ?? "").trim()).filter(Boolean).slice(0, 3).join(" | ").slice(0, 200) || null;
      return { dir: document.documentElement.dir || getComputedStyle(document.body).direction, sideScroll: document.documentElement.scrollWidth - vw, offscreen, clipped, overlaps, small, result, viewport: vw };
    }, vp.touch);
    const file = path.join(OUT_DIR, `invest-${language}-${vp.width}-${state}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const failures = [...languageFailures, ...actionFailures];
    const want = language === "en" ? "ltr" : "rtl";
    if ((facts.dir || "ltr") !== want) failures.push(`direction ${facts.dir}, expected ${want}`);
    if (facts.sideScroll > 1) failures.push(`page scrolls sideways by ${facts.sideScroll}px`);
    if (facts.offscreen.length) failures.push(`cut off at a side edge: ${facts.offscreen.join("; ")}`);
    if (facts.clipped.length) failures.push(`text clipped by its box: ${facts.clipped.join("; ")}`);
    if (facts.overlaps.length) failures.push(`text on top of a button: ${facts.overlaps.join("; ")}`);
    if (facts.small.length) failures.push(`controls under ${vp.touch}px: ${facts.small.join("; ")}`);
    if (errors.length) failures.push(`page errors: ${errors.join("; ")}`);
    hard += failures.length;
    report.push({ language, width: vp.width, state, file: path.basename(file), ...facts, failures });
    console.log(`${failures.length ? "FAIL" : "ok  "} ${language} ${vp.width}px ${state}${failures.length ? " | " + failures.join(" | ") : ""}`);
  }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify({ languages: LANGUAGES, widths: VIEWPORTS.map(v => v.width), hard, shots: report }, null, 2));
process.exit(hard ? 1 : 0);
