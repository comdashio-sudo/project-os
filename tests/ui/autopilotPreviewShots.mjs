// D126 (owner, 2026-12-21: «every screen fits the device it opens on»): the DASHIO Autopilot preview screen photographed in Arabic at 390, 768,
// 1440 and 1920 px wide, before a file and with a result, against the production build and the synthetic demo administrator.
//
// The result is the REAL output of the preview (autopilot/google-workspace/src/preview.mjs runs the built Code.gs on the synthetic daily report
// whose total is written as 22 while its rows add up to 20); only the answer of autopilot.preview is served from here, because the shared trial
// layer (D126-STORE) is not registered yet and the server's gate is closed by design. Everything else (sign-in, page, fonts) is the real server.
//
// Hard failures (exit 1): a page that scrolls sideways, content cut off at a side edge outside a table's own scrolling frame, a page that is not
// right to left, a control under 44px on a phone (40px on a tablet), a page error. Writes OUT_DIR/autopilot-preview-<width>-<state>.png and report.json.
//
//   . env (BASE_URL, SESSION_FILE, OUT_DIR; PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM as for tests/ui/audit.mjs)
//   node tests/ui/autopilotPreviewShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ownFileOpen } from "../../shared/storeCatalog.ts";
import { closedToolShots } from "./closedToolShots.mjs";
import * as E from "../../autopilot/google-workspace/src/engine.js";
import { previewAutopilotFile } from "../../autopilot/google-workspace/src/preview.mjs";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT_DIR = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "autopilot-preview");
const SESSION_FILE = process.env.SESSION_FILE;
if (!SESSION_FILE) throw new Error("SESSION_FILE is required");
const token = readFileSync(SESSION_FILE, "utf8").trim();
mkdirSync(OUT_DIR, { recursive: true });

const SAMPLE = E.sampleDailyReport("ar");
const PREVIEW = previewAutopilotFile({ fileName: "daily-report-045-synthetic.docx", bytes: SAMPLE });
const VIEWPORTS = [
  // the smallest finger target: 44px on a phone (as tests/ui/audit.mjs); 40px from 768px, the design system's size from md (Button md:min-h-10)
  { width: 390, height: 844, touch: 44 }, { width: 768, height: 1024, touch: 40 },
  { width: 1440, height: 900, touch: 0 }, { width: 1920, height: 1080, touch: 0 },
];

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
// closed to buyers' own files (shared/storeCatalog.ts): photograph where its screen sends a visitor, the tool's lead form (tests/ui/closedToolShots.mjs)
if (!ownFileOpen("AUTOPILOT")) process.exit(await closedToolShots({ browser, BASE_URL, OUT_DIR, token, screen: "/autopilot/preview", slug: "autopilot", viewports: VIEWPORTS, label: "autopilot" }));
const report = [];
let hard = 0;
for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "ar-SA", hasTouch: vp.touch > 0, isMobile: vp.width < 500, deviceScaleFactor: 1 });
  await context.addInitScript(() => { try { window.localStorage.setItem("project-os-language", "ar"); } catch { /* storage blocked */ } });
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  // the batch link sends mutations as ?batch=1 and expects one answer per call, superjson-wrapped (plain JSON needs no meta)
  await page.route(/\/api\/trpc\/autopilot\.preview/, route => route.fulfill({ status: 200, contentType: "application/json",
    body: JSON.stringify([{ result: { data: { json: { preview: PREVIEW, trial: { state: "active", endsAt: new Date(Date.now() + 30 * 60_000).toISOString() } } } } }]) }));
  await page.goto(`${BASE_URL}/autopilot/preview`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  for (const state of ["empty", "result"]) {
    if (state === "result") {
      await page.setInputFiles('input[type="file"]', { name: "daily-report-045-synthetic.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from(SAMPLE) });
      await page.getByRole("button", { name: "اعرض المعاينة" }).click();
      await page.getByText("مسودة الرد على المرسل").first().waitFor({ timeout: 15_000 });
    }
    await page.waitForTimeout(400);
    const facts = await page.evaluate(touch => {
      const vw = document.documentElement.clientWidth;
      const insideScroller = el => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; return false; };
      const visible = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const offscreen = [...document.querySelectorAll("main *")].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.left < -1 || b.right > vw + 1) && getComputedStyle(el).position !== "fixed" && !insideScroller(el); })
        .slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
      // text cut by its own box (overflow hidden/clip with content wider than the box), outside a table's scrolling frame; truncate on a file name is meant
      const clipped = [...document.querySelectorAll("main *")].filter(el => { const s = getComputedStyle(el); return visible(el) && /(hidden|clip)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== "ellipsis" && !insideScroller(el) && el.children.length === 0; })
        .slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
      const targets = [...document.querySelectorAll("main button, main a[href], header button, header a[href], main label[data-file-button]")].filter(visible).filter(el => el.getAttribute("aria-hidden") !== "true");
      const small = touch ? targets.filter(el => el.getBoundingClientRect().height < touch).map(el => `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}» ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`) : [];
      const tables = [...document.querySelectorAll("[data-table-scroll]")].map(el => el.getAttribute("data-table-scroll"));
      const content = document.querySelector("[data-page-content]")?.getBoundingClientRect();
      return { dir: document.documentElement.dir || getComputedStyle(document.body).direction, sideScroll: document.documentElement.scrollWidth - vw, offscreen, clipped, small, tables, contentWidth: content ? Math.round(content.width) : null, viewport: vw };
    }, vp.touch);
    const file = path.join(OUT_DIR, `autopilot-preview-${vp.width}-${state}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const failures = [];
    if (facts.dir !== "rtl") failures.push(`direction ${facts.dir}`);
    if (facts.sideScroll > 1) failures.push(`page scrolls sideways by ${facts.sideScroll}px`);
    if (facts.offscreen.length) failures.push(`cut off at a side edge: ${facts.offscreen.join("; ")}`);
    if (facts.clipped.length) failures.push(`text clipped by its box: ${facts.clipped.join("; ")}`);
    if (facts.small.length) failures.push(`controls under ${vp.touch}px: ${facts.small.join("; ")}`);
    if (errors.length) failures.push(`page errors: ${errors.join("; ")}`);
    hard += failures.length;
    report.push({ width: vp.width, state, file: path.basename(file), ...facts, failures });
    console.log(`${failures.length ? "FAIL" : "ok  "} ${vp.width}px ${state}: content ${facts.contentWidth}px of ${facts.viewport}px, tables ${facts.tables.join(",") || "-"}${failures.length ? " | " + failures.join(" | ") : ""}`);
  }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify({ widths: VIEWPORTS.map(v => v.width), hard, shots: report }, null, 2));
process.exit(hard ? 1 : 0);
