// Owner 2026-12-24 («علي بكل المنتجات اللذي رشحها تكون بالمتجر»): the store with his thirty products, photographed against the production build at 360 and
// 1440 px in Arabic and English: the page's top, the whole list, one offer page per section, and the open try-out each product leads to.
// Hard failures (exit 1): fewer or more than thirty products, a line that opens no page, a page that scrolls sideways, a page error, a bar of sections cut at the screen's
// edge, Arabic left on an English page, an offer page with no
// picture or no title, a «try it» that opens nothing, a way to pay for a product that is closed to the buyer's own data, and an opening that does not fill the
// width (seen at 1440 px on 2026-12-24: the window squeezed into half of it).
//   BASE_URL, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM   node tests/ui/catalogShots.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "catalog");
mkdirSync(OUT, { recursive: true });
const PICTURED = ["instant-dashboard", "profit-lens", "shift-planner", "support-agent", "life-budget", "invest", "tsl-docs", "english-coach", "property-simulator", "interview-simulator"];
const report = [];
let hard = 0;
const fail = (where, what) => { hard += 1; report.push({ where, fail: what }); console.error(`FAIL ${where}: ${what}`); };

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
for (const lang of ["ar", "en"]) for (const width of [360, 1440]) {
  const phone = width < 500;
  const context = await browser.newContext({ viewport: { width, height: phone ? 780 : 900 }, locale: lang === "ar" ? "ar-SA" : "en-GB", isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "reduce" });
  await context.addInitScript(language => { try { window.localStorage.setItem("project-os-language", language); } catch { /* blocked */ } }, lang);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  const at = name => `${lang} ${width} ${name}`;
  const settle = async () => { await page.waitForLoadState("networkidle").catch(() => undefined); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); };
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const shot = (name, options = {}) => page.screenshot({ path: path.join(OUT, `${lang}-${width}-${name}.png`), ...options });

  await page.goto(`${BASE_URL}/products`, { waitUntil: "domcontentloaded" }); await settle();
  await shot("01-top");
  if (await wide() > 1) fail(at("store"), `scrolls sideways by ${await wide()}`);
  const window_ = await page.locator("#store-window").evaluate(el => el.getBoundingClientRect().width / Math.min(1320, document.documentElement.clientWidth - 32));
  if (window_ < 0.9) fail(at("store"), `the opening window fills ${Math.round(window_ * 100)}% of the width`);
  // the sticky header and the phone's bar would be drawn across the tall pictures of single sections
  const bars = await page.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}.sl-mbar{display:none!important}" });
  const lines = await page.locator("[data-catalog-item]").evaluateAll(all => all.map(line => ({ id: line.dataset.catalogItem, href: line.getAttribute("href"), state: line.dataset.state, text: line.textContent })));
  if (lines.length !== 30) fail(at("store"), `${lines.length} products on the list, not 30`);
  await page.locator("[data-section=needs]").screenshot({ path: path.join(OUT, `${lang}-${width}-02-sections.png`) });
  await page.locator("[data-section=catalog]").screenshot({ path: path.join(OUT, `${lang}-${width}-03-list.png`) });
  await bars.evaluate(el => el.remove());
  report.push({ where: at("store"), states: lines.map(line => `${line.id}:${line.state}`).join(" "), errors: [...errors] });

  for (const [index, line] of lines.entries()) {
    const slug = line.href.split("/").pop();
    errors.length = 0;
    await page.goto(`${BASE_URL}${line.href}`, { waitUntil: "domcontentloaded" }); await settle();
    const facts = await page.evaluate(() => ({
      title: document.querySelector("h1")?.textContent?.trim() ?? "", picture: Boolean(document.querySelector('[data-section="offer-hero"] figure')), closed: Boolean(document.querySelector('[data-own-file="closed"]')),
      price: Boolean(document.querySelector('[data-price="live"]')), pay: Boolean(document.querySelector("#buy, [data-payment], [data-cta=subscribe]")), alert: document.querySelector("[role=alert]")?.textContent ?? null, tryIt: Boolean(document.querySelector("[data-cta=try-tool]")),
      barOut: [...(document.querySelector(".sl-nav-in")?.children ?? [])].map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && (r.left < -1 || r.right > document.documentElement.clientWidth + 1)).length,
      arabicBlocks: [...document.querySelectorAll("main h1, main h2, main p, main li, main dd")].filter(el => /[\u0600-\u06FF]{3,}/.test(el.textContent ?? "")).length,
    }));
    if (!facts.title || !facts.picture || facts.alert) fail(at(slug), `title «${facts.title}», picture ${facts.picture}, alert ${facts.alert}`);
    if (await wide() > 1) fail(at(slug), `scrolls sideways by ${await wide()}`);
    if (facts.closed && facts.pay) fail(at(slug), `closed to the buyer's own data but shows a way to pay`);
    if (facts.barOut) fail(at(slug), "the bar of sections runs off the screen");
    if (lang === "en" && facts.arabicBlocks) fail(at(slug), `${facts.arabicBlocks} blocks of Arabic text on the English page`);
    if (errors.length) fail(at(slug), errors.join(" | "));
    if (PICTURED.includes(slug)) { await shot(`${10 + PICTURED.indexOf(slug)}-${slug}`); await shot(`${10 + PICTURED.indexOf(slug)}-${slug}-full`, { fullPage: true }); }
    if (facts.tryIt) {
      await page.locator("[data-cta=try-tool]").first().click();
      await page.waitForURL(url => url.pathname.startsWith("/tools/"), { timeout: 15_000 }).catch(() => undefined); await settle();
      if (!new URL(page.url()).pathname.startsWith("/tools/")) fail(at(slug), `«try it» led to ${page.url()}`);
      else if (await wide() > 1) fail(at(`${slug} try-out`), `scrolls sideways by ${await wide()}`);
      if (errors.length) fail(at(`${slug} try-out`), errors.join(" | "));
    }
    report.push({ where: at(slug), index, ...facts });
  }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ hard, report }, null, 1));
console.log(`catalog: ${report.length} records, ${hard} hard failures`);
process.exit(hard ? 1 : 0);
