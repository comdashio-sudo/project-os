// Owner 2026-12-24 («علي بكل المنتجات اللذي رشحها تكون بالمتجر»): the store with his thirty products, photographed against the production build at 360 and
// 1440 px in Arabic, English and Urdu: the page's top, the whole list, one offer page per section, and the open try-out each product leads to.
// Hard failures (exit 1): fewer than his thirty products under the front's sections, a line that opens no page, a page that scrolls sideways, a page error, a bar of sections cut at the screen's
// edge, Arabic left on an English page, English sentences on an Urdu one, an offer page with no
// picture or no title, a «try it» that opens nothing, a way to pay for a product that is closed to the buyer's own data (or words that speak of paying).
//   BASE_URL, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM   node tests/ui/catalogShots.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { STORE_ITEMS, toolSlug } from "../../shared/storeCatalog.ts";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "catalog");
mkdirSync(OUT, { recursive: true });
const PICTURED = ["feasibility-builder", "follow-up-manager", "exam-builder", "cv-studio", "instant-dashboard", "profit-lens", "shift-planner", "support-agent", "life-budget", "invest", "tsl-docs", "english-coach", "property-simulator", "interview-simulator"];
// where a «try it» may lead: the tool's own page, the e-invoice month checker, or a try-out that asks for an account first (Collections)
const OPENS = /^\/(?:tools\/|zero-data-entry\/xml|try\/|login)/;
const report = [];
let hard = 0;
const fail = (where, what) => { hard += 1; report.push({ where, fail: what }); console.error(`FAIL ${where}: ${what}`); };

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
for (const lang of ["ar", "en", "ur"]) for (const width of [360, 1440]) {
  const phone = width < 500;
  const context = await browser.newContext({ viewport: { width, height: phone ? 780 : 900 }, locale: lang === "ar" ? "ar-SA" : lang === "ur" ? "ur-PK" : "en-GB", isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "reduce" });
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
  // the front has nine sections (StoreFront.tsx): each opens its list under the tiles, and between them they hold his thirty products
  const lines = [];
  for (const tile of await page.locator("[data-category]").all()) {
    const id = await tile.getAttribute("data-category"); await tile.click(); await page.locator(`[data-open="${id}"]`).waitFor();
    if (await wide() > 1) fail(at(`section ${id}`), `scrolls sideways by ${await wide()}`);
    await page.locator(`[data-open="${id}"]`).screenshot({ path: path.join(OUT, `${lang}-${width}-02-${id}.png`) });
    // a service leads to /services; every other line is a product, whose own page is its item's (an open tool's line goes straight to the tool)
    for (const item of await page.locator(`[data-open="${id}"] [data-item]`).evaluateAll(all => all.map(line => ({ id: line.dataset.item, state: line.querySelector("[data-state]")?.dataset.state, href: new URL(line.querySelector("a").href).pathname })))) {
      if (item.href.startsWith("/services") || lines.some(line => line.id === item.id)) continue;
      const known = STORE_ITEMS.find(entry => entry.id === item.id && entry.platform === "DASHIO");
      lines.push({ ...item, href: known ? known.pagePath(lang) : `/products/${toolSlug(item.id)}` });
    }
    await tile.click();
  }
  if (lines.length < 30) fail(at("store"), `${lines.length} products under the sections, his thirty expected`);
  report.push({ where: at("store"), states: lines.map(line => `${line.id}:${line.state}`).join(" "), errors: [...errors] });

  for (const [index, line] of lines.entries()) {
    const slug = line.href.split("/").pop();
    errors.length = 0;
    await page.goto(`${BASE_URL}${line.href}`, { waitUntil: "domcontentloaded" }); await settle();
    const facts = await page.evaluate(() => ({
      title: document.querySelector("h1")?.textContent?.trim() ?? "", picture: Boolean(document.querySelector('[data-section="offer-hero"] figure')), closed: Boolean(document.querySelector('[data-own-file="closed"]')),
      price: Boolean(document.querySelector('[data-price="live"]')), pay: Boolean(document.querySelector("#buy, [data-payment], [data-cta=subscribe]")), alert: document.querySelector("[role=alert]")?.textContent ?? null, tryIt: Boolean(document.querySelector("[data-cta=try-tool]")),
      barOut: [...(document.querySelector(".sl-nav-in")?.children ?? [])].map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && (r.left < -1 || r.right > document.documentElement.clientWidth + 1)).length,
      payWords: document.querySelector("main")?.textContent?.match(/بعد الدفع|بعد الشراء|بعد الاشتراك|الدفع والتفعيل|after you (?:pay|buy)|once subscribed|Payment and activation|ادائیگی کے بعد|خریداری کے بعد|سبسکرپشن کے بعد/i)?.[0] ?? null,
      priceTitle: document.querySelector('[data-section="price"] h2')?.textContent ?? null,
      englishBlocks: [...document.querySelectorAll("main h1, main h2, main p, main li, main dt, main dd")].filter(el => /(?:[A-Za-z][a-z'’]+[ ,]+){4,}/.test(el.textContent ?? "")).map(el => el.textContent.trim().slice(0, 60)),
      arabicBlocks: [...document.querySelectorAll("main h1, main h2, main p, main li, main dd")].filter(el => /[\u0600-\u06FF]{3,}/.test(el.textContent ?? "")).length,
    }));
    if (!facts.title || !facts.picture || facts.alert) fail(at(slug), `title «${facts.title}», picture ${facts.picture}, alert ${facts.alert}`);
    if (await wide() > 1) fail(at(slug), `scrolls sideways by ${await wide()}`);
    if (facts.closed && facts.pay) fail(at(slug), `closed to the buyer's own data but shows a way to pay`);
    if (facts.closed && facts.payWords) fail(at(slug), `closed to the buyer's own data but says «${facts.payWords}»`);
    if (facts.closed && facts.priceTitle && !["السعر عند الفتح", "Price when it opens", "کھلنے پر قیمت"].includes(facts.priceTitle)) fail(at(slug), `closed, and its price is titled «${facts.priceTitle}»`);
    if (lang === "ur" && facts.englishBlocks.length) fail(at(slug), `${facts.englishBlocks.length} English texts on the Urdu page: ${facts.englishBlocks[0]}`);
    if (facts.barOut) fail(at(slug), "the bar of sections runs off the screen");
    if (lang === "en" && facts.arabicBlocks) fail(at(slug), `${facts.arabicBlocks} blocks of Arabic text on the English page`);
    if (errors.length) fail(at(slug), errors.join(" | "));
    if (PICTURED.includes(slug)) { await shot(`${10 + PICTURED.indexOf(slug)}-${slug}`); await shot(`${10 + PICTURED.indexOf(slug)}-${slug}-full`, { fullPage: true }); }
    if (facts.tryIt && lang !== "ur") {
      await page.locator("[data-cta=try-tool]").first().click();
      await page.waitForURL(url => OPENS.test(url.pathname), { timeout: 15_000 }).catch(() => undefined); await settle();
      if (!OPENS.test(new URL(page.url()).pathname)) fail(at(slug), `«try it» led to ${page.url()}`);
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
