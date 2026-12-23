// Owner 2026-12-23 («لا يوجد رجوع للقائمة بشكل جميل… لماذا كل المنتجات نفس اللون… اريد ابداع»): the store's way back and its family colours photographed
// against the production build, Arabic, at 390 and 1440 px: the list, one offer per family at its top and scrolled (the sticky bar), the end of the page
// (walking on through the section), the sections opened from the bar, and the list after «كل الحلول» at the place the buyer left.
// Hard failures (exit 1): a page that scrolls sideways, a bar wider than the screen, no visible current section, and a list that does not come back to
// the section and the scroll it was left at.
//   BASE_URL, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM   node tests/ui/storeNavShots.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "store-nav");
mkdirSync(OUT, { recursive: true });
const FAMILIES = [["engineering", "tsl-valuations"], ["business", "shop-stock"], ["automation", "instant-dashboard"]];
const VIEWPORTS = [{ width: 390, height: 844 }, { width: 1440, height: 900 }];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const report = [];
let hard = 0;
const fail = (where, what) => { hard += 1; report.push({ where, fail: what }); console.error(`FAIL ${where}: ${what}`); };

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: vp, locale: "ar-SA", isMobile: vp.width < 500, hasTouch: vp.width < 500, deviceScaleFactor: vp.width < 500 ? 2 : 1 });
  await context.addInitScript(() => { try { window.localStorage.setItem("project-os-language", "ar"); } catch { /* blocked */ } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  const shot = async name => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, `${vp.width}-${name}.png`) }); };
  const settle = async () => { await page.waitForLoadState("networkidle").catch(() => undefined); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600); };
  const sideScroll = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const where = name => `${vp.width} ${name}`;

  await page.goto(`${BASE_URL}/products`, { waitUntil: "domcontentloaded" }); await settle();
  await shot("01-list-top");
  if (await sideScroll() > 1) fail(where("list"), "scrolls sideways");

  for (const [family, slug] of FAMILIES) {
    // arrive the way a buyer does: the section chosen in the list, scrolled down to the card, then the card
    await page.goto(`${BASE_URL}/products?need=${family}`, { waitUntil: "domcontentloaded" }); await settle();
    const card = page.locator(`a[href="/products/${slug}"]`).first();
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    const leftAt = await page.evaluate(() => Math.round(window.scrollY));
    await card.click().catch(() => page.goto(`${BASE_URL}/products/${slug}`));
    await page.waitForURL(`**/products/${slug}`).catch(() => undefined); await settle();
    await shot(`02-${family}-top`);
    const bar = await page.evaluate(() => {
      const nav = document.querySelector(".sl-nav-in");
      const vw = window.innerWidth;
      const marked = [...document.querySelectorAll(".sl-nav [aria-current]")].find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= vw; });
      const summary = document.querySelector(".sl-nav-pick summary");
      const summaryShown = summary && summary.getBoundingClientRect().width > 0 ? summary.textContent : null;
      const pieces = nav ? [...nav.children].map(el => el.getBoundingClientRect()).filter(r => r.width > 0) : [];
      return { navOver: nav ? nav.scrollWidth - nav.clientWidth : -1, outside: pieces.filter(r => r.left < -1 || r.right > vw + 1).length, rows: pieces.some(r => r.top >= pieces[0].bottom - 2 || r.bottom <= pieces[0].top + 2) ? 2 : 1, marked: marked ? marked.textContent : null, summaryShown, family: document.querySelector("main")?.getAttribute("data-family") ?? null, backText: document.querySelector(".sl-back")?.textContent ?? null };
    });
    report.push({ where: where(family), leftAt, bar, sideScroll: await sideScroll(), errors: [...errors] });
    if (bar.navOver > 1 || bar.outside) fail(where(family), `the bar does not fit: ${JSON.stringify(bar)}`);
    if (bar.rows > 1) fail(where(family), `the bar wraps onto ${bar.rows} rows`);
    if (!bar.marked && !(bar.summaryShown && bar.summaryShown.length > 8)) fail(where(family), "no current section in view");
    if (bar.family !== family) fail(where(family), `page family ${bar.family}`);
    if (await sideScroll() > 1) fail(where(family), "scrolls sideways");
    await page.evaluate(() => window.scrollTo(0, 1300)); await shot(`03-${family}-scrolled`);
    const stuck = await page.evaluate(() => { const r = document.querySelector(".sl-nav")?.getBoundingClientRect(); return r ? r.top >= 0 && r.bottom <= window.innerHeight / 3 : false; });
    if (!stuck) fail(where(family), "the bar is not in view after scrolling");
    const walk = page.locator(".sl-walk");
    if (await walk.count()) { await walk.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -120)); await shot(`04-${family}-walk`); } else fail(where(family), "no walk through the section");
    if (family === "business") {
      if (vp.width < 900) { await page.evaluate(() => window.scrollTo(0, 0)); await page.locator(".sl-nav-pick summary").click(); await shot("05-sections-panel"); await page.locator(".sl-nav-pick summary").click(); }
      const kept = await page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem("dashio.store.return") ?? "null"); } catch { return null; } });
      await page.locator(".sl-back").click();
      await page.waitForURL(url => !url.pathname.startsWith("/products/")).catch(() => undefined); await settle();
      const back = await page.evaluate(() => ({ y: Math.round(window.scrollY), url: location.pathname + location.search, chosen: document.querySelector("[aria-pressed=true],[data-need-chip][aria-current],[role=tab][aria-selected=true]")?.textContent ?? null }));
      report.push({ where: where("back to the list"), leftAt, kept, back });
      if (!back.url.includes("need=business")) fail(where("back"), `came back to ${back.url}`);
      if (!kept || Math.abs(back.y - kept.y) > 120) fail(where("back"), `scroll ${back.y}, kept ${kept ? kept.y : "nothing"}`);
      await shot("06-back-to-list");
    }
  }
  if (vp.width >= 900) {
    await page.goto(`${BASE_URL}/products/tsl-valuations`, { waitUntil: "domcontentloaded" }); await settle();
    await page.locator('.sl-nav-sections a[data-need="automation"]').click();
    await page.waitForURL("**need=automation").catch(() => undefined); await settle();
    await shot("05-section-from-bar");
  }
  // Menu Profit at work (the second layer of «اريد ابداع»): still at the dine-in price, then three riyals more on the app
  await page.goto(`${BASE_URL}/products/menu-profit`, { waitUntil: "domcontentloaded" }); await settle();
  const scene = page.locator("[data-scene=menu-profit]");
  if (!(await scene.count())) fail(where("menu profit"), "no working scene");
  else {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload({ waitUntil: "domcontentloaded" }); await settle();
    await scene.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -90)); await shot("08-menu-profit-loss");
    for (let i = 0; i < 5; i += 1) await page.locator('.sc-range button').last().click();
    const state = await scene.getAttribute("data-state");
    if (state !== "profit") fail(where("menu profit"), `after five riyals more the scene reads ${state}`);
    await shot("09-menu-profit-profit");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    if (await sideScroll() > 1) fail(where("menu profit"), "scrolls sideways");
  }
  // Deck Builder (skill factory, draft PR #970, price pending): its offer page with the file check at work, the wrong cell lit once the check is done,
  // the price section saying the price awaits approval, and the tool itself opened from the store
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE_URL}/products/deck-builder`, { waitUntil: "domcontentloaded" }); await settle();
  await shot("10-deck-builder-top");
  const deck = await page.evaluate(() => ({ lit: document.querySelectorAll('[data-offer="DECK_BUILDER"] .ps-paper .sl-ln[data-state=bad]').length, bad: document.querySelectorAll('[data-offer="DECK_BUILDER"] .sl-row[data-tone=bad]').length, price: document.querySelector(".sl-buy[data-price]")?.getAttribute("data-price") ?? null, family: document.querySelector("main")?.getAttribute("data-family") ?? null }));
  report.push({ where: where("deck builder"), deck, sideScroll: await sideScroll() });
  if (deck.lit !== 1 || deck.bad !== 1) fail(where("deck builder"), `the scene does not light the one wrong cell: ${JSON.stringify(deck)}`);
  if (deck.price !== "pending") fail(where("deck builder"), `price section reads ${deck.price}, not pending`);
  if (await sideScroll() > 1) fail(where("deck builder"), "scrolls sideways");
  const deckScene = page.locator('[data-offer="DECK_BUILDER"]').first();
  if (await deckScene.count()) { await deckScene.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -90)); await shot("11-deck-builder-scene"); }
  await page.locator(".sl-buy[data-price]").first().scrollIntoViewIfNeeded().catch(() => undefined); await page.evaluate(() => window.scrollBy(0, -90)); await shot("12-deck-builder-price");
  await page.goto(`${BASE_URL}/tools/deck-builder/`, { waitUntil: "domcontentloaded" }); await settle();
  await page.waitForSelector("#stage .slide", { timeout: 8000 }).catch(() => fail(where("deck builder tool"), "no slide drawn"));
  await shot("13-deck-builder-tool");
  if (await sideScroll() > 1) fail(where("deck builder tool"), "scrolls sideways");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // a ready tool: one plain way back to the store in its own header
  await page.goto(`${BASE_URL}/tools/shop-stock/`, { waitUntil: "domcontentloaded" }); await settle();
  const toolBack = await page.evaluate(() => { const a = document.querySelector(".dk-back"); const r = a?.getBoundingClientRect(); const row = [...document.querySelectorAll(".dk-top .wrap > *")].map(el => el.getBoundingClientRect()).filter(b => b.width > 0); return a ? { text: a.textContent, href: a.getAttribute("href"), inView: r.top >= 0 && r.bottom <= 120 && r.width > 0, rows: row.some(b => b.top >= row[0].bottom - 2) ? 2 : 1 } : null; });
  report.push({ where: where("ready tool"), toolBack });
  if (!toolBack?.inView || !toolBack.text) fail(where("ready tool"), `no way back in view: ${JSON.stringify(toolBack)}`);
  if (toolBack?.rows > 1) fail(where("ready tool"), "the header wraps onto two rows");
  await shot("07-ready-tool");
  if (errors.length) fail(where("page errors"), errors.join(" | "));
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ hard, report }, null, 2));
console.log(JSON.stringify({ hard, shots: OUT }));
process.exit(hard ? 1 : 0);
