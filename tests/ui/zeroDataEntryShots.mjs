// D126-ZERO (owner, 2026-12-21: «every screen fits the device it opens on», bilingual, a clear import): the Zero Data Entry trial page photographed in
// Arabic and English at 390, 768, 1440 and 1920 px wide: before a file, after a file is received (the one next button), and with two real results, a
// payment claim with its item lines and a daily site report. Against the production build and the synthetic demo administrator.
//
// The results are the REAL output of the reading engine (server/zeroDataEntry.ts readConstructionFile) on made-up files; only the answers of
// zeroDataEntry.access and zeroDataEntry.preview are served from here, because the shared trial layer (D126-STORE) is not in production yet and the
// server's gate is closed by design. Everything else (sign-in, page, fonts, the file button) is the real server and the real page.
//
// Hard failures (exit 1): a page that scrolls sideways, content cut off at a side edge outside a table's own scrolling frame, text clipped by its
// box, the wrong direction (right to left in Arabic, left to right in English), a control under 44px on a phone (40px on a tablet), a page error,
// and an import that does not say what happened (no «file received» line, no done line after reading).
// Writes OUT_DIR/zero-data-entry/zde-<language>-<width>-<state>.png and report.json.
//
//   . env (BASE_URL, SESSION_FILE, OUT_DIR, SHOTS_LANGUAGES=ar,en; PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM as for tests/ui/audit.mjs)
//   node --import tsx tests/ui/zeroDataEntryShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ownFileOpen } from "../../shared/storeCatalog.ts";
import { closedToolShots } from "./closedToolShots.mjs";
import { readConstructionFile } from "../../server/zeroDataEntry.ts";
import { buildClaimWithLinesDocx, CLAIM_AR, CLAIM_LINES_AR, CLAIM_LINES_AR_HEADER } from "../../server/testing/constructionDocumentFixture.ts";
import { buildReportDocx } from "../../server/testing/dailyReportDocumentFixture.ts";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT_DIR = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "zero-data-entry");
const SESSION_FILE = process.env.SESSION_FILE;
if (!SESSION_FILE) throw new Error("SESSION_FILE is required");
const token = readFileSync(SESSION_FILE, "utf8").trim();
const LANGUAGES = (process.env.SHOTS_LANGUAGES ?? "ar,en").split(",").map(s => s.trim()).filter(Boolean);
mkdirSync(OUT_DIR, { recursive: true });

// long names on purpose: the narrowest phone must wrap them, not cut them
const claimBytes = Buffer.from(await buildClaimWithLinesDocx("مستخلص جاري", CLAIM_AR, CLAIM_LINES_AR_HEADER, [
  ...CLAIM_LINES_AR.slice(0, 2),
  ["C300", "أعمال العزل المائي والحراري للأسطح والجدران الخارجية للفيلا", "م2", "فيلا 14 - السطح والجدران", "2,400", "0", "0", "0", "85", "0"],
  CLAIM_LINES_AR[2],
], { rtl: true }));
const dailyBytes = Buffer.from(await buildReportDocx());
// a week-long trial a few minutes after its first result, with 24 of its 25 files left: the line the customer really sees (owner 2026-12-22)
const running = { state: "trial_running", trialEndsAt: new Date(Date.now() + (6 * 24 + 23) * 3_600_000 + 50 * 60_000).toISOString(), exportAllowed: false, resultsLeft: 24 };
const answerOf = async (bytes, fileName) => { const read = await readConstructionFile(bytes, fileName); return { access: running, kind: read.kind, document: read.document, preview: read.preview }; };
const RESULTS = { claim: await answerOf(claimBytes, "claim-08.docx"), daily: await answerOf(dailyBytes, "daily-report.docx") };
const FILES = { claim: { name: "مستخلص رقم 08 - مشروع فلل المثال - ديسمبر 2026.docx", bytes: claimBytes }, daily: { name: "daily-report.docx", bytes: dailyBytes } };
const ACCESS = { state: "none", trialEndsAt: null, exportAllowed: false };
const VIEWPORTS = [
  { width: 390, height: 844, touch: 44 }, { width: 768, height: 1024, touch: 40 },
  { width: 1440, height: 900, touch: 0 }, { width: 1920, height: 1080, touch: 0 },
];
const READ = { ar: "اقرأ الملف وأظهر النتيجة", en: "Read the file and show the result" };

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
// closed to buyers' own files (shared/storeCatalog.ts): photograph where its screen sends a visitor, the tool's lead form (tests/ui/closedToolShots.mjs)
if (!ownFileOpen("ZERO_DATA_ENTRY")) process.exit(await closedToolShots({ browser, BASE_URL, OUT_DIR, token, screen: "/zero-data-entry/try", slug: "zero-data-entry", viewports: VIEWPORTS, label: "zero-data-entry" , panel: ownFileOpen("ZDE_XML") ? "held" : "closed"}));
const report = [];
let hard = 0;
for (const language of LANGUAGES) for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: language === "ar" ? "ar-SA" : "en-US", hasTouch: vp.touch > 0, isMobile: vp.width < 500, deviceScaleFactor: 1 });
  await context.addInitScript(l => { try { window.localStorage.setItem("project-os-language", l); } catch { /* storage blocked */ } }, language);
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  let current = "claim";
  const languageFailures = [];
  // one batch request can carry several calls: answer each by its name, superjson-wrapped (plain JSON needs no meta)
  await page.route(/\/api\/trpc\/zeroDataEntry\./, route => {
    const names = new URL(route.request().url()).pathname.split("/api/trpc/")[1].split(",");
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(names.map(name => ({ result: { data: { json: name === "zeroDataEntry.preview" ? RESULTS[current] : ACCESS } } }))) });
  });
  await page.goto(`${BASE_URL}/zero-data-entry/try`, { waitUntil: "networkidle" });
  // the signed-in account keeps its own language and wins over this browser's: choose the language on the page's own switch, as a person would
  if ((await page.evaluate(() => document.documentElement.lang)) !== language) {
    const toggle = page.locator(`main button[lang=${language}]`).first();
    // a switch the person cannot reach is a failure of the page, not of this run: note it, press it anyway, and go on to the pictures
    await toggle.click({ timeout: 5_000 }).catch(async error => { languageFailures.push(`the ${language} switch could not be pressed (${String(error.message).split("\n")[0].slice(0, 80)})`); await toggle.dispatchEvent("click").catch(() => undefined); });
    await page.waitForFunction(l => document.documentElement.lang === l, language, { timeout: 10_000 }).catch(() => undefined);
  }
  await page.evaluate(() => document.fonts.ready);
  for (const state of ["empty", "received", "claim", "daily"]) {
    const importFailures = [];
    if (state === "received" || state === "daily") {
      const file = state === "daily" ? FILES.daily : FILES.claim;
      if (state === "daily") current = "daily";
      await page.locator("input[type=file]").setInputFiles({ name: file.name, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: file.bytes });
      await page.waitForTimeout(300);
      const line = (await page.locator("[data-file]").textContent()) ?? "";
      if (!line.includes(file.name)) importFailures.push(`no «file received» line naming the file (saw «${line.slice(0, 60)}»)`);
    }
    if (state === "claim" || state === "daily") {
      await page.getByRole("button", { name: READ[language] }).click({ timeout: 10_000 }).catch(() => importFailures.push(`no «${READ[language]}» button`));
      const done = page.locator("[data-result=done]");
      await done.waitFor({ timeout: 15_000 }).catch(() => importFailures.push("no done line after reading"));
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
      const buttons = [...document.querySelectorAll("main button, main a[href], main label[data-file-button]")].filter(visible).map(el => ({ el, b: el.getBoundingClientRect() }));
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
      const result = document.querySelector("[data-result]")?.textContent?.trim().slice(0, 120) ?? null;
      return { dir: document.documentElement.dir || getComputedStyle(document.body).direction, sideScroll: document.documentElement.scrollWidth - vw, offscreen, clipped, overlaps, small, result, viewport: vw };
    }, vp.touch);
    const file = path.join(OUT_DIR, `zde-${language}-${vp.width}-${state}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const failures = [...languageFailures, ...importFailures];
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
