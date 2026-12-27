// Owner 2026-12-26 («DASHIO AI Sales Agent»): the store's automatic sales assistant walked and photographed against the production build at 360 and 1440 px in
// Arabic, English and Urdu: the first question before and after the app starts, two questions to a priced service, its order form filled in, a request typed in the visitor's own
// words, a closed service, and a request we have no service for. No order leaves the browser: the answer to it is written here.
// Hard failures (exit 1): a page error, sideways scroll, Arabic on the English page, text under 12 px, a button under 44 px on a phone, an order without the answers.
//   BASE_URL, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM   node tests/ui/assistantShots.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "assistant");
mkdirSync(OUT, { recursive: true });
const report = [];
let hard = 0;
const fail = (where, what) => { hard += 1; report.push({ where, fail: what }); console.error(`FAIL ${where}: ${what}`); };
const SAY = {
  ar: { own: "أبي أحد يفرغ لي 80 فاتورة pdf في اكسل", none: "أحتاج مصمم شعار لمحلي", soon: "فيديو إعلاني لمطعمي", discount: "فيه خصم؟", branches: "إغلاق الفروع كل ليلة", check: "بناء جدول زمني بريمافيرا" },
  en: { own: "I have 80 PDF invoices to put in Excel", none: "I need a logo for my shop", soon: "an ad video for my restaurant", discount: "any discount?", branches: "branch closing every night", check: "build a Primavera project schedule" },
  ur: { own: "80 انوائس PDF کو Excel میں چاہییں", none: "مجھے دکان کا لوگو چاہیے", soon: "AI ads video", discount: "discount?", branches: "branch closing", check: "Primavera P6 schedule" },
};

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
for (const lang of ["ar", "en", "ur"]) for (const width of [360, 1440]) {
  const phone = width < 500;
  const context = await browser.newContext({ viewport: { width, height: phone ? 780 : 900 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "reduce" });
  await context.addInitScript(language => { try { window.localStorage.setItem("project-os-language", language); } catch { /* blocked */ } }, lang);
  const orders = [];
  await context.route(/storeCommerce\.lead\b/, route => { orders.push(route.request().postDataJSON()); return route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: { received: true, ref: "D-261226-K7QX", mailed: true } } } }]) }); });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  const at = name => `${lang} ${width} ${name}`;
  const settle = async () => { await page.waitForLoadState("networkidle").catch(() => undefined); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); };
  const open = async (url = "/assistant") => { errors.length = 0; await page.goto(`${BASE_URL}${url}`, { waitUntil: "domcontentloaded" }); await settle(); await page.waitForSelector("#root .sa-talk", { timeout: 15000 }); };
  const still = "/* the sticky bar would lie across a whole-page picture */ .sl-top{position:static!important}";
  const look = async (name, whole = true) => {
    const facts = await page.evaluate(() => {
      const shown = el => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
      const page = [...document.querySelectorAll("#root .sv-page *")].filter(shown);
      const texts = page.filter(el => !el.closest("svg, .sl-lead-trap") && [...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()));
      return {
        titles: document.querySelectorAll("#root h1").length, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, height: document.documentElement.scrollHeight,
        small: texts.filter(el => parseFloat(getComputedStyle(el).fontSize) < 12).map(el => el.textContent.trim().slice(0, 40)),
        low: page.filter(el => el.matches(".sa-page button, .sa-page a.sa-chip, .sa-page a.sl-btn")).filter(el => el.getBoundingClientRect().height < 43.5).map(el => `${el.textContent.trim().slice(0, 30)} ${Math.round(el.getBoundingClientRect().height)}`),
        arabic: texts.filter(el => !el.closest(".sl-top, [lang=ar]") && /[\u0600-\u06FF]/.test([...el.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join(""))).map(el => el.textContent.trim().slice(0, 40)),
      };
    });
    if (facts.titles !== 1) fail(at(name), `${facts.titles} titles`);
    if (facts.wide > 1) fail(at(name), `scrolls sideways by ${facts.wide}`);
    if (facts.small.length) fail(at(name), `text under 12 px: ${facts.small.slice(0, 4).join(" | ")}`);
    if (phone && facts.low.length) fail(at(name), `under 44 px: ${facts.low.slice(0, 5).join(" | ")}`);
    if (lang === "en" && facts.arabic.length) fail(at(name), `Arabic on the English page: ${facts.arabic.slice(0, 5).join(" | ")}`);
    if (errors.length) fail(at(name), errors.join(" | "));
    report.push({ where: at(name), height: facts.height });
    await page.screenshot({ path: path.join(OUT, `${lang}-${width}-${name}.png`), fullPage: whole, ...(whole ? { style: still } : {}) });
  };
  const write = async words => { await page.locator(".sa-box input").fill(words); await page.locator('[data-cta="assistant-send"]').click(); await page.waitForTimeout(250); };
  const near = async () => { const first = page.locator("#root [data-near] [data-choice]"); if (await first.count()) { await first.first().click(); await page.waitForTimeout(250); } };
  const tapOn = async () => { for (let n = 0; n < 5 && !(await page.locator("[data-result]").count()); n++) { await page.locator("#root .sa-chips [data-choice]").first().click(); await page.waitForTimeout(250); } };
  const says = async (name, state) => { const got = await page.locator("[data-result]").getAttribute("data-result", { timeout: 3000 }).catch(() => null); if (got !== state) fail(at(name), `result «${got}», expected «${state}»`); };

  await open(); await look("1-first", false);
  await page.locator('#root [data-choice="docs"]').click(); await page.waitForTimeout(300); await look("2-size", false);
  await tapOn(); await says("3-result", "order");
  const seen = await page.evaluate(() => ["[data-price]", '[data-cta="assistant-order"]'].map(which => { const r = document.querySelector(which)?.getBoundingClientRect(); return r ? r.top >= (document.querySelector(".sl-top")?.getBoundingClientRect().bottom ?? 0) - 1 && r.bottom <= innerHeight : false; }));
  if (seen.includes(false)) fail(at("3-result"), `the price and the order button are not both on the first screen of the result: ${seen}`);
  await page.screenshot({ path: path.join(OUT, `${lang}-${width}-3-screen.png`) }); await look("3-result"); 
  await page.locator('[data-cta="assistant-order"]').click(); await settle(); await look("4-order");
  await open(); await write(SAY[lang].discount); await write(SAY[lang].own); await look("5-own-words", false); await near(); await tapOn(); await says("6-own-order", "order");
  if ((await page.locator("[data-result]").getAttribute("data-item")) !== "DOCS_TO_EXCEL") fail(at("5-eighty"), "80 invoices were not offered the 500-row package");
  await page.screenshot({ path: path.join(OUT, `${lang}-${width}-5-eighty-one-layout.png`) });
  await page.locator('[data-cta="assistant-order"]').click(); await settle();
  const form = page.locator('.sa-order form');
  await form.locator("input[autocomplete=name]").fill("اختبار داشيو"); // the number stays empty: it is optional
  await form.locator("input[type=email]").fill("buyer@example.com");
  await form.locator("button[type=submit]").click(); await settle(); await look("6-sent");
  const sent = JSON.stringify(orders.at(-1) ?? null);
  if (!sent.includes(SAY[lang].own)) fail(at("6-sent"), `the order does not carry what they wrote: ${sent.slice(0, 200)}`);
  if (!(await page.locator("[data-lead-ref]").textContent().catch(() => ""))?.includes("D-261226-K7QX")) fail(at("6-sent"), "no request number on the screen");
  await open(); await write(SAY[lang].soon); await near(); if (await page.locator("[data-result]").count()) { await says("7-soon", "soon"); await look("7-soon"); }
  await open(); await write(SAY[lang].none); await page.locator('[data-choice="as-written"]').click(); await page.waitForTimeout(300); await says("8-custom", "custom"); await look("8-custom");
  await open(); await write(SAY[lang].own); await near(); await page.locator('[data-choice="500"]').click(); await page.locator('[data-choice="shapes"]').click(); await page.waitForTimeout(300); await says("5-eighty-suppliers", "custom"); await look("5-eighty-suppliers");
  // the free sample beside a result (until January 4, 2027), its form without a price, branch closing under its own name, and a service in its final check
  await open(); await write(SAY[lang].own); await near(); await tapOn();
  if (await page.locator('[data-cta="assistant-free-sample"]').count()) {
    await page.locator('[data-cta="assistant-free-sample"]').click(); await settle(); await look("12-free-sample");
    if (!(await page.locator("[data-sample-terms]").count()) || (await page.locator('.sa-order [data-speed]').count())) fail(at("12-free-sample"), "the sample's form has no conditions, or still has a price");
  } else if (Date.now() < Date.parse("2027-01-04T21:00:00Z")) fail(at("12-free-sample"), "no free sample beside 80 invoices of one layout");
  await open(); await write(SAY[lang].branches); await near(); if (await page.locator('[data-choice="service-SMALL_AUTOMATION"]').count()) await page.locator('[data-choice="service-SMALL_AUTOMATION"]').first().click(); await tapOn(); await says("13-branches", "order"); await look("13-branches");
  if ((await page.locator('[data-cta="assistant-sample"]').getAttribute("href").catch(() => null)) !== "/services/branch-closing") fail(at("13-branches"), "no link to the branch closing page");
  await open(); await write(SAY[lang].check); await near(); await tapOn(); await look("14-final-check"); if (!(await page.locator("[data-under-check]").count())) fail(at("14-final-check"), "the final check is not said");
  await open("/assistant?need=dashboard"); await look("9-link", false);
  if (lang === "ar") for (const [name, url] of [["10-services", "/services"], ["11-store", "/products"]]) { await page.goto(`${BASE_URL}${url}`); await settle(); if (!(await page.locator('#root [data-cta="assistant"]').count())) fail(at(name), "no link to the assistant"); await page.screenshot({ path: path.join(OUT, `${lang}-${width}-${name}.png`) }); }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
console.log(`${report.length} looks, ${hard} failures`);
process.exit(hard ? 1 : 0);
