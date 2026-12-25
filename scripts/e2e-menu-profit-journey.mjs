// Menu Profit buyer journey (coordinator 2026-12-25: v7 passed quality and beat the strong AI; the owner named it the first product of the purchase test).
// Walked in a real browser against the production build, on a phone (390 px) and on a computer (1440 px), as a visitor with no account:
//
//   the store's Menu Profit page: the sale is held (a free try, the price shown as it is, no payment panel), and its scene shows the sample's month from two
//   dated periods and the top five of «ماذا أغيّر» → «try» opens the tool in the browser → the visitor pastes a sales list, places the one name the menu does
//   not have, saves it as 22 to 31 December → the month counts those 10 days → the same days cannot be saved twice → «ماذا أغيّر» opens on its first move,
//   in riyals.
//
// Nothing is sent to the server: the tool works in the visitor's browser. No database row is written. Every name is the tool's own sample menu.
//
//   . env as scripts/e2e-zde-journey.mjs   pnpm build   node --import tsx scripts/e2e-menu-profit-journey.mjs   OUT_DIR=./menu-profit-journey-out
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ownFileOpen, saleOpen } from "../shared/storeCatalog.ts";

const OPEN = ownFileOpen("MENU_PROFIT");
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
  if (OPEN) await page.route(/\/tools\/menu-profit\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, "$1") }); });
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  const shot = name => page.screenshot({ path: path.join(OUT_DIR, `${v}-${name}.png`), fullPage: true });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // 1. the store's page
  await page.goto(`${BASE_URL}/products/menu-profit`);
  const scene = page.locator("[data-scene=menu-profit]");
  check(`${v}: the page shows the tool at work, with the month from two dated periods and five moves`, await waitFor(async () => (await scene.locator(".sc-mp-month li").count()) === 2 && (await scene.locator(".sc-mp-moves li").count()) === 5));
  check(`${v}: the sale is held: no payment panel and no subscribe button, a form to leave a number`, (await page.locator('[data-cta="subscribe"], #buy').count()) === 0 && (await page.locator('[data-cta="sale-held-lead"]').count()) > 0);
  check(`${v}: the page fits the screen`, (await overflow()) <= 1, await overflow());
  await shot("1-product-page");

  // 2. «try» opens the tool in the browser
  await page.locator('[data-cta="try-tool"]').first().click();
  check(`${v}: «try» opens Menu Profit in the browser`, await waitFor(async () => /\/tools\/menu-profit\//.test(page.url()) && await page.locator("#tab-sales").isVisible()), page.url());
  check(`${v}: the tool is open to the visitor's own figures`, OPEN && (await page.locator("html[data-own=closed]").count()) === 0);
  check(`${v}: the dish-by-channel table keeps its own heading, and the month keeps its own`, (await page.locator('h2.card-h [data-t="mTitle"]').innerText()) === "ربح الطبق الواحد في كل قناة" && (await page.locator('[data-t="moTitle"]').textContent()) === "الشهر من فتراته");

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
await browser.close();
const failed = checks.filter(c => !c.ok).length;
console.log(`${checks.length - failed} of ${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
