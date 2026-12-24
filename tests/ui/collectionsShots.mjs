// D127-COLLECT (owner, 2026-12-21: «every screen fits the device it opens on», bilingual): the Collections Agent screen photographed in Arabic and
// English at 390, 768, 1440 and 1920 px wide, before an import and with a plan, against the production build and the synthetic demo administrator.
//
// The plan is the REAL output of the engine (server/domain/collections.ts) on a made-up receivables list; only the answers of collections.access and
// collections.preview are served from here, because the shared trial layer (D126-STORE) does not register this product yet and the server's gate is
// closed by design. Everything else (sign-in, page, fonts) is the real server.
//
// Hard failures (exit 1): a page that scrolls sideways, content cut off at a side edge outside a table's own scrolling frame, the wrong direction
// (right to left in Arabic, left to right in English), a control under 44px on a phone (40px on a tablet), a page error.
// Writes OUT_DIR/collections/collections-<language>-<width>-<state>.png and report.json.
//
//   . env (BASE_URL, SESSION_FILE, OUT_DIR, SHOTS_LANGUAGES=ar,en; PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM as for tests/ui/audit.mjs)
//   node --import tsx tests/ui/collectionsShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ownFileOpen } from "../../shared/storeCatalog.ts";
import { closedToolShots } from "./closedToolShots.mjs";
import { ART_132, FORECAST_ASSUMPTIONS, collectionsPlan, messageLinks, readCollectionRows } from "../../server/domain/collections.ts";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT_DIR = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "collections");
const SESSION_FILE = process.env.SESSION_FILE;
if (!SESSION_FILE) throw new Error("SESSION_FILE is required");
const token = readFileSync(SESSION_FILE, "utf8").trim();
const LANGUAGES = (process.env.SHOTS_LANGUAGES ?? "ar,en").split(",").map(s => s.trim()).filter(Boolean);
mkdirSync(OUT_DIR, { recursive: true });

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const ago = days => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
// long names on purpose: the narrowest phone must wrap them, not cut them
const ROWS = [
  ["رقم الفاتورة", "العميل", "تاريخ الاستحقاق", "المبلغ", "المدفوع", "البريد", "الجوال", "النوع", "جهة حكومية", "تاريخ التقديم"],
  ["INV-2026-0417", "شركة المثال للتجارة والمقاولات العامة المحدودة", ago(48), "125000", "25000", "ap@client.example.test", "0500000001", "فاتورة", "", ""],
  ["INV-2026-0433", "شركة المثال للتجارة والمقاولات العامة المحدودة", ago(12), "38500.75", "0", "ap@client.example.test", "0500000001", "", "", ""],
  ["INV-2026-0450", "Example Builders International Holding", ago(75), "9800", "0", "finance@builders.example.test", "", "", "", ""],
  ["INV-2026-0461", "مؤسسة بلا تواصل", ago(5), "4200", "0", "", "", "", "", ""],
  ["INV-2026-0470", "Example Retail", ago(-2), "15000", "0", "", "0500000003", "", "", ""],
  ["مستخلص 6", "وزارة المثال", ago(20), "640000", "0", "", "", "مستخلص", "نعم", ago(40)],
];
const items = readCollectionRows(ROWS, { today }).items;
const plan = collectionsPlan(items, [], { today, sender: "شركة المثال" });
const PREVIEW = { access: { state: "trial_running", trialEndsAt: new Date(Date.now() + 30 * 60_000).toISOString(), exportAllowed: false },
  import: { imported: items.length, skipped: [], files: [{ name: "receivables.xlsx", kind: "sheet", imported: items.length, skipped: 0, headerRow: 1 }] },
  plan: { ...plan, drafts: plan.drafts.map(d => ({ ...d, links: messageLinks(d) })), art132: ART_132, assumptions: FORECAST_ASSUMPTIONS } };
const ACCESS = { state: "none", trialEndsAt: null, exportAllowed: false };
const VIEWPORTS = [
  { width: 390, height: 844, touch: 44 }, { width: 768, height: 1024, touch: 40 },
  { width: 1440, height: 900, touch: 0 }, { width: 1920, height: 1080, touch: 0 },
];
const START = { ar: "ابدأ الوكيل", en: "Start the agent" };
const BOARD = { ar: "اليوم،", en: "Today," };

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
// closed to buyers' own files (shared/storeCatalog.ts): photograph where its screen sends a visitor, the tool's lead form (tests/ui/closedToolShots.mjs)
if (!ownFileOpen("COLLECTIONS")) process.exit(await closedToolShots({ browser, BASE_URL, OUT_DIR, token, screen: "/collections/try", slug: "collections", viewports: VIEWPORTS, label: "collections" }));
const report = [];
let hard = 0;
// the account's own language before this script touches the switch: the switch saves to the account, so it is put back at the end and the steps
// after this one (the route sweep in Arabic) see the account as it was
let accountLanguage = null;
for (const language of LANGUAGES) for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: language === "ar" ? "ar-SA" : "en-US", hasTouch: vp.touch > 0, isMobile: vp.width < 500, deviceScaleFactor: 1 });
  await context.addInitScript(l => { try { window.localStorage.setItem("project-os-language", l); } catch { /* storage blocked */ } }, language);
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  // one batch request can carry several calls: answer each by its name, superjson-wrapped (plain JSON needs no meta)
  await page.route(/\/api\/trpc\/collections\./, route => {
    const names = new URL(route.request().url()).pathname.split("/api/trpc/")[1].split(",");
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(names.map(name => ({ result: { data: { json: name === "collections.preview" ? PREVIEW : ACCESS } } }))) });
  });
  await page.goto(`${BASE_URL}/collections/try`, { waitUntil: "networkidle" });
  // the signed-in account keeps its own language and wins over this browser's: choose the language on the page's own switch, as a person would
  const shown = await page.evaluate(() => document.documentElement.lang);
  accountLanguage ??= shown;
  if (shown !== language) {
    await page.locator(`main button[lang=${language}]`).first().click();
    await page.waitForFunction(l => document.documentElement.lang === l, language, { timeout: 10_000 }).catch(() => undefined);
  }
  await page.evaluate(() => document.fonts.ready);
  for (const state of ["empty", "plan"]) {
    if (state === "plan") {
      await page.getByRole("radio").nth(1).click();
      await page.locator("textarea").fill("x\ty\n1\t2");
      await page.getByRole("button", { name: START[language] }).click();
      await page.getByText(BOARD[language]).first().waitFor({ timeout: 15_000 });
      // open every folded part so the photo and the checks see all of it
      await page.evaluate(() => document.querySelectorAll("main details").forEach(d => { d.open = true; }));
    }
    await page.waitForTimeout(400);
    const facts = await page.evaluate(touch => {
      const vw = document.documentElement.clientWidth;
      const insideScroller = el => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; return false; };
      const visible = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const offscreen = [...document.querySelectorAll("main *")].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.left < -1 || b.right > vw + 1) && getComputedStyle(el).position !== "fixed" && !insideScroller(el); })
        .slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
      const clipped = [...document.querySelectorAll("main *")].filter(el => { const s = getComputedStyle(el); return visible(el) && /(hidden|clip)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== "ellipsis" && !insideScroller(el) && !el.closest("[data-ageing],[data-forecast]"); })
        .slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
      const targets = [...document.querySelectorAll("main button, main a[href], header button, header a[href], main label[data-file-button]")].filter(visible).filter(el => el.getAttribute("aria-hidden") !== "true");
      const small = touch ? targets.filter(el => el.getBoundingClientRect().height < touch).map(el => `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}» ${Math.round(el.getBoundingClientRect().height)}px`).slice(0, 6) : [];
      return { dir: document.documentElement.dir || getComputedStyle(document.body).direction, sideScroll: document.documentElement.scrollWidth - vw, offscreen, clipped, small, viewport: vw };
    }, vp.touch);
    const file = path.join(OUT_DIR, `collections-${language}-${vp.width}-${state}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const failures = [];
    const want = language === "en" ? "ltr" : "rtl";
    if ((facts.dir || "ltr") !== want) failures.push(`direction ${facts.dir}, expected ${want}`);
    if (facts.sideScroll > 1) failures.push(`page scrolls sideways by ${facts.sideScroll}px`);
    if (facts.offscreen.length) failures.push(`cut off at a side edge: ${facts.offscreen.join("; ")}`);
    if (facts.clipped.length) failures.push(`text clipped by its box: ${facts.clipped.join("; ")}`);
    if (facts.small.length) failures.push(`controls under ${vp.touch}px: ${facts.small.join("; ")}`);
    if (errors.length) failures.push(`page errors: ${errors.join("; ")}`);
    hard += failures.length;
    report.push({ language, width: vp.width, state, file: path.basename(file), ...facts, failures });
    console.log(`${failures.length ? "FAIL" : "ok  "} ${language} ${vp.width}px ${state}${failures.length ? " | " + failures.join(" | ") : ""}`);
  }
  await context.close();
}
if (accountLanguage) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
  const page = await context.newPage();
  await page.route(/\/api\/trpc\/collections\./, route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ result: { data: { json: ACCESS } } }]) }));
  await page.goto(`${BASE_URL}/collections/try`, { waitUntil: "networkidle" });
  if ((await page.evaluate(() => document.documentElement.lang)) !== accountLanguage) {
    await page.locator(`main button[lang=${accountLanguage}]`).first().click();
    await page.waitForFunction(l => document.documentElement.lang === l, accountLanguage, { timeout: 10_000 }).catch(() => undefined);
    await page.waitForLoadState("networkidle");
  }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify({ languages: LANGUAGES, widths: VIEWPORTS.map(v => v.width), hard, shots: report }, null, 2));
process.exit(hard ? 1 : 0);
