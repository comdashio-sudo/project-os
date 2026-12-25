// The collections agent (client/public/tools/collections) at 390, 768, 1440 and 1920 px in Arabic and English, against the production build: the ready
// example, then a made-up receivables file read, asked about, confirmed and shown as the day's list. The page is opened the way the site's build opens it
// (scripts/build-vercel.mjs), because `pnpm build` leaves it closed as committed. Nothing is sent: the trial's two calls are answered from here.
//
// Hard failures (exit 1): a page that scrolls sideways, the wrong language or direction, a control under 44px on a phone (40px on a tablet), a page error,
// no figure on the example, or a file whose total is not the one worked out by hand.
// Writes OUT_DIR/collections/collections-<language>-<width>-<state>.png and report.json.
//
//   . env (BASE_URL, OUT_DIR, SHOTS_LANGUAGES=ar,en; PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM as for tests/ui/audit.mjs)
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT_DIR = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "collections");
const LANGUAGES = (process.env.SHOTS_LANGUAGES ?? "ar,en").split(",").map(s => s.trim()).filter(Boolean);
mkdirSync(OUT_DIR, { recursive: true });

// two customers of one name, long names, and dates that are always late: 125,000 - 25,000 + 38,500.75 + 9,800 = 148,300.75
const FILE = ["Customer Code,Customer,Invoice No,Due Date,Amount,Paid", "C-01,شركة المثال للتجارة والمقاولات العامة المحدودة,INV-0417,2026-09-14,125000,25000",
  "C-02,Example Builders International Holding,INV-0433,2026-10-20,38500.75,0", "C-03,Example Builders International Holding,INV-0450,2026-08-25,9800,0"].join("\n");
const TOTAL = "148,300.75";
const NEXT = FILE.replace("C-03,Example Builders International Holding,INV-0450,2026-08-25,9800,0", ",Example Builders International Holding,INV-0450,2026-08-25,9800,9800");
const failures = [], report = [];
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM, args: ["--no-sandbox"] } : {});
for (const language of LANGUAGES) for (const width of [390, 768, 1440, 1920]) {
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 1000 }, isMobile: width < 600, hasTouch: width < 1024, timezoneId: "Asia/Riyadh" });
  const page = await context.newPage(); page.setDefaultTimeout(10_000);
  const fail = (state, detail) => { failures.push({ language, width, state, detail }); };
  page.on("pageerror", error => fail("page", String(error.message).slice(0, 200)));
  await page.route(/\/tools\/collections\/index\.html/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, "$1") }); });
  const answers = { "auth.me": { role: "user" }, "collections.access": { state: "trial_running", trialEndsAt: new Date(Date.now() + 6 * 86_400_000).toISOString(), exportAllowed: false }, "productTrials.access": { state: "trial_available", experimental: false } };
  answers["collections.start"] = answers["collections.access"];
  await page.route(/\/api\/trpc\//, route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ result: { data: { json: answers[new URL(route.request().url()).pathname.split("/").pop()] ?? null } } }) }));
  const check = async state => {
    const seen = await page.evaluate(limit => ({
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, lang: document.documentElement.lang, dir: document.documentElement.dir, text: document.querySelector("main")?.innerText ?? "",
      small: [...document.querySelectorAll("main button, main select, main input:not([type=checkbox]):not([type=radio]):not([type=file])")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < limit; }).slice(0, 4).map(e => e.outerHTML.slice(0, 90)),
    }), width < 600 ? 43.5 : width < 1024 ? 39.5 : 0);
    if (seen.sideways > 1) fail(state, `scrolls sideways by ${seen.sideways}px`);
    if (seen.lang !== language || seen.dir !== (language === "ar" ? "rtl" : "ltr")) fail(state, `lang ${seen.lang}, dir ${seen.dir}`);
    if (seen.small.length) fail(state, `small controls: ${seen.small.join(" | ")}`);
    if (/undefined|NaN|\[object/.test(seen.text)) fail(state, "an unread value on the page");
    await page.screenshot({ path: path.join(OUT_DIR, `collections-${language}-${width}-${state}.png`), fullPage: true });
    report.push({ language, width, state }); return seen.text;
  };
  try {
    await page.goto(`${BASE_URL}/tools/collections/index.html?lang=${language}`); await page.locator("main").waitFor(); await page.waitForTimeout(600);
    if (!/\d{1,3}(,\d{3})+(\.\d\d)?/.test(await check("example"))) fail("example", "no figure on the example");
    await page.getByRole("button", { name: language === "ar" ? "ابدأ بملفي" : "Start with my file" }).first().click(); await page.locator("#pick").waitFor({ state: "attached" }); await page.setInputFiles("#pick", { name: "receivables.csv", mimeType: "text/csv", buffer: Buffer.from(FILE) });
    await page.locator("#asks .ask, #yes").first().waitFor(); await check("asked");
    for (let i = 0; i < 9 && await page.locator("#asks .ask").count(); i++) {
      const apart = (await page.locator("#asks .ask").first().getAttribute("data-q")) === "apart", options = page.locator("#asks .ask").first().locator(".opts button");
      await options.nth(apart ? 1 : 0).click(); await page.waitForTimeout(80); // «the code tells customers apart» is the second answer
    }
    if (!(await check("confirm")).includes(TOTAL)) fail("confirm", `the total ${TOTAL} is not shown`);
    await page.locator("#yes").click(); await page.locator("#state").waitFor();
    const list = await check("list"); if (!list.includes(TOTAL)) fail("list", `the total ${TOTAL} is not shown`); if (!list.includes("C-02") || !list.includes("C-03")) fail("list", "the two customers of one name are not told apart");
    // the next month: C-03 has paid, on a line without its code. The row that asks what happened to its invoice says that the file has it, and where
    await page.locator("[data-view=file]").click(); await page.setInputFiles("#pick", { name: "next.csv", mimeType: "text/csv", buffer: Buffer.from(NEXT) }); await page.locator("#asks .ask, #yes").first().waitFor();
    for (let i = 0; i < 9 && await page.locator("#asks .ask").count(); i++) { await page.locator("#asks .ask").first().locator(".opts button").first().click(); await page.waitForTimeout(80); }
    await page.locator("#yes").click(); await page.locator("#changes").waitFor();
    if (!(await check("changes")).includes(language === "ar" ? "السطر 4 في ملفك" : "Line 4 in your file")) fail("changes", "a paid line without its code reads as missing from the file");
  } catch (error) { fail("walk", String(error).slice(0, 300)); }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify({ shots: report.length, failures }, null, 2));
for (const failure of failures) console.log(`FAIL ${failure.language} ${failure.width}px ${failure.state}: ${failure.detail}`);
console.log(JSON.stringify({ shots: report.length, failures: failures.length }));
process.exit(failures.length ? 1 : 0);
