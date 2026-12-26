// The store says one thing on every page (site check, 2026-12-25): every price with its total including VAT, one reply time, a tool that passed its check
// said to be open to try, and a link to a form that stops below the sticky header. 360 and 1440 px, Arabic, English and Urdu, on a running server.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "services");
fs.mkdirSync(OUT, { recursive: true });

const VAT = { ar: /شامل الضريبة/, en: /with VAT/i, ur: /ٹیکس سمیت/ }, BEFORE = { ar: /قبل الضريبة|قبلها/, en: /before (VAT|it)/i, ur: /ٹیکس سے پہلے|اس سے پہلے/ };
const OPEN = { ar: "مفتوح للتجربة", en: "Open to try", ur: "آزمانے کے لیے کھلا" };
let checks = 0, failed = 0;
const check = (where, ok, what) => { checks += 1; if (!ok) { failed += 1; console.error(`FAIL ${where}: ${what}`); } };

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
for (const lang of ["ar", "en", "ur"]) for (const width of [360, 1440]) {
  const phone = width < 500;
  const context = await browser.newContext({ viewport: { width, height: phone ? 780 : 900 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await context.addInitScript(value => { try { localStorage.setItem("project-os-language", value); } catch { /* no storage */ } }, lang);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const open = async url => {
    await page.goto(`${BASE_URL}${url}`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
  };
  const shot = (name, target) => (target ? target.screenshot({ path: path.join(OUT, `truth-${lang}-${width}-${name}.png`) }) : page.screenshot({ path: path.join(OUT, `truth-${lang}-${width}-${name}.png`) }));
  const texts = selector => page.locator(selector).evaluateAll(all => all.map(el => el.textContent.trim()));
  const fits = async at => check(at, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "the page scrolls sideways");
  const at = name => `${lang} ${width} ${name}`;

  await open("/products");
  check(at("store"), (await page.evaluate(() => document.documentElement.lang)) === lang, "wrong language");
  const cards = (await texts("#services .sv-from")).filter(text => /\d{2}/.test(text));
  check(at("store"), cards.length >= 8, `${cards.length} priced service cards`);
  for (const text of cards) check(at("store card"), VAT[lang].test(text) && BEFORE[lang].test(text), text);
  if (phone) { const link = page.locator("[data-cta=hero-services-phone]"); check(at("opening button"), BEFORE[lang].test(await link.textContent()), "no VAT words"); await shot("opening"); }
  for (const id of ["PROFIT_LENS", "MENU_PROFIT", "COLLECTIONS"]) check(at(id), (await page.locator(`[data-catalog-item=${id}]`).textContent()).includes(OPEN[lang]), "not said to be open to try");
  await fits(at("store"));
  await shot("services", page.locator("#services"));
  await shot("catalog", page.locator("#store-catalog"));
  await shot("close", page.locator("section.sl-trial"));

  await open("/services/ai");
  const rows = await texts(".sv-by a");
  check(at("ai"), rows.length > 0, "no priced rows");
  for (const text of rows) check(at("ai row"), VAT[lang].test(text), text);
  await fits(at("ai"));
  if (rows.length) await shot("ai", page.locator(".sv-by").first());

  await open("/for-companies");
  for (const text of await texts("[data-pricing=TASLEEM] li")) check(at("companies"), /شامل الضريبة|with VAT|ٹیکس سمیت/i.test(text), text);
  await fits(at("companies"));
  await shot("companies", page.locator("[data-platform=TASLEEM]"));

  await open("/products/tsl-money");
  check(at("money"), /113\.85/.test(await page.locator("[data-money-price]").textContent()), "no total with VAT");
  await fits(at("money"));

  for (const slug of ["profit-lens", "menu-profit", "collections"]) {
    await open(`/products/${slug}`);
    check(at(slug), (await page.locator("[data-readiness]").first().textContent()).includes(OPEN[lang]), "badge");
    if (slug !== "collections") check(at(slug), !/على مثال جاهز|ready example|تیار مثال/i.test(await page.locator("[data-cta=try-tool]").first().textContent()), "the button names an example only");
    await fits(at(slug));
    await shot(`${slug}-top`);
    // Collections leads to its example beside the trial, so its form is reached by its address
    if (slug === "collections") await page.evaluate(() => { location.hash = "lead"; }); else await page.locator('a[href="#lead"]').first().click();
    await page.waitForTimeout(900);
    const place = await page.evaluate(() => ({ top: document.querySelector("#lead").getBoundingClientRect().top, bar: document.querySelector(".sl-top").getBoundingClientRect().bottom }));
    check(at(slug), place.top >= place.bar && place.top < place.bar + 120, `the form stops at ${Math.round(place.top)} under a header of ${Math.round(place.bar)}`);
    await shot(`${slug}-lead`);
  }
  check(at("all pages"), errors.length === 0, errors.join(" | "));
  await context.close();
}
await browser.close();
const line = `${checks} checks, ${failed} failed`;
fs.writeFileSync(path.join(OUT, "truth.txt"), `${line}\n`);
console.log(line);
process.exit(failed ? 1 : 0);
