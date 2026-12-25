// Owner 2026-12-23 («لا يوجد رجوع للقائمة بشكل جميل… لماذا كل المنتجات نفس اللون… اريد ابداع»): the store's way back and its family colours photographed
// against the production build, Arabic, at 390 and 1440 px: the list, one offer per family at its top and scrolled (the sticky bar), the end of the page
// (walking on through the section), the sections opened from the bar, and the list after «كل الحلول» at the place the buyer left.
// Hard failures (exit 1): a page that scrolls sideways, a bar wider than the screen, no visible current section, and a list that does not come back to
// the section and the scroll it was left at.
//   BASE_URL, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM   node tests/ui/storeNavShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "store-nav");
mkdirSync(OUT, { recursive: true });
const FAMILIES = [["engineering", "tsl-valuations"], ["business", "profit-lens"], ["automation", "instant-dashboard"]];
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
    const card = page.locator(`[data-section="offers"] a[href="/products/${slug}"]`).first(); // the card in the list, not the opening window's link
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
  // every working scene (the contact sheet): the page's first screen as the buyer meets it, then the whole scene, still (reduced motion)
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const slug of ["zero-data-entry", "collections", "shop-stock", "quote-builder", "cashflow-simulator", "instant-dashboard", "menu-profit"]) {
    await page.goto(`${BASE_URL}/products/${slug}`, { waitUntil: "domcontentloaded" }); await settle();
    // Zero Data Entry's page shows the e-invoice checker's try-out month (#1014), whose scene is named for it
    const one = page.locator(`[data-scene="${slug === "zero-data-entry" ? "zero-data-entry-xml" : slug}"]`);
    if (!(await one.count())) { fail(where(slug), "no working scene"); continue; }
    await shot(`20-${slug}-first-screen`);
    // the scene alone: the page's sticky header and language bar would otherwise cover its top in the picture
    await page.evaluate(() => { for (const el of document.querySelectorAll("body *")) { const p = getComputedStyle(el).position; if (p === "sticky" || p === "fixed") el.style.visibility = "hidden"; } });
    await one.screenshot({ path: path.join(OUT, `${vp.width}-21-${slug}-scene.png`) });
    const box = await one.boundingBox();
    report.push({ where: where(slug), sceneTop: Math.round(box?.y ?? -1), sceneHeight: Math.round(box?.height ?? -1) });
    if (await sideScroll() > 1) fail(where(slug), "scrolls sideways");
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // the store's opening, two directions as pictures only (tests/ui/mock/storeOpening.html), Arabic and English, with the real burger scene in them
  const mock = readFileSync(new URL("./mock/storeOpening.html", import.meta.url), "utf8");
  const zdeShot = `data:image/png;base64,${readFileSync(path.join(OUT, `${vp.width}-21-zero-data-entry-scene.png`)).toString("base64")}`;
  // drawn in a context of its own on a made-up origin (no service worker, none of the server's headers, which blank an inline script),
  // with the fonts and the logo fetched from the production server
  // how far the page, or any element on it, sticks out of the screen (a long line can stick out of a page that hides its overflow)
  const widthOver = target => target.evaluate(() => { const vw = document.documentElement.clientWidth; let worst = document.documentElement.scrollWidth - vw; for (const el of document.querySelectorAll("body *")) { const r = el.getBoundingClientRect(); if (r.width && r.height) worst = Math.max(worst, r.right - vw, -r.left); } return Math.round(worst); });
  // the owner picked B («نافذة حية», 2026-12-24 10:07): B and «اطلب أداتك» at 360, 768 and 1440, with today's opening beside them
  for (const mockSize of vp.width < 500 ? [{ width: 360, height: 780 }, { width: 390, height: 844 }] : [{ width: 768, height: 1024 }, vp]) {
    const mockContext = await browser.newContext({ viewport: mockSize, serviceWorkers: "block", isMobile: mockSize.width < 500, hasTouch: mockSize.width < 900, deviceScaleFactor: mockSize.width < 500 ? 2 : 1 });
    await mockContext.addInitScript(() => { try { window.localStorage.setItem("project-os-language", "ar"); } catch { /* blocked */ } });
    const mockPage = await mockContext.newPage();
    let mockHtml = "";
    await mockPage.route("http://opening.mock.test/**", async route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/") return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: mockHtml });
      const answer = await fetch(`${BASE_URL}${url.pathname}`);
      return route.fulfill({ status: answer.status, contentType: answer.headers.get("content-type") ?? "application/octet-stream", body: Buffer.from(await answer.arrayBuffer()) });
    });
    const runs = [];
    for (const direction of ["B"]) for (const lang of ["ar", "en"]) for (const state of ["today", "passed"]) runs.push([direction, lang, state]);
    runs.push(["R", "ar", "today"]);
    for (const [direction, lang, state] of runs) {
      mockHtml = mock.replaceAll("{{SHOT_ZDE}}", zdeShot).replace("<body>", `<body><script>window.MOCK_LANG=${JSON.stringify(lang)};window.MOCK_DIRECTION=${JSON.stringify(direction)};window.MOCK_STATE=${JSON.stringify(state)};</script>`);
      await mockPage.goto("http://opening.mock.test/", { waitUntil: "load" });
      await mockPage.evaluate(() => document.fonts.ready);
      await mockPage.waitForTimeout(400);
      await mockPage.screenshot({ path: path.join(OUT, `${mockSize.width}-30-opening-${direction}-${lang}-${state}-first.png`) });
      await mockPage.screenshot({ path: path.join(OUT, `${mockSize.width}-31-opening-${direction}-${lang}-${state}-full.png`), fullPage: true });
      const seen = await mockPage.evaluate(() => [...document.querySelectorAll(".try")].filter(el => el.getBoundingClientRect().top < window.innerHeight * 2).length);
      const drawn = await mockPage.evaluate(() => document.getElementById("root")?.textContent?.length ?? 0);
      // nothing wider than the screen: the page itself, and every element on it (a long line can stick out of a page that hides its overflow)
    const wide = await widthOver(mockPage);
    console.log(`WIDTH ${mockSize.width} ${direction} ${lang} ${state}: ${wide > 1 ? `sticks out ${wide}px` : "fits"}`);
      report.push({ where: where(`opening ${direction} ${lang} ${state}`), triesWithinTwoScreens: seen, drawnChars: drawn });
      if (drawn < 500) fail(where(`opening ${direction} ${lang}`), `the mock did not draw (${drawn} characters)`);
      if (wide > 1) fail(where(`opening ${mockSize.width} ${direction} ${lang} ${state}`), `wider than the screen by ${wide}px`);
    }
    // the width check seen failing: the after-passing phone page with the old price line (one line, never wrapped), which made it 764 px wide
    if (mockSize.width === 360) {
      mockHtml = mock.replaceAll("{{SHOT_ZDE}}", zdeShot).replace("<body>", `<body><style>.price{white-space:nowrap}.price small{display:inline}</style><script>window.MOCK_LANG="ar";window.MOCK_DIRECTION="B";window.MOCK_STATE="passed";</script>`);
      await mockPage.goto("http://opening.mock.test/", { waitUntil: "load" }); await mockPage.evaluate(() => document.fonts.ready); await mockPage.waitForTimeout(400);
      const old = await widthOver(mockPage);
      console.log(`WIDTH-NEGATIVE 360 B ar passed with the old price line: ${old > 1 ? `caught, sticks out ${old}px` : "NOT caught"}`);
      if (old <= 1) fail(where("opening width check"), "did not catch the old price line");
    }
    // today's opening on the same build, for comparison
    await mockPage.unrouteAll();
    await mockPage.goto(`${BASE_URL}/products`, { waitUntil: "domcontentloaded" });
    await mockPage.waitForLoadState("networkidle").catch(() => undefined);
    await mockPage.waitForTimeout(800);
    await mockPage.screenshot({ path: path.join(OUT, `${mockSize.width}-32-opening-current-ar-first.png`) });
    await mockPage.screenshot({ path: path.join(OUT, `${mockSize.width}-33-opening-current-ar-full.png`), fullPage: true });
    await mockContext.close();
  }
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
