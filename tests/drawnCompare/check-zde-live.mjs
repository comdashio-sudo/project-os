// One read-only check of the LIVE Zero Data Entry e-invoice checker, as a visitor with no account sees it on a phone (coordinator 2026-12-26, after #1037):
//   - the product page's press opens /zero-data-entry/xml, not a sign-in;
//   - the made-up try-out month opens in the visitor's browser and gives 30 fine, 4 to send back, 1 question and 1,469.23 riyals of VAT at stake;
//   - its two QR receipts (the PNG through the canvas, the JPEG through pdf.js) are read and listed as «رمز QR فقط»;
//   - while it is checked, nothing leaves the page but GETs of the site's own files, the visitor counter's events (a button name and the page's path) and
//     the page-speed numbers (three numbers and the route), and no request holds a file's name or anything from inside it.
// Nothing is typed, uploaded, submitted or signed in: a plain visit and two presses. No secret.
//
//   PLAYWRIGHT_MODULE_DIR=<a playwright install> node scripts/check-zde-live.mjs [base=https://dashio.tasleemsa.com]
//
// Exits 1 if any check fails. Same Playwright install as .github/workflows/store-speed.yml.
import { appendFileSync } from "node:fs";
import { createRequire } from "node:module";

const base = (process.argv[2] ?? "https://dashio.tasleemsa.com").replace(/\/+$/, "");
const origin = new URL(base).origin;
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/");
const { chromium } = require("playwright");

const lines = []; let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; const line = `${ok ? "ok  " : "FAIL"} ${name}${ok || detail === undefined ? "" : ` — ${JSON.stringify(detail).slice(0, 600)}`}`; lines.push(line); console.log(line); };

// the try-out month's own file names and sellers (server/fixtures/zatca/sample-month.json): none may appear in any request the page makes
const FILE_WORDS = /إيصال مطعم|إيصال وقود|صورة فاتورة الصيانة|عرض سعر مدار|AF-11\d\d|MD-11\d\d|PD94bWwg|%3C%3Fxml|<\?xml|Invoice/;
const speedOnly = (method, path, body) => {
  if (method !== "POST" || path !== "/api/trpc/diagnostics.webVitals") return false;
  try { const { json } = JSON.parse(body); return Object.keys(json).every(k => ["route", "lcp", "inp", "cls", "navigation"].includes(k)) && ["lcp", "inp", "cls"].every(k => json[k] === undefined || typeof json[k] === "number"); } catch { return false; }
};
const counterOnly = (method, path, body) => method === "POST" && path.startsWith("/_vercel/insights/") && !FILE_WORDS.test(body);

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, locale: "ar-SA" });
  const page = await context.newPage(); page.setDefaultTimeout(30_000);
  const errors = []; page.on("pageerror", e => errors.push(String(e.message).slice(0, 160)));
  const out = []; let watching = false;
  page.on("request", r => {
    if (!watching) return;
    const url = new URL(r.url()); const body = r.postData() ?? "";
    if (FILE_WORDS.test(decodeURIComponent(r.url()) + body)) out.push(`file in ${r.method()} ${url.pathname}`);
    if (url.origin !== origin) out.push(`${r.method()} ${url.origin}${url.pathname}`);
    else if (r.method() !== "GET" && !speedOnly(r.method(), url.pathname, body) && !counterOnly(r.method(), url.pathname, body)) out.push(`${r.method()} ${url.pathname}`);
  });

  await page.goto(`${base}/products/zero-data-entry`, { waitUntil: "domcontentloaded" });
  check("a visitor with no account (a fresh browser, no session cookie)", !(await context.cookies()).some(c => c.name === "app_session_id"));
  // the store page drawn at build time (#store-first-paint) covers the live one until the live page has drawn itself, and a press on it does nothing
  // (live run 2026-12-26 08:12, store-speed on test/early-input: the press waited 30 s on the product page). Press once the live page is there.
  const drawnGone = await page.waitForSelector("#store-first-paint", { state: "detached", timeout: 45_000 }).then(() => true, () => false);
  check("the live product page took over from the drawn copy", drawnGone);
  await page.locator('[data-cta="try-tool"]').first().click().catch(() => undefined);
  await page.waitForURL(/\/zero-data-entry\/xml$|\/login/, { timeout: 30_000 }).catch(() => undefined);
  check("the product page's press opens the e-invoice checker, with no sign-in", /\/zero-data-entry\/xml$/.test(page.url()), page.url());
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForSelector("[data-cta=zx-sample]", { timeout: 45_000 }).catch(() => undefined); // the checker's own code loads after the page
  const firstScreen = await page.evaluate(() => [document.querySelector("[data-cta=zx-sample]"), document.querySelector("[data-cta=zx-own] button")].map(e => (e ? Math.round(e.getBoundingClientRect().bottom) : null)));
  check("the first screen has both ways in: the visitor's own files and the try-out month", firstScreen.every(b => b !== null && b <= 844), firstScreen);
  check("the page says the check runs on the device and the files never leave it", /لا تغادر ملفاتك جهازك/.test(await page.locator("[data-takes]").innerText().catch(() => "")));

  watching = true;
  const pressed = await page.locator('[data-cta="zx-sample"]').click({ timeout: 30_000 }).then(() => true, () => false);
  check("the try-out month's button can be pressed", pressed);
  await page.waitForSelector("[data-counts]", { timeout: 60_000 }).catch(() => undefined);
  const got = await page.evaluate(() => ({
    figs: Object.fromEntries([...document.querySelectorAll("[data-figures] > div")].map(d => [d.getAttribute("data-fig"), d.querySelector("b")?.textContent?.trim()])),
    stake: document.querySelector("[data-stake]")?.textContent ?? "",
    line: document.querySelector("[data-counts-line]")?.textContent ?? "",
    qr: [...document.querySelectorAll("[data-missing-file]")].filter(e => /رمز QR فقط/.test(e.querySelector(".zx-state")?.textContent ?? "")).map(e => e.getAttribute("data-missing-file")),
  }));
  check("the try-out month gives 30 fine, 4 to send back, 1 question", got.figs.fine === "30" && got.figs.back === "4" && got.figs.ask === "1", got.figs);
  check("the VAT at stake is 1,469.23 riyals", /1,469\.23/.test(got.stake), got.stake);
  check("36 checked by the rules, 2 with a QR code only, 1 with no data, 1 picture not read", /36 فُحصت/.test(got.line) && /2 لها رمز فقط/.test(got.line) && /1 لا بيانات/.test(got.line) && /1 صورة لم نقرأ رمزها/.test(got.line), got.line);
  check("both QR receipts are read: the PNG and the JPEG", got.qr.length === 2 && got.qr.some(n => /\.png$/i.test(n ?? "")) && got.qr.some(n => /\.jpe?g$/i.test(n ?? "")), got.qr);
  // the page-speed numbers leave when the page is hidden: open a blank page so that they would, and watch them too
  await page.goto("about:blank").catch(() => undefined); await new Promise(resolve => setTimeout(resolve, 1500));
  watching = false;
  check("nothing left the page but its own files, the counter's button name and the page-speed numbers; no request held a file", out.length === 0, out);
  check("no page error", errors.length === 0, errors);
} finally {
  await browser.close();
}
const summary = [`## Live Zero Data Entry check (${base}, 390 px, no account)`, ...lines.map(l => `- ${l.startsWith("ok") ? "✅" : "❌"} ${l.slice(5)}`), `${lines.length - failed} of ${lines.length} checks passed`].join("\n");
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
console.log(`${lines.length - failed} of ${lines.length} checks passed`);
process.exit(failed ? 1 : 0);
