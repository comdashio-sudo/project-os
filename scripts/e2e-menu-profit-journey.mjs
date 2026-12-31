// Menu Profit buyer journey (coordinator 2026-12-25: v7 passed quality and beat the strong AI; the owner named it the first product of the purchase test).
// Walked in a real browser against the production build, on a phone (390 px) and on a computer (1440 px), as a visitor with no account:
//
//   the store's Menu Profit page: the sale is held (a free try, the price shown as it is, no payment panel), and its scene shows the sample's month from two
//   dated periods and the top five of «ماذا أغيّر» → «try» opens the tool in the browser → the visitor pastes a sales list, places the one name the menu does
//   not have, saves it as 22 to 31 December → the month counts those 10 days → the same days cannot be saved twice → «ماذا أغيّر» opens on its first move,
//   in riyals.
//
// Nothing is sent to the server: the tool works in the visitor's browser. Every name is the tool's own sample menu.
//
// Then the three purchase lines (coordinator 2026-12-25), with DATABASE_URL naming project_os_integration_test: a synthetic buyer with a paid row in
// product_tool_purchases opens the tool and finds the full version unlocked by the server's answer (no lock, Excel downloads); a reload and a second browser
// signed in to the same account are unlocked too; after the row is marked cancelled (a refund; the table allows paid or cancelled, drizzle/0080) the next load is the free try again. That row and the buyer are the
// only writes, both removed at the end.
//
//   . env as scripts/e2e-zde-journey.mjs   pnpm build   node --import tsx scripts/e2e-menu-profit-journey.mjs   OUT_DIR=./menu-profit-journey-out
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import pg from "pg";
import { sdk } from "../server/_core/sdk.ts";
import { ownFileOpen, saleOpen } from "../shared/storeCatalog.ts";

const OPEN = ownFileOpen("MENU_PROFIT"), ON_SALE = saleOpen("MENU_PROFIT");
// the mark the site's build leaves on the tool's page: open to own figures, and on sale when it is (scripts/build-vercel.mjs)
const MARK = ON_SALE ? '$1 data-sale="open"' : "$1";
console.log(`Menu Profit is ${OPEN ? "open" : "closed"} to buyers' own figures and ${saleOpen("MENU_PROFIT") ? "on sale" : "not on sale"} (shared/storeCatalog.ts)`);
const PORT = Number(process.env.MENU_PROFIT_JOURNEY_PORT ?? 3334);
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = process.env.OUT_DIR ?? "./menu-profit-journey-out";
if (!process.env.SERVER_DATABASE_URL) { console.error("SERVER_DATABASE_URL (the restricted application role) is required."); process.exit(2); }
if (new URL(process.env.SERVER_DATABASE_URL).pathname !== "/project_os_integration_test") { console.error("Refusing to run: SERVER_DATABASE_URL must name project_os_integration_test."); process.exit(2); }
mkdirSync(OUT_DIR, { recursive: true });
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/")("playwright");
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM ?? undefined;

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: Boolean(ok) }); console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`); };
const waitFor = async (condition, ms = 20000) => { const until = Date.now() + ms; while (Date.now() < until) { if (await condition().catch(() => false)) return true; await new Promise(resolve => setTimeout(resolve, 150)); } return false; };

const server = spawn(process.execPath, ["dist/index.js"], { env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), DATABASE_URL: process.env.SERVER_DATABASE_URL } });
let serverLog = ""; server.stdout.on("data", chunk => { serverLog += chunk; }); server.stderr.on("data", chunk => { serverLog += chunk; });
process.on("exit", () => server.kill("SIGTERM"));
for (let i = 0; i < 100; i++) {
  try { if ((await fetch(`${BASE_URL}/healthz`)).ok) break; } catch { /* not up yet */ }
  await new Promise(resolve => setTimeout(resolve, 200));
  if (i === 99) { console.error("server did not start:\n" + serverLog.slice(-600)); process.exit(1); }
}

const browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
const SIZES = [{ label: "390", viewport: { width: 390, height: 844 } }, { label: "1440", viewport: { width: 1440, height: 900 } }];
for (const { label: v, viewport } of SIZES) {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  // `pnpm build` leaves every tool page closed as committed; the site's build (scripts/build-vercel.mjs) opens the ones the catalogue opens, and so does this
  if (OPEN) await page.route(/\/tools\/menu-profit\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, MARK) }); });
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  const shot = name => page.screenshot({ path: path.join(OUT_DIR, `${v}-${name}.png`), fullPage: true });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // 1. the store's page
  await page.goto(`${BASE_URL}/products/menu-profit`);
  const scene = page.locator("[data-scene=menu-profit]");
  check(`${v}: the page shows the tool at work, with the month from two dated periods and five moves`, await waitFor(async () => (await scene.locator(".sc-mp-month li").count()) === 2 && (await scene.locator(".sc-mp-moves li").count()) === 5));
  // sold once by bank transfer since 2026-12-31 (components/store/onceSale.ts); the first branch is the page while its sale is held
  if (!ON_SALE) check(`${v}: the sale is held: no payment panel and no subscribe button, a form to leave a number`, (await page.locator('[data-cta="subscribe"], #buy').count()) === 0 && (await page.locator('[data-cta="sale-held-lead"]').count()) > 0);
  else check(`${v}: on sale once by transfer: three steps, one form, no subscribe button`, (await page.locator('[data-cta="subscribe"], [data-cta="sale-held-lead"]').count()) === 0 && (await page.locator('#buy [data-payment="transfer-once"] li').count()) === 3 && (await page.locator('#buy [data-lead-form="MENU_PROFIT"]').count()) === 1);
  check(`${v}: the page fits the screen`, (await overflow()) <= 1, await overflow());
  await shot("1-product-page");

  // 2. «try» opens the tool in the browser
  await page.locator('[data-cta="try-tool"]').first().click();
  check(`${v}: «try» opens Menu Profit in the browser`, await waitFor(async () => /\/tools\/menu-profit\//.test(page.url()) && await page.locator("#tab-sales").isVisible()), page.url());
  check(`${v}: the tool is open to the visitor's own figures`, OPEN && (await page.locator("html[data-own=closed]").count()) === 0);
  check(`${v}: the dish-by-channel table keeps its own heading, and the month keeps its own`, await waitFor(async () => (await page.locator('h2.card-h [data-t="mTitle"]').textContent()) === "ربح الطبق الواحد في كل قناة" && (await page.locator('[data-t="moTitle"]').textContent()) === "الشهر من فتراته"), [await page.locator('h2.card-h [data-t="mTitle"]').textContent(), await page.locator('[data-t="moTitle"]').textContent()]);

  // 2b. the answer stays at the foot of the screen and moves with a figure; the price sits under the figures (critic, 2026-12-25)
  const stick = page.locator("#stickA");
  check(`${v}: the menu's monthly profit is at the foot of the screen from the first second`, await waitFor(async () => /\d/.test(await stick.innerText()) && await stick.isVisible()), await stick.innerText().catch(() => ""));
  const before = await stick.innerText();
  const priceField = page.locator('input[data-path$=".price"]').first();
  await priceField.fill("45"); await priceField.dispatchEvent("input");
  check(`${v}: changing a dish's price changes the figure at the foot of the screen, with no scrolling`, await waitFor(async () => (await stick.innerText()) !== before), [before, await stick.innerText().catch(() => "")]);
  const listed = (await (await fetch(`${BASE_URL}/api/trpc/storeCommerce.storefront`)).json())?.result?.data?.json?.items?.find(item => item.sku === "MENU_PROFIT");
  const riyals = h => (h % 100 === 0 ? String(h / 100) : (h / 100).toFixed(2));
  check(`${v}: under the figures, the full version's price from the store's list, with VAT first, and whether the sale is open`, Boolean(listed) && await waitFor(async () => { const t = await page.locator("#mpPrice").innerText(); const net = t.indexOf(riyals(listed.amountHalalas) + " ر.س قبل"), gross = t.indexOf(riyals(listed.amountHalalas + listed.vatHalalas)); return net > 0 && gross >= 0 && gross < net && /لم يُفتح/.test(t) === !ON_SALE; }), listed);
  // the free figures end on the paid work: the page about his sales first, then the menu's design, each with its price from the store's list and its page (2026-12-30)
  check(`${v}: under the figures, the sales page then the menu design, each with a price and a link to its page`, await waitFor(async () => { const said = await page.locator("#free-to-sales, #free-to-menu").allInnerTexts(), to = await page.locator("[data-cta^='free-to-']").evaluateAll(all => all.map(a => a.getAttribute("href").split("?")[0])); return to.join() === "/services/sales-analysis,/services/menu" && said.every(t => /شامل الضريبة/.test(t) && /\d/.test(t)); }), await page.locator("#free-to-sales, #free-to-menu").allInnerTexts().catch(() => ""));
  await page.locator("#tab-recipe").click().catch(() => {});

  // 3. a pasted sales list saved as 22 to 31 December
  await page.locator("#tab-sales").click();
  const names = await page.evaluate(() => window.MenuProfitPage.state().dishes.map(d => d.name.ar));
  const list = names.map((name, k) => `${name}\t${(k + 2) * 41}`).join("\n") + "\nمشروب الضيافة\t30\nالإجمالي\t9999";
  await page.locator("#salesText").fill(list); await page.locator("#salesRead").click();
  check(`${v}: every dish's name is matched, the total line is left out, one name asks to be placed`, await waitFor(async () => /\b1 تحتاجك/.test(await page.locator(".scount").innerText())), await page.locator(".scount").innerText().catch(() => ""));
  await page.locator("[data-splace]").first().selectOption("-");
  await page.locator("#salesStart").fill("2026-12-22"); await page.locator("#salesStart").dispatchEvent("change");
  await page.locator("#salesEnd").fill("2026-12-31"); await page.locator("#salesEnd").dispatchEvent("change");
  await page.locator("#salesApply").click();
  check(`${v}: the month counts the period's real days (10 of 31)`, await waitFor(async () => /10 أيام/.test(await page.locator("#monthOut").innerText())), await page.locator("#monthOut").innerText().catch(() => ""));
  await shot("2-period-saved");

  // 4. the same days cannot be counted twice
  await page.locator("#salesText").fill(list); await page.locator("#salesRead").click();
  await page.locator("#salesStart").fill("2026-12-29"); await page.locator("#salesStart").dispatchEvent("change");
  await page.locator("#salesEnd").fill("2026-12-31"); await page.locator("#salesEnd").dispatchEvent("change");
  check(`${v}: a second list on 29 to 31 December names the days already saved and cannot be saved`, await waitFor(async () => (await page.locator('#salesOut [role="alert"]').isVisible()) && await page.locator("#salesApply").isDisabled()));

  // 5. «ماذا أغيّر» opens on its first move, in riyals
  await page.locator("#tab-moves").click();
  const first = page.locator("#movesOut > li").first();
  check(`${v}: «ماذا أغيّر» opens on its first move, with its riyals and its exact value`, await waitFor(async () => /ر\.س/.test(await first.locator(".g").innerText()) && /بالضبط/.test(await first.innerText())), await first.innerText().catch(() => ""));
  check(`${v}: five moves show first, the rest behind «اعرض الباقي»`, (await page.locator("#movesOut > li:not(.more):not(.sep)").count()) >= 5 && (await page.locator("#movesMore").count()) === 1);
  check(`${v}: the tool fits the screen`, (await overflow()) <= 1, await overflow());
  await shot("3-what-to-change");
  check(`${v}: no page error on the way`, errors.length === 0, errors);
  await context.close();
}

// ---- Profit Lens and the held form (critic, 2026-12-25): the answer at the foot of the screen from the first second, moving with the price; the price under
// the result from the store's list; no «preview» line at the foot; and the price beside «the price shown» on the product page's form, for both held tools
{
  const listedOf = async sku => (await (await fetch(`${BASE_URL}/api/trpc/storeCommerce.storefront`)).json())?.result?.data?.json?.items?.find(item => item.sku === sku);
  const riyals = h => (h % 100 === 0 ? String(h / 100) : (h / 100).toFixed(2));
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  await page.route(/\/tools\/profit-lens\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, "$1") }); });
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  await page.goto(`${BASE_URL}/tools/profit-lens/index.html`);
  const stick = page.locator("#stickV");
  check("Profit Lens 390: what is left per order is at the foot of the screen from the first second, from the example", await waitFor(async () => /\d/.test(await stick.innerText()) && await stick.isVisible()), await stick.innerText().catch(() => ""));
  const before = await stick.innerText();
  await page.locator("#price").fill("150"); await page.locator("#price").dispatchEvent("input");
  check("Profit Lens 390: changing the price from 100 to 150 changes it, with no scrolling", await waitFor(async () => (await stick.innerText()) !== before), [before, await stick.innerText().catch(() => "")]);
  const lens = await listedOf("PROFIT_LENS");
  check("Profit Lens 390: under the result, the full version's price from the store's list, with VAT first, and that the sale is not open yet", Boolean(lens) && await waitFor(async () => { const t = await page.locator("#plPrice").innerText(); const net = t.indexOf(riyals(lens.amountHalalas) + " ر.س قبل"), gross = t.indexOf(riyals(lens.amountHalalas + lens.vatHalalas)); return net > 0 && gross >= 0 && gross < net && /لم يُفتح/.test(t); }), lens);
  check("Profit Lens 390: the foot no longer calls it a preview, and keeps the tax disclaimer", !/نموذج تجريبي/.test(await page.locator("footer").innerText()) && /ليست استشارة ضريبية/.test(await page.locator("footer").innerText()));
  check("Profit Lens 390: no page error", errors.length === 0, errors);
  for (const [slug, sku] of [["profit-lens", "PROFIT_LENS"], ["menu-profit", "MENU_PROFIT"]].filter(([, sku]) => !saleOpen(sku))) {
    await page.goto(`${BASE_URL}/products/${slug}#lead`);
    const listed = await listedOf(sku), held = page.locator('[data-own-file="held"] [data-held-price]');
    check(`${slug} page 390: the held form shows the price beside «the price shown», with VAT first`, Boolean(listed) && await waitFor(async () => { const t = (await held.innerText()).replace(/[\u2066-\u2069]/g, ""); const gross = t.indexOf(riyals(listed.amountHalalas + listed.vatHalalas) + " ريال"), net = t.indexOf("(" + riyals(listed.amountHalalas) + " ريال"); return gross >= 0 && net > gross; }), await held.innerText().catch(() => ""));
  }
  await page.screenshot({ path: path.join(OUT_DIR, "5-held-form-price.png"), fullPage: false });
  await context.close();
}

// ---- Smart Compare 26e (quality passed, coordinator 2026-12-27): open to the buyer's own quotes as a free try, the sale held, its example worked out
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  check("Smart Compare: open to the buyer's own quotes and not on sale (shared/storeCatalog.ts)", ownFileOpen("SMART_COMPARE") && !saleOpen("SMART_COMPARE"));
  await page.goto(`${BASE_URL}/products/smart-compare`);
  check("Smart Compare page 390: the product page offers the free try and shows the held sale with the price, VAT first", await waitFor(async () => (await page.locator('[data-own-file="held"] [data-held-price]').count()) > 0));
  // the build opens the page from the catalog (scripts/build-vercel.mjs); this local server serves it as committed, so the journey opens it the same way
  if (ownFileOpen("SMART_COMPARE")) await page.route(/\/tools\/smart-compare\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, "$1") }); });
  await page.goto(`${BASE_URL}/tools/smart-compare/`);
  check("Smart Compare 390: the page is open to the visitor's own quotes", await waitFor(async () => (await page.locator("html[data-own=closed]").count()) === 0 && await page.locator("#quote").isVisible() && !(await page.locator("#quote").evaluate(el => el.readOnly))));
  check("Smart Compare 390: the ways in for the visitor's own quotes are there (start button, add supplier)", await waitFor(async () => await page.locator("#startOwn").isVisible() && await page.locator("#addSup").isVisible()));
  // 28 December: a sample supplier the reader could not read left the example with no result, and «some text is there» did not notice
  for (const preset of ["build", "food"]) {
    await page.locator(`[data-preset=${preset}]`).click();
    check(`Smart Compare 390: the ready example «${preset}» names the best supplier and its total`, await waitFor(async () => (await page.locator(".kpi").count()) >= 3 && /\d{1,3},\d{3}/.test(await page.locator(".kpi").first().innerText())), (await page.locator(".kpi").allInnerTexts().catch(() => [])).join(" | ").slice(0, 160));
  }
  check("Smart Compare 390: the Excel library is not loaded with the page", !(await page.evaluate(() => Boolean(window.XLSX))));
  check("Smart Compare 390: no page error", errors.length === 0, errors);
  await page.screenshot({ path: path.join(OUT_DIR, "6-smart-compare.png"), fullPage: false });
  await context.close();
}

// ---- Smart Compare on the visitor's own quotes, as it opens (critic's messy quotes, 2026-12-26): every term its own number, nothing dropped
// unseen, no item without a quantity and a price, and no recommendation while anything waits. The page is opened here as the build will open it.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "en-US" });
  await context.addInitScript(() => { try { localStorage.setItem("dk-lang", "en"); } catch { /* the page falls back */ } });
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  await page.route(/\/tools\/smart-compare\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, "$1") }); });
  await page.goto(`${BASE_URL}/tools/smart-compare/`);
  await page.locator("#startOwn").click();
  const tabs = page.locator("#stabs [role=tab]"), say = async sel => (await page.locator(sel).innerText()).replace(/\s+/g, " ");
  const quote = async (i, text) => { await tabs.nth(i).click(); await page.locator("#quote").fill(text); await page.waitForTimeout(900); };
  await quote(0, "Rebar 12 mm - 5,000 kg - 2.38 SR/kg\nOPC cement 50kg bags: 10 ton, 320 per ton\nPaint white interior 18 ltr, 40 pails, 5,000 total\nExcl VAT. Delivery 10 days. Payment 45 days");
  check("Own quotes 390: each term takes its own number (delivery 10, payment 45)", await page.locator("#mDel").inputValue() === "10" && await page.locator("#mPay").inputValue() === "45");
  check("Own quotes 390: the line read as not an item is shown, not dropped", /could not read/.test(await say("#readout")) && /Paint white interior/.test(await say("#readout [data-unread]")));
  check("Own quotes 390: no recommendation while a line waits", (await page.locator("#plans [data-hold]").count()) === 1 && !/Recommended/.test(await say("#plans")));
  await quote(1, "Rebar 12mm 5000 kg x 2.30 = 11,500\nOPC cement 50kg 200 bags x 16 = 3,200\nWhite interior paint 18L 40 pails x TBC\nDelivery in 5 days, payment after 30 days");
  check("Own quotes 390: «Delivery in 5 days, payment after 30 days» is delivery 5 and payment 30", await page.locator("#mDel").inputValue() === "5" && await page.locator("#mPay").inputValue() === "30");
  check("Own quotes 390: an item priced later («TBC») is listed as having no price, never dropped", (await page.locator("#readout [data-priceless]").count()) === 1 && /TBC/.test(await say("#readout [data-priceless]")));
  await page.locator("#readout [data-priceless] [data-rpick]").first().click();
  check("Own quotes 390: a line added with no price opens for its quantity and price, and counts for nothing until then", (await page.locator('#readout .rl.open input[data-k="price"]').count()) === 1 && (await page.locator("#readout [data-no-price]").count()) === 1 && (await page.locator("#plans [data-hold]").count()) === 1);
  for (const [k, v] of [["qty", "40"], ["price", "118"]]) { const box = page.locator(`#readout .rl.open input[data-k="${k}"]`); await box.fill(v); await box.dispatchEvent("change"); await page.waitForTimeout(400); }
  // quality 2026-12-26: «Add as an item» filled quantity and price by guess and counted them. Now the boxes stay empty, our reading is a
  // marked suggestion out of the sums, and the line's own figures can be tapped
  await tabs.nth(0).click(); await page.waitForTimeout(300);
  await page.locator("#readout [data-unread] [data-rpick]").first().click(); await page.waitForTimeout(300);
  const qBox = page.locator('#readout .rl.open input[data-k="qty"]'), pBox = page.locator('#readout .rl.open input[data-k="price"]');
  check("Own quotes 390: a line the buyer adds is never filled in by guess: empty boxes, the line itself shown, no suggested figures, nothing counted", await qBox.inputValue() === "" && await pBox.inputValue() === "" && /Paint white interior/.test(await say("#readout .rl.open [data-line]")) && (await page.locator("#readout [data-sug], #readout [data-rsug]").count()) === 0 && (await page.locator("#plans [data-hold]").count()) === 1);
  await page.locator('#readout [data-tap="qty"] [data-v="40"]').click(); await page.waitForTimeout(300);
  await page.locator('#readout [data-tap="price"] [data-v="5000"]').click(); await page.waitForTimeout(300);
  check("NEGATIVE Own quotes 390: tapped 40 × 5,000 is not the 5,000 total the line prints, so the line stays open and nothing is recommended", (await page.locator("#readout [data-mis-line]").count()) === 1 && (await page.locator("#plans [data-hold]").count()) === 1 && /match/.test(await say("#plans [data-hold]")));
  await pBox.fill("125"); await pBox.dispatchEvent("change"); await page.waitForTimeout(400);
  check("Own quotes 390: 40 tapped and 125 typed equal the line's 5,000: the line counts", (await page.locator("#readout [data-mis-line]").count()) === 0 && (await page.locator("#readout [data-mismatch]").count()) === 0);
  // the buyer taps each remaining line's own figures, as in their quote
  const TRUE = [[/Rebar 12 mm/, "5000", "2.38"], [/OPC cement 50kg bags/, "10", "320"]];
  const takeAll = async () => { for (let g = 0; g < 12; g++) { const line = page.locator("#readout [data-rpick]").first(); if (!(await line.count())) break; const text = await line.innerText(); await line.click(); await page.waitForTimeout(250);
    const open = page.locator('#readout .rl.open input[data-k="qty"]'); if (!(await open.count()) || (await open.inputValue()) !== "") continue;
    const f = TRUE.find(([re]) => re.test(text)); if (!f) continue;
    await page.locator(`#readout [data-tap="qty"] [data-v="${f[1]}"]`).click(); await page.waitForTimeout(250); await page.locator(`#readout [data-tap="price"] [data-v="${f[2]}"]`).click(); await page.waitForTimeout(250); } };
  await takeAll(); await tabs.nth(1).click(); await page.waitForTimeout(300); await takeAll();
  await page.locator("#rtabs [role=tab]").nth(1).click();
  for (let g = 0; g < 12; g++) { const card = page.locator("#links [data-ok]").first(); if (!(await card.count())) break; await card.click(); await page.waitForTimeout(150); }
  const plans = await say("#plans");
  const rec = Number(((plans.match(/Recommended\D*?SAR ([\d,]+)/) || [])[1] || "0").replace(/,/g, ""));
  check("Own quotes 390: once every line is read and every card confirmed, the recommendation is a real total, never SAR 0", (await page.locator("#plans [data-hold]").count()) === 0 && rec > 0, [rec, plans.slice(0, 120)]);
  check("Own quotes 390: no page error", errors.length === 0, errors);
  await page.screenshot({ path: path.join(OUT_DIR, "7-smart-compare-own.png"), fullPage: false });
  await context.close();
}

// ---- the three purchase lines: unlocked by the server's answer, on reload and on a second device, and closed again after a refund
if (process.env.DATABASE_URL) {
  if (new URL(process.env.DATABASE_URL).pathname !== "/project_os_integration_test") { console.error("Refusing to run: DATABASE_URL must name project_os_integration_test."); process.exit(2); }
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const stamp = Date.now().toString(36), openId = `mp-buyer-${stamp}`, email = `mp-buyer-${stamp}@example.test`, ref = `mp-journey-${stamp}`;
  await pool.query("INSERT INTO users (open_id, name, email, login_method, role) VALUES ($1, $2, $3, 'test', 'user')", [openId, "MP buyer", email]);
  const { rows: [user] } = await pool.query("SELECT id FROM users WHERE open_id = $1", [openId]);
  await pool.query("INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status) VALUES (gen_random_uuid()::text, $1, 'MENU_PROFIT', 'mock', $2, 'paid')", [user.id, ref]);
  const token = await sdk.issueSession(openId, { name: "MP buyer" });
  const signedIn = async viewport => {
    const context = await browser.newContext({ viewport, locale: "ar-SA", timezoneId: "Asia/Riyadh", acceptDownloads: true });
    await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
    const page = await context.newPage(); page.setDefaultTimeout(20_000);
    if (OPEN) await page.route(/\/tools\/menu-profit\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, MARK) }); });
    const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
    const told = []; page.on("request", request => { if (/\/api\/trpc\/productTrials\.usedFullVersion/.test(request.url()) && request.method() === "POST") told.push(request.postData()); });
    await page.goto(`${BASE_URL}/tools/menu-profit/index.html`);
    return { context, page, errors, told };
  };
  const unlocked = page => waitFor(async () => (await page.locator("#dk-buy").isHidden()) && /جاهز|ready/i.test(await page.locator("[data-dk-status]").innerText()), 15000);
  const exports = async page => { const download = page.waitForEvent("download", { timeout: 10000 }).then(() => true, () => false); await page.locator("#btnExport").click(); return (await download) && await page.locator("#dk-modal").isHidden(); };
  const one = await signedIn({ width: 390, height: 844 });
  check("paid: the server's answer unlocks the full version (no lock on the page)", await unlocked(one.page));
  check("paid: the Excel file downloads with no purchase sheet", await exports(one.page));
  await one.page.locator("#btnExport").click(); await one.page.waitForTimeout(800);
  check("paid: the first full-version action tells the server once (productTrials.usedFullVersion, for the refund rule), and only once on the page", one.told.length === 1 && /MENU_PROFIT/.test(one.told[0] ?? ""), one.told);
  await one.page.reload();
  check("paid: still unlocked after a reload", await unlocked(one.page));
  const two = await signedIn({ width: 1440, height: 900 });
  check("paid: unlocked on a second browser signed in to the same account", await unlocked(two.page));
  await two.context.close();
  // a refund writes 'refunded' once migration 0089 is in (the payment thread's release); before it the table allows only 'paid' or 'cancelled'
  const { rows: [rule] } = await pool.query("SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'product_tool_purchases_status_check'");
  const refundStatus = /'refunded'/.test(rule?.def ?? "") ? "refunded" : "cancelled";
  console.log(`a refund is written as '${refundStatus}'`);
  await pool.query("UPDATE product_tool_purchases SET status = $2, updated_at = now() WHERE provider = 'mock' AND provider_ref = $1", [ref, refundStatus]);
  await one.page.reload();
  await one.page.waitForTimeout(2500);
  check("refunded: the next load is the free try again (the lock shows, Excel asks for the full version)", (await one.page.locator("#dk-buy").isVisible()) && !(await exports(one.page)) && await one.page.locator("#dk-modal").isVisible());
  check("paid lines: no page error", one.errors.length === 0, one.errors);
  await one.page.screenshot({ path: path.join(OUT_DIR, "4-after-refund.png"), fullPage: false });
  await one.context.close();
  await pool.query("DELETE FROM product_tool_purchases WHERE provider = 'mock' AND provider_ref = $1", [ref]);
  await pool.query("DELETE FROM users WHERE id = $1", [user.id]).catch(() => { /* a session row may hold it; the test database is thrown away */ });
  await pool.end();
} else console.log("DATABASE_URL not set: the three purchase lines were not walked");

// 4. the page opens still on a computer, and the Excel library waits until it is needed (critic 2026-12-25: CLS 1.35 at 1440, 3.1 s on a weak phone)
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-SA" });
  const page = await context.newPage();
  await page.addInitScript(() => { window.__cls = 0; window.__shifts = []; new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) { window.__cls += entry.value; window.__shifts.push([Math.round(entry.startTime), +entry.value.toFixed(3), ...(entry.sources || []).map(source => source.node ? (source.node.id ? "#" + source.node.id : source.node.nodeName + "." + String(source.node.className || "").split(" ")[0]) : "?")]); } }).observe({ type: "layout-shift", buffered: true }); });
  await page.goto(`${BASE_URL}/tools/menu-profit/`, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  const cls = await page.evaluate(() => window.__cls);
  check("1440: the tool opens without jumping (layout shift under 0.1)", cls < 0.1, [cls, await page.evaluate(() => window.__shifts)]);
  check("1440: the Excel library is not part of the page's first load", await page.evaluate(() => !performance.getEntriesByType("resource").some(entry => /xlsx\.full\.min\.js/.test(entry.name) && entry.startTime < performance.timing.loadEventStart - performance.timing.navigationStart)));
  await context.close();
}
// 5. a pasted waste % (critic on the live store, 2026-12-26): «٢٠٪» is 20, and a bare 0.2 (Excel keeps 20% as 0.2) is asked before anything is imported
if (OPEN) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  await page.route(/\/tools\/menu-profit\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, MARK) }); });
  await page.goto(`${BASE_URL}/tools/menu-profit/`, { waitUntil: "load" });
  const head = "الطبق\tسعر الصالة\tالمبيعات الشهرية\tالتغليف\tالمكون\tسعر العبوة\tحجم العبوة\tوحدة العبوة\tالكمية\tالوحدة\tالهدر %";
  const paste = async waste => { if (await page.locator("#impPanel").isHidden()) await page.locator("#btnImport").click(); await page.locator("#impText").fill(head + "\nدجاج مشوي\t32\t300\t2\tصدر دجاج\t30\t1\tكغ\t150\tغ\t" + waste); await page.locator("#impRead").click(); };
  const wasteNow = async () => { await page.locator("#impPanel").waitFor({ state: "hidden" }); await page.locator('[data-tab="recipe"]').first().click().catch(() => {}); return page.locator('[data-f="waste"], input[data-k="waste"]').first().inputValue().catch(() => ""); };
  await paste("٢٠٪");
  check("Waste 390: «٢٠٪» pasted is read with no question", await waitFor(async () => (await page.locator("#impCheck [data-rc-confirm]").count()) > 0 && (await page.locator("#impCheck [data-rc-style]").count()) === 0));
  await page.locator('#impCheck [data-rc-confirm="1"]').click(); await page.locator("#impGo").click();
  const w1 = await wasteNow();
  check("Waste 390: the imported ingredient keeps 20 as its waste %", /^20$/.test(w1.trim()), w1);
  await paste("0.2");
  check("Waste 390: a bare 0.2 asks 20% or 0.2% before anything can be imported", await waitFor(async () => (await page.locator('#impCheck [data-rc-style="frac"]').count()) === 1 && /20%/.test(await page.locator('#impCheck [data-rc-style="frac"]').innerText())) && await page.locator("#impGo").isDisabled());
  await page.locator('#impCheck [data-rc-style="frac"]').click();
  await waitFor(async () => (await page.locator("#impCheck [data-rc-confirm]").count()) > 0);
  await page.locator('#impCheck [data-rc-confirm="1"]').click(); await page.locator("#impGo").click();
  const w2 = await wasteNow();
  check("Waste 390: answered as Excel's 20%, the waste is 20", /^20$/.test(w2.trim()), w2);
  check("Waste 390: no page error", errors.length === 0, errors);
  await context.close();
}
// 6. saved months (owner 2026-12-26: a saved December of 70 became 90 after a price edit, and a file with a repeated period gave 140): the file route
// in a real browser. A saved period keeps its figures after an edit and after the file is saved and opened again; a file whose periods share days
// is refused; a period saved before periods kept their own menu says so.
if (OPEN) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ar-SA", timezoneId: "Asia/Riyadh", acceptDownloads: true });
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  await page.route(/\/tools\/menu-profit\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, MARK) }); });
  await page.goto(`${BASE_URL}/tools/menu-profit/`, { waitUntil: "load" });
  const fileOf = (variant) => page.evaluate((v) => {
    const E = window.MenuEngine, s = E.blankMenu("ar"); s.vatRegistered = false;
    s.channels = s.channels.filter(c => c.kind === "dine").map(c => Object.assign(c, { share: 100, payment: 0, uplift: 0 }));
    s.dishes = [{ id: "d1", name: "شاورما", price: 17, qty: 10, packaging: 0, labour: 0, chPrice: {}, off: {}, ingredients: [{ id: "g1", name: "دجاج", packPrice: 10, packSize: 1, packUnit: "pc", qty: 1, unit: "pc", waste: 0 }] }];
    const w = { id: "p1", start: "2026-12-01", end: "2026-12-31", qty: { d1: 10 }, menu: E.snapMenu(s), saved: "2026-12-26" };
    s.weeks = v === "legacy" ? [{ id: "p1", start: "2026-12-01", end: "2026-12-31", qty: { d1: 10 } }] : v === "twice" ? [w, JSON.parse(JSON.stringify(w))] : v === "overlap" ? [w, Object.assign(JSON.parse(JSON.stringify(w)), { id: "p2", start: "2026-12-15" })] : [w];
    return JSON.stringify({ kind: "dashio-menu-profit", v: 7, saved: "2026-12-26", S: s });
  }, variant);
  const open = async (text) => { await page.locator("#fileLoad").setInputFiles({ name: "menu-profit.json", mimeType: "application/json", buffer: Buffer.from(text, "utf8") }); await page.waitForTimeout(600); };
  const monthTotal = async () => { await page.locator("#tab-sales").click(); await page.waitForTimeout(300); return page.locator("#monthOut .mtot small").innerText().catch(() => ""); };
  await page.locator("#tab-sales").click();
  await open(await fileOf("held"));
  const t1 = await monthTotal();
  check("Saved month 390: the file's December reads 70, kept as saved", /70/.test(t1) && (await page.locator("#monthOut [data-held]").count()) === 1, t1);
  await page.locator("#tab-recipe").click().catch(() => {}); await page.locator('[data-tab="recipe"]').first().click().catch(() => {});
  const price = page.locator('input[data-d="price"]').first(); await price.fill("19"); await price.dispatchEvent("change"); await page.waitForTimeout(400);
  const t2 = await monthTotal();
  const today = await page.locator(".mp-stick").innerText().catch(() => "");
  check("Saved month 390: after the selling price is edited to 19 (today's menu now earns 90), December still reads 70", /90/.test(today) && /70/.test(t2) && !/90/.test(t2), [today, t2]);
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#fileSave").click()]);
  const savedText = await (await download.createReadStream()).toArray().then(parts => Buffer.concat(parts).toString("utf8"));
  await open(savedText);
  const t3 = await monthTotal();
  check("Saved month 390: saved to a file and opened again, December still reads 70", /70/.test(t3), t3);
  for (const v of ["twice", "overlap"]) {
    await open(await fileOf(v));
    const msg = await page.locator("#fileMsg").innerText(), t4 = await monthTotal();
    check(`Saved month 390: a file with ${v === "twice" ? "the same period twice" : "periods sharing days"} is refused, nothing changes, never 140`, /مرتين/.test(msg) && /70/.test(t4) && !/140/.test(t4), [msg, t4]);
  }
  await open(await fileOf("legacy"));
  check("Saved month 390: a period saved before periods kept their menu says it has no record of that day's prices", (await page.locator("#monthOut [data-legacy]").count()) === 1);
  // critic 2026-12-26: wording only. A kept period carries no «today's prices» tag; an old one keeps it. A dine-in-only loss is not «on delivery».
  check("Saved month 390: the old period says «today's prices» (it has no record of its own)", (await page.locator("#monthOut [data-legacy]").count()) === 1 && /بأسعار اليوم/.test(await page.locator("#monthOut").innerText()));
  await open(await fileOf("held"));
  check("Saved month 390: a kept period does not also say «today's prices»", (await page.locator("#monthOut [data-held]").count()) === 1 && !/بأسعار اليوم/.test(await page.locator("#monthOut").innerText()));
  await page.locator("#tab-recipe").click().catch(() => {});
  // labour of 8 on a 17 dish costing 10: it loses 1 a dish, in the dining room, its only channel
  const lp = page.locator('input[data-d="labour"]').first(); await lp.fill("8"); await lp.dispatchEvent("change"); await page.waitForTimeout(400);
  const head = await page.locator("#kpis .kpi").nth(1).locator("span").innerText();
  check("Saved month 390: a loss made only in the dining room is headed as the dining room's, never «on delivery»", /الصالة/.test(head) && !/التوصيل/.test(head), [head, await page.locator("#kpis").innerText(), await lp.inputValue()]);
  const reading = (await page.locator("#ai").innerText()).replace(/\s+/g, " ");
  check("Saved month 390: «قراءة DASHIO» on a dine-in-only menu names the dining room for its loss and never delivery", /الصالة/.test(reading) && !/التوصيل/.test(reading), reading.slice(0, 300));
  check("Saved month 390: no page error", errors.length === 0, errors);
  await page.screenshot({ path: path.join(OUT_DIR, "8-saved-month.png"), fullPage: false });
  await context.close();
}
await browser.close();
const failed = checks.filter(c => !c.ok).length;
console.log(`${checks.length - failed} of ${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
