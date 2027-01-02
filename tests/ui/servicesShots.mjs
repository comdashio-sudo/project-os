// Owner 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services photographed against the production build at 360 and 1440 px in Arabic, English and
// Urdu: the store's first screen, its services section, the eight services pages, a service and its speed chosen in the order form, and what the buyer sees after sending.
// Hard failures (exit 1): a page that scrolls sideways, a page error, no title or two, Arabic left on an English page, a service whose link does not land
// on it, words cut inside a card, text under 12 px, text of low contrast on a plain ground, an order button that does not fill the form.
// No order leaves the browser: the answer to it is written here.
//   BASE_URL, OUT_DIR, PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM   node tests/ui/servicesShots.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
// the services at one price that can be ordered (shared/flatOpen.ts); a closed one has no page to look at
const FLAT_OPEN = readFileSync("shared/flatOpen.ts", "utf8").match(/FLAT_OPEN[^=]*= \[([^\]]*)\]/)[1];
/** Open to registration only: its page stands with no price and no order. */
const FLAT_WAITING = readFileSync("shared/flatOpen.ts", "utf8").match(/FLAT_WAITING[^=]*= \[([^\]]*)\]/)[1];
const LEADS = 21 + ["AI_REPLIES", "AI_VISIBILITY", "PRESENTATIONS", "SINNARA"].filter(of => FLAT_OPEN.includes(of)).length;
const FLAT_SHOWN = [["AI_ADS", "video-ad", "79"], ["COMPANY_PROFILES", "company-profile", "344"], ["CV_WRITING", "cv", "49"], ["PRODUCT_PICTURES", "product-pictures", "39"], ["AI_SUPPORT", "shop-assistant", "1,539"], ["AI_APPS", "booking-app", "2,563"], ["SMALL_TABLE", "invoices-to-table", "49"], ["SALES_ANSWER", "sales-analysis", "199"], ["SMALL_CLAIM", "contractor-bill", "149"], ["SHOP_SITE", "shop-website", "399"], ["MONTH_PLAN", "month-plan", "49"], ["MOTION_VIDEO", "motion-video", "99"], ["MADE_FOR_YOU", "made-for-you", "49"], ["MARKETING_STAFF", "marketing-employee", "899"], ["SINNARA", "sinnara", "99"], ["INVITATIONS", "invitations", "39"], ["MENU_DESIGN", "menu", "99"], ["AI_REPLIES", "ai-agent", "199"], ["AI_VISIBILITY", "ai-reading", "199"], ["PRESENTATIONS", "presentations", "344"], ["MONTHLY_CONTENT", "month-content", "1,179"]].filter(([of]) => FLAT_OPEN.includes(of) && !FLAT_WAITING.includes(of)).map(([, name, total]) => [name, total]);

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "services");
mkdirSync(OUT, { recursive: true });
const GROUPS = ["planning", "dashboards", "automation", "data", "cost", "real-estate", "ai"];
const report = [];
let hard = 0;
const fail = (where, what) => { hard += 1; report.push({ where, fail: what }); console.error(`FAIL ${where}: ${what}`); };

/** Measured in the page: what a reader would trip on. */
const audit = () => {
  const box = el => el.getBoundingClientRect();
  const shown = el => { const r = box(el), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none"; };
  const rgb = text => { const m = text.match(/[\d.]+/g)?.map(Number) ?? []; return { c: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 }; };
  const light = c => { const [r, g, b] = c.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ground = el => { for (let at = el; at; at = at.parentElement) { const s = getComputedStyle(at); if (s.backgroundImage !== "none") return null; const { c, a } = rgb(s.backgroundColor); if (a === 1 && c.length) return c; if (a > 0) return null; } return null; };
  const small = [], faint = [], cut = [];
  for (const el of document.querySelectorAll('[class*="sv-"], [class*="sv-"] *, #services *')) {
    if (!shown(el) || el.closest("svg, .sl-lead-trap") || ![...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())) continue;
    const s = getComputedStyle(el), px = parseFloat(s.fontSize), text = el.textContent.trim().slice(0, 40);
    if (px < 12) small.push(`${text} (${px})`);
    if (el.scrollWidth > el.clientWidth + 2 && s.display !== "inline") cut.push(text);
    const back = ground(el), front = rgb(s.color).c;
    if (back) { const [a, b] = [light(front), light(back)].sort((x, y) => y - x); const ratio = (a + 0.05) / (b + 0.05); if (ratio < (px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5)) faint.push(`${text} (${ratio.toFixed(2)})`); }
  }
  return { titles: document.querySelectorAll("h1").length, title: document.querySelector("h1")?.textContent?.trim() ?? "", wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, height: document.documentElement.scrollHeight, small, faint, cut,
    arabic: [...document.querySelectorAll("#services *, .sv-page *")].filter(el => !el.closest('.sl-top, [lang=ar]') && [...el.childNodes].some(node => node.nodeType === 3 && /[\u0600-\u06FF]/.test(node.textContent))).map(el => el.textContent.trim().slice(0, 40)).slice(0, 4) };
};

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
await Promise.all(["ar", "en", "ur"].map(async lang => { for (const width of [360, 1440]) {
  const phone = width < 500;
  const context = await browser.newContext({ viewport: { width, height: phone ? 780 : 900 }, locale: lang === "ar" ? "ar-SA" : lang === "ur" ? "ur-PK" : "en-GB", isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "reduce" });
  await context.addInitScript(language => { try { window.localStorage.setItem("project-os-language", language); } catch { /* blocked */ } }, lang);
  await context.route(/storeCommerce\.lead\b/, route => route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: { received: true } } } }]) }));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  const at = name => `${lang} ${width} ${name}`;
  const settle = async () => { await page.waitForLoadState("networkidle").catch(() => undefined); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400); };
  const open = async url => { errors.length = 0; await page.mouse.move(0, 0); /* a button under the pointer of the last press would be measured in its hover colour */ await page.goto(`${BASE_URL}${url}`, { waitUntil: "domcontentloaded" }); await settle(); };
  const file = name => path.join(OUT, `${lang}-${width}-${name}.png`);
  const look = async (name, titles = 1) => {
    const facts = await page.evaluate(audit);
    if (facts.titles !== titles || !facts.title) fail(at(name), `${facts.titles} titles, «${facts.title}»`);
    if (facts.wide > 1) fail(at(name), `scrolls sideways by ${facts.wide}`);
    if (facts.small.length) fail(at(name), `text under 12 px: ${facts.small.slice(0, 4).join(" | ")}`);
    if (facts.faint.length) fail(at(name), `low contrast: ${facts.faint.slice(0, 6).join(" | ")}`);
    if (facts.cut.length) fail(at(name), `cut words: ${facts.cut.slice(0, 6).join(" | ")}`);
    if (lang === "en" && facts.arabic.length) fail(at(name), `Arabic on the English page: ${facts.arabic.join(" | ")}`);
    if (errors.length) fail(at(name), errors.join(" | "));
    report.push({ where: at(name), title: facts.title, height: facts.height });
  };
  // the price, the days and the order button are read before the first scroll (critic's walk, 26 Dec 2026: it stood four screens down)
  const priceFirst = async name => {
    // the ad and the made-to-order page show their samples there too, above the price (coordinator, 2026-12-30)
    // an agent's own picture, whole and loaded, above the price on a phone (owner, 2027-01-02)
    if (name === "marketing-employee" && page.viewportSize().width < 1000 && !(await page.locator(".fl-scene[data-scene=phone]").evaluateAll(all => all.length === 1 && all[0].naturalWidth > 0 && all[0].getBoundingClientRect().bottom < document.querySelector(".sv-top").getBoundingClientRect().top))) fail(at(name), "no picture above the price on the first screen");
    if (["video-ad", "shop-website", "month-plan", "motion-video", "made-for-you", "invitations", "month-content", "menu"].includes(name) && page.viewportSize().width < 1000 && !(await page.locator(".fl-peek img").evaluateAll(all => all.length > 1 && all.every(image => image.naturalWidth > 0 && image.getBoundingClientRect().bottom < document.querySelector(".sv-top").getBoundingClientRect().top)))) fail(at(name), "no sample above the price on the first screen");
    const ends = await page.evaluate(() => [".sv-top", ".sv-hero .sl-ctas .sl-btn-main"].map(which => Math.round((document.querySelector(which)?.getBoundingClientRect().bottom ?? 9999) + window.scrollY)));
    if (Math.max(...ends) > page.viewportSize().height) fail(at(name), `the price and the order button end at ${ends.join(" and ")}, below the first screen of ${page.viewportSize().height}`);
  };
  const still = () => page.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}.sl-mbar{display:none!important}" });

  await open("/products"); await look("store");
  await page.screenshot({ path: file("01-store-top") });
  await open("/services"); await look("all"); await still();
  await page.locator("img").evaluateAll(images => images.forEach(image => { image.loading = "eager"; })); await settle();
  await page.screenshot({ path: file("03-all"), fullPage: true });
  // the store's front has its own cards since 26 Dec 2026 (StoreFront.tsx), so the full list is counted on its page
  const links = await page.locator("a[data-service]").evaluateAll(all => all.map(link => link.getAttribute("href")));
  if (links.length !== 22) fail(at("all"), `${links.length} services on the list, not 22`);
  if ((await page.locator("a[data-lead], a[data-agent]").count()) !== LEADS) fail(at("all"), `not ${LEADS} leading services`);
  if ((await page.locator(".sv-lead:not([data-soon]) .sv-state").count()) !== 0) fail(at("all"), "a service in development among the first ones");
  const speeds = await page.locator("a[data-service] [data-speed]").count(), ai = await page.locator("a[data-ai-service] .sv-state").count();
  if (speeds !== 28 || ai !== 23) fail(at("all"), `${speeds} speeds and ${ai} AI states on the list, not 28 and 23`); // the 14 services with a price; the 8 under their final check show none
  for (const [index, group] of GROUPS.entries()) {
    await open(`/services/${group}`); await look(group); await priceFirst(group);
    await page.screenshot({ path: file(`${10 + index}-${group}`) });
    await still();
    await page.locator("img").evaluateAll(images => images.forEach(image => { image.loading = "eager"; })); await settle();
    if (lang === "ar" || group === "planning" || group === "ai") await page.screenshot({ path: file(`${10 + index}-${group}-full`), fullPage: true });
    await page.locator("[data-sample]").screenshot({ path: file(`${20 + index}-${group}-sample`) });
    if (group === "automation") await page.locator("[data-section=month-match]").screenshot({ path: file("22b-month-match") });
    // the samples of what the buyer receives: each picture drawn, each file open
    for (const sample of await page.locator("[data-delivery]").all()) {
      const id = await sample.getAttribute("data-delivery");
      if (!(await sample.locator("img").evaluate(image => image.complete && image.naturalWidth > 0))) fail(at(group), `${id}: no picture`);
      for (const link of await sample.locator("figcaption a").all()) { const href = await link.getAttribute("href"), got = await page.request.get(`${BASE_URL}${href}`); if (!got.ok() || (await got.body()).length < 5_000) fail(at(group), `${href} answers ${got.status()}`); }
    }
  }
  // the worked dashboard: a month pressed on its chart, a branch far below its target, and the rows it came from
  await open("/services/sales-dashboard"); await look("dashboard"); await priceFirst("dashboard"); await still();
  await page.screenshot({ path: file("50-dashboard-full"), fullPage: true });
  await page.locator("[data-sample=dashboard]").screenshot({ path: file("51-dashboard") });
  await page.locator(".db-branches button").nth(3).click(); await page.locator(".db-bars button").nth(9).click(); await settle(); await look("dashboard-branch");
  if (!/139,|138,/.test(await page.locator(".db-tiles dd").first().innerText())) fail(at("dashboard"), `Al-Olaya in October reads ${await page.locator(".db-tiles dd").first().innerText()}`);
  await page.locator("[data-sample=dashboard]").screenshot({ path: file("52-dashboard-branch") });
  await page.locator("[data-sample=dashboard] .dx-tabs button").first().click(); await settle(); await look("dashboard-rows");
  await page.locator("[data-sample=dashboard]").screenshot({ path: file("53-dashboard-rows") });
  // the worked reminders: a morning of three, then one with nothing new
  await open("/services/invoice-reminders"); await look("reminders"); await priceFirst("reminders"); await still();
  await page.screenshot({ path: file("60-reminders-full"), fullPage: true });
  await page.locator("[data-section=supplier-invoices] img").scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector("[data-section=supplier-invoices] img")?.naturalWidth > 0); await page.locator("[data-section=supplier-invoices]").screenshot({ path: file("60b-supplier-invoices") });
  await page.locator("[data-sample=reminders]").screenshot({ path: file("61-reminders") });
  if (await page.locator(".rm-mails li").count() !== 3) fail(at("reminders"), "the first morning does not show its three messages");
  await page.locator("[data-sample=reminders] .dx-tabs button").nth(1).click(); await settle(); await look("reminders-quiet");
  await page.locator("[data-sample=reminders]").screenshot({ path: file("62-reminders-quiet") });
  // the branches' closing: a figure lights its line, the held file joins once corrected
  await open("/services/branch-closing"); await look("closing"); await priceFirst("closing"); await still();
  await page.screenshot({ path: file("65-closing-full"), fullPage: true });
  await page.locator("[data-sample=branch-closing]").screenshot({ path: file("66-closing") });
  await page.locator(".bc-fix").click(); await settle(); await look("closing-corrected");
  if (!/48,240/.test(await page.locator(".bc-sum").innerText())) fail(at("closing"), `the corrected evening reads ${await page.locator(".bc-sum").innerText()}`);
  await page.locator("[data-sample=branch-closing]").screenshot({ path: file("67-closing-corrected") });
    // the services at one price: the total and the order button on the first screen, the sample, a choice pressed into the form with the same total, and no speed asked
  for (const [index, [name, total]] of FLAT_SHOWN.entries()) {
    await open(`/services/${name}`); await look(name); await priceFirst(name); await page.screenshot({ path: file(`${80 + index}-${name}`) }); await still();
    await page.locator("img").evaluateAll(images => images.forEach(image => { image.loading = "eager"; })); await settle();
    if (await page.locator("main img").evaluateAll(async all => { const shown = all.filter(image => image.offsetParent); await Promise.all(shown.map(image => image.decode().catch(() => undefined))); return shown.some(image => !image.complete || !image.naturalWidth); })) fail(at(name), "a picture did not load");
    await page.waitForTimeout(500);
    await page.screenshot({ path: file(`${80 + index}-${name}-full`), fullPage: true });
    for (const link of await page.locator('#sample .sl-ctas a').all()) { const href = await link.getAttribute("href"), got = await page.request.get(`${BASE_URL}${href}`); if (!got.ok() || (await got.body()).length < 10_000) fail(at(name), `${href} answers ${got.status()}`); }
    if (name === "company-profile") { await page.locator("[data-sample=profiles] .dx-tabs button").nth(1).click(); await page.locator(".fl-strip button").nth(4).click(); await settle(); await look(`${name}-second`); await page.locator("#sample").screenshot({ path: file("86-company-profile-second") }); }
    if (name === "video-ad") for (const ad of [1, 2]) { await page.locator("[data-sample=ads] .dx-tabs button").nth(ad).click(); await settle(); await look(`${name}-${ad}`); await page.locator("#sample").screenshot({ path: file(`${86 + ad}-video-ad-${ad}`) }); const film = await page.request.get(`${BASE_URL}${await page.locator("video").getAttribute("src")}`); if (!film.ok() || film.headers()["content-type"] !== "video/mp4") fail(at(name), `the video answers ${film.status()} ${film.headers()["content-type"]}`); if (width === 360 && lang === "ar") { const played = await page.locator("video").evaluate(async video => { video.muted = true; try { await video.play(); } catch (error) { return String(error); } await new Promise(done => setTimeout(done, 1500)); return video.currentTime > 0.3 && video.videoHeight === 1280 ? "" : `stopped at ${video.currentTime}`; }); if (played) console.log(`video ${ad} did not play here: ${played}`); } }
    if (name === "product-pictures") { await page.locator("[data-sample=product-pictures] .dx-tabs button").nth(1).click(); await settle(); await look(`${name}-second`); }
    // the sample a visitor opens and uses, under the same security policy as the store: it answers, and it books
    if (name === "shop-assistant" || name === "booking-app") {
      const tried = await page.context().newPage(), faults = []; tried.on("pageerror", error => faults.push(String(error)));
      await tried.goto(`${BASE_URL}${await page.locator("[data-cta=try-sample]").getAttribute("href")}`);
      if (name === "shop-assistant") { await tried.locator("#open1").click(); await tried.locator("#i").fill("فتحت الكيس وما عجبني، أرجعه؟"); await tried.locator("#f button").click(); if (!/الكيس المفتوح لا يُرجع/.test(await tried.locator("#msgs").innerText())) fail(at(name), "the sample does not answer"); }
      else { await tried.locator("#app .s").first().click(); if (!(await tried.locator("#app .s[aria-pressed=true]").count())) fail(at(name), "a time cannot be chosen in the sample"); }
      if (faults.length) fail(at(name), `the sample: ${faults[0]}`);
      await tried.close();
    }
    const orders = page.locator("[data-cta=order-this]"); await (name === "video-ad" ? orders.first() : orders.last()).click(); await page.waitForTimeout(500);
    const [head, bar] = await page.evaluate(() => [document.querySelector("#order h2").getBoundingClientRect().top, document.querySelector(".sl-top").getBoundingClientRect().bottom].map(Math.round));
    if (head < bar) fail(at(name), `the form's title is under the top bar: ${head} above ${bar}`);
    const said = await page.locator("[data-order=form] .sv-chosen").innerText();
    if (!new RegExp(`(^|\\D)${total}(\\D|$)`).test(said) || (/\d\.\d/.test(said) && !total.includes(","))) fail(at(name), `the form says «${said}», not ${total}`);
    if (await page.locator("[data-order=form] input[type=radio]").count()) fail(at(name), "the form asks for a speed");
    await look(`${name}-form`); await page.locator("#order").screenshot({ path: file(`${84 + index}-${name}-form`) });
  }
  // صنّارة while it only takes registrations: the way in on the first screen, one e-mail field, and no price box
  if (FLAT_WAITING.includes("SINNARA")) {
    await open("/services/sinnara"); await look("sinnara");
    const way = await page.locator("[data-cta=register]").boundingBox(); if (!way || way.y + way.height > page.viewportSize().height) fail(at("sinnara"), "the way to register is not on the first screen");
    if (!(await page.locator(".fl-scene").evaluateAll(all => all.some(image => image.offsetParent && image.naturalWidth > 0 && image.getBoundingClientRect().bottom < innerHeight)))) fail(at("sinnara"), "its picture is not whole on the first screen");
    await page.screenshot({ path: file("110-sinnara") }); await still(); await page.screenshot({ path: file("110-sinnara-full"), fullPage: true });
    if (await page.locator("[data-flat], [data-price-top]").count() || (await page.locator("#order input[type=email]").count()) !== 1) fail(at("sinnara"), "a price box, or no e-mail field");
  }
  // the two services on quote: what decides their price and the order button on the first screen
  for (const [index, name] of ["website-test", "app-repair"].entries()) { await open(`/services/${name}`); await look(name); await priceFirst(name); await page.screenshot({ path: file(`${70 + index}-${name}`) }); }
  // a service's older page: open, and one press from the form with the service chosen
  await open("/products/p6-small"); await look("old-page"); await page.screenshot({ path: file("35-old-page") });
  if (await page.locator('[data-section="testing"]').count()) fail(at("old-page"), "a service reads as a tool under test");
  await page.locator('.pd-hero [data-cta="custom-service"]').click(); await page.waitForURL(/\/services\/planning#order-p6-small$/); await settle();
  // under its final check: the form holds its name and says so, with no price until we write one
  const held = await page.locator("[data-order=form] .sv-chosen").innerText();
  if (!/300/.test(held) || /1,119/.test(held) || !(await page.locator("[data-order=form] .sv-chosen [data-under-check]").count())) fail(at("old-page"), `the form does not hold the service as under its final check: ${held}`);
  await page.screenshot({ path: file("36-old-page-order") });
  // the worked sample of documents to Excel: a row pressed is framed on its paper and enlarged under it; the other two problems; both files open
  await open("/services/documents-to-excel"); await look("documents"); await priceFirst("documents"); await still();
  await page.screenshot({ path: file("40-documents-full"), fullPage: true });
  for (const [tab, name] of [[0, "stamp"], [1, "missing"], [2, "copy"]]) {
    await page.locator(".dx-tabs button").nth(tab).click(); await settle(); await look(`documents-${name}`);
    await page.locator("[data-sample=documents]").screenshot({ path: file(`41-documents-${name}`) });
  }
  await page.locator(".dx-tabs button").nth(0).click(); await page.locator(".dx-out tbody tr").nth(8).click(); await settle();
  if (!(await page.locator(".dx-out tbody tr").nth(8).getAttribute("data-on").then(value => value !== null))) fail(at("documents"), "a pressed row is not chosen");
  await page.locator("[data-sample=documents]").screenshot({ path: file("42-documents-last-row") });
  for (const cta of ["open-sample", "open-scans"]) {
    const href = await page.locator(`[data-cta=${cta}]`).getAttribute("href"), got = await page.request.get(`${BASE_URL}${href}`);
    if (!got.ok() || (await got.body()).length < 15_000) fail(at("documents"), `${href} answers ${got.status()}`);
  }
  if (!/\b199\b/.test(await page.locator("[data-order=form] .sv-chosen").innerText())) fail(at("documents"), "the form does not hold the service");
  // «أول 5 فواتير مجاناً» (shared/freeSample.ts, ended on January 2, 2027): the offer, the form opened on it, and the page after sending
  if (await page.locator("[data-cta=free-sample]").count()) {
    await page.locator("[data-section=free-sample]").screenshot({ path: file("43-free-sample") });
    await page.locator("[data-cta=free-sample]").click(); await settle(); await look("free-sample-form");
    await page.locator("[data-order=form]").screenshot({ path: file("44-free-sample-form") });
  } else if (Date.now() < Date.parse("2027-01-01T21:00:00Z")) fail(at("documents"), "the free sample is not offered");
  // sending with fields missing, on the store's three request forms: the first one, its label and the words beside it stand on the screen under the header,
  // with the cursor in it, and nothing is sent
  const missing = async (step, form, field) => {
    const box = page.locator(form).filter({ visible: true }).first();
    if (!(await box.count())) { fail(at(`missing-${step}`), `no form at ${form}`); return; }
    await box.locator("button[type=submit]").click(); await page.waitForTimeout(400);
    const seen = await box.evaluate(node => { const el = node.querySelector('[aria-invalid="true"]'); if (!el) return null; const label = document.querySelector(`label[for="${el.id}"]`), says = document.getElementById(`${el.id}-error`), top = Math.max(0, ...[...document.querySelectorAll("header, .sl-top")].map(bar => (/fixed|sticky/.test(getComputedStyle(bar).position) ? bar.getBoundingClientRect().bottom : 0))); const inside = part => { const r = part?.getBoundingClientRect(); return Boolean(r) && r.height > 0 && r.top >= top && r.bottom <= innerHeight; }; return { is: el.getAttribute("autocomplete") ?? el.getAttribute("role"), focused: document.activeElement === el, label: inside(label), field: inside(el), words: inside(says) && says.textContent.trim().length > 5 }; });
    if (!seen || seen.is !== field || !seen.focused || !seen.label || !seen.field || !seen.words) fail(at(`missing-${step}`), JSON.stringify(seen));
    await page.screenshot({ path: file(`34-missing-${step}`) });
    return box;
  };
  const order = "[data-order=form]", name = "input[autocomplete=name]", tel = "input[type=tel]", mail = "input[type=email], [data-order=form] input[autocomplete=email]";
  await open("/services/documents-to-excel");
  await missing("order-name", order, "name"); await page.locator(`${order} ${name}`).fill("Ahmed"); await missing("order-email", order, "email");
  await open("/services"); // the list page, where the service is the one left to choose
  await page.locator(`${order} ${name}`).fill("Ahmed"); await page.locator(`${order} ${mail}`).fill("ahmed@example.com"); await missing("order-service", order, "combobox");
  for (const [where, path] of [["store", "/products"], ["product", "/products/zero-data-entry"]]) {
    await open(path);
    const box = await missing(`${where}-name`, "[data-lead-form]", "name");
    if (box) { await box.locator(name).fill("Ahmed"); await missing(`${where}-email`, "[data-lead-form]", "email"); }
  }
  const quote = "[data-section=quote] .sl-lead-form";
  await open("/for-companies");
  await page.locator(`${quote} ${tel}`).fill("12"); await missing("company-company", quote, "organization");
  await page.locator(`${quote} input[autocomplete=organization]`).fill("Example"); await missing("company-name", quote, "name");
  await page.locator(`${quote} ${name}`).fill("Ahmed"); await missing("company-email", quote, "email");
  await page.locator(`${quote} ${mail}`).fill("ahmed@example.com"); await missing("company-phone", quote, "tel");
  if (await page.locator("[data-order=sent], [data-lead=sent], [data-quote=sent]").count()) fail(at("missing"), "an incomplete request was sent");
  // a service's own link lands on it, under the header
  for (const link of links.filter((_, index) => index % 5 === 0)) {
    await open(link);
    const top = await page.locator(`#${link.split("#")[1]}`).evaluate(el => el.getBoundingClientRect().top);
    if (top < 40 || top > 400) fail(at(link), `lands ${Math.round(top)} px from the service`);
  }
  // the order: from the service's own button to what the buyer sees after sending
  const names = { ar: "أحمد", en: "Ahmed", ur: "احمد" }, needs = { ar: "مستخلص 3 لمبنى مكاتب، 40 بنداً", en: "Claim 3 for an office building, 40 lines", ur: "دفتری عمارت کا بل نمبر 3، 40 مدیں" };
  await open("/services/cost");
  await page.locator("#claim-review [data-speed=urgent] input").check();
  await page.locator("#claim-review [data-cta=order-this]").click(); await page.waitForTimeout(500);
  if (!/\b709\b/.test(await page.locator("[data-order=form] .sv-chosen").innerText().catch(() => ""))) fail(at("order"), "the form does not carry the urgent price");
  if (!(await page.locator("[data-order=form] .sv-chosen").count())) fail(at("order"), "the service's button did not fill the form");
  if (phone) await page.screenshot({ path: file("30-order-opened") });
  await page.locator("[data-order=form] [role=combobox]").click(); await page.waitForTimeout(300);
  await page.screenshot({ path: file("30-order-list") });
  await page.keyboard.press("Escape"); await page.waitForTimeout(200);
  await page.locator("[data-order=form] input[autocomplete=name]").fill(names[lang]);
  await page.locator("[data-order=form] input[autocomplete=email]").fill("ahmed@example.com");
  await page.locator("[data-order=form] textarea").fill(needs[lang]);
  await page.mouse.move(0, 0); /* not under the send button: it would be measured in its hover colour */ await still(); await settle(); await look("order");
  await page.locator("#order").screenshot({ path: file("31-order-form") });
  await page.locator("#claim-review").screenshot({ path: file("30-card-urgent") });
  await page.locator("[data-cta=order-submit]").click();
  await page.locator("[data-order=sent]").waitFor({ timeout: 10_000 }).catch(() => fail(at("order"), "nothing after sending"));
  await settle(); await look("order-sent");
  // the buyer sees that the request arrived without scrolling, and not under the header
  const answered = await page.locator("[data-order=sent] h2").evaluate(el => { const box = el.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, screen: innerHeight }; });
  if (answered.top < 60 || answered.bottom > answered.screen) fail(at("order"), `the answer stands outside the screen: ${Math.round(answered.top)} of ${answered.screen} px`);
  await page.screenshot({ path: file("33-order-sent-screen") });
  await page.locator("#order").screenshot({ path: file("32-order-sent") });
  // an AI service in development: a notice, not an order
  await open("/services/ai");
  if (!FLAT_OPEN.includes("AI_VISIBILITY")) { // once it opens nothing on the list is left to be told of
  await page.locator("#ai-visibility [data-cta=tell-me]").click(); await page.waitForTimeout(400);
  await still(); await look("ai-tell-me");
  await page.locator("#order").screenshot({ path: file("33-ai-tell-me") });
  }
  // the two sample websites: what the visitor chose is in the message, which is shown and sent to nobody
  if (lang !== "ur") for (const id of ["restaurant", "clinic"]) {
    await open(`/store/samples/site/${id}/index.html`); if (lang === "en") { await page.locator(".lang").first().click(); await page.waitForTimeout(200); }
    await page.screenshot({ path: file(`97-site-${id}`) });
    if (id === "restaurant") { await page.locator(".add").first().click(); await page.locator(".add").first().click(); await page.locator("#send").click(); }
    else { await page.locator("#n").fill(lang === "en" ? "Example" : "سارة"); await page.locator("#f button[type=submit], #f button:not([type])").first().click(); }
    await page.waitForTimeout(300); const said = await page.locator("#wam").textContent(); await page.screenshot({ path: file(`98-site-${id}-message`) });
    if (!(id === "restaurant" ? /^2 × /m : lang === "en" ? /Example/ : /سارة/).test(said ?? "") || !(await page.locator("#wa").evaluate(box => box.open))) fail(at(`site ${id}`), `the message is not shown: ${said}`);
    if (errors.length) fail(at(`site ${id}`), errors.join(" | ")); const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (over > 0) fail(at(`site ${id}`), `${over} px wider than the screen`);
  }
  // the free CV names our own CV at 49 under its title, with a button to its page (coordinator, 2026-12-31)
  if (lang !== "ur" && FLAT_OPEN.includes("CV_WRITING")) {
    await open(`/free/cv${lang === "en" ? "?lang=en" : ""}`); await page.evaluate(() => document.documentElement.setAttribute("data-cv-service", "open")); /* scripts/build-vercel.mjs writes it; this server has the page as it stands in the repository */ await page.screenshot({ path: file("99-free-cv") });
    const paid = page.locator("#paid-top"); if (!(await paid.isVisible()) || !/^\/services\/cv\?/.test(await paid.getAttribute("href")) || !(await page.locator(".hero .paid b").innerText()).includes("49")) fail(at("free-cv"), "no way from the free CV to ours at 49");
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (wide > 0) fail(at("free-cv"), `${wide} px wider than the screen`);
  }
  await context.close();
} }));
await browser.close();
writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ hard, report }, null, 1));
console.log(`services: ${report.length} records, ${hard} hard failures`);
process.exit(hard ? 1 : 0);
