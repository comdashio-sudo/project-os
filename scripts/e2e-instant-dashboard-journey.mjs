// Instant Dashboard journey (coordinator, 2026-12-25: nothing in the checks opened this page, so a fault on it stayed unseen). In a real browser against the
// production build, on a phone (390 px) and on a computer (1440 px), as a visitor who is not signed in:
//
//   the product page (a free try, no payment, a form to leave a number) → its button opens the tool → the ready example of the café, its total,
//   and the rows of its tidy and messy files counted as the product page counts them
//   → «see what the second month is like»: six months, and the second month's total → the visitor's own file of the first month, its three costs left out,
//   and its total → the second month's file and its total → the full version says sale is not open and leads to the form → nothing was sent anywhere.
//
// Every total is compared twice: with the figure written here, and with a plain sum over the rows of the file, made here and not by the tool's engine.
//
// While the tool is off the store (shared/storeCatalog.ts STORE_REMOVED; owner, 2026-12-31) the journey is the other one: it is on no page, and every address
// it had leads to the products. Taking its id out of that list brings the walk above back.
//
//   . env as scripts/e2e-zde-journey.mjs   pnpm build   node --import tsx scripts/e2e-instant-dashboard-journey.mjs   OUT_DIR=./instant-dashboard-journey-out
//   INSTANT_DASHBOARD_JOURNEY_URL=http://…  walks the tool's page alone on a server that is already up (client/public is enough), with no database
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ownFileOpen, saleOpen, storeRemoved } from "../shared/storeCatalog.ts";

const ALONE = process.env.INSTANT_DASHBOARD_JOURNEY_URL;
const PORT = Number(process.env.INSTANT_DASHBOARD_JOURNEY_PORT ?? 3334);
const BASE_URL = ALONE ?? `http://localhost:${PORT}`;
const OUT_DIR = process.env.OUT_DIR ?? "./instant-dashboard-journey-out";
mkdirSync(OUT_DIR, { recursive: true });
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/")("playwright");
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM ?? undefined;
const OPEN = ownFileOpen("INSTANT_DASHBOARD");
const HELD = !saleOpen("INSTANT_DASHBOARD");
console.log(`Instant Dashboard is ${OPEN ? "open" : "closed"} to visitors' own files and ${HELD ? "not on sale" : "on sale"} (shared/storeCatalog.ts)`);

/** The café's figures: the whole example, June and July 2026. */
const EXAMPLE = 857_280, JUNE = 46_941, JULY = 42_838;
const COSTS = ["إيجار المحل", "رواتب", "مورد الحليب"];

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: Boolean(ok) }); console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`); };
const waitFor = async (condition, ms = 15_000) => { const until = Date.now() + ms; while (Date.now() < until) { if (await condition().catch(() => false)) return true; await new Promise(resolve => setTimeout(resolve, 150)); } return false; };

if (!ALONE) {
  if (!process.env.SERVER_DATABASE_URL) { console.error("SERVER_DATABASE_URL (the restricted application role) is required."); process.exit(2); }
  const server = spawn(process.execPath, ["dist/index.js"], { env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), DATABASE_URL: process.env.SERVER_DATABASE_URL, OWNER_EMAIL: "dashboard-owner@example.test" } });
  let log = ""; server.stdout.on("data", chunk => { log += chunk; }); server.stderr.on("data", chunk => { log += chunk; });
  process.on("exit", () => server.kill("SIGTERM"));
  const up = await waitFor(async () => (await fetch(`${BASE_URL}/healthz`)).ok, 20_000);
  if (!up) { console.error("server did not start:\n" + log.slice(-600)); process.exit(1); }
}

const browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
const number = text => Number(String(text ?? "").replace(/[^\d.]/g, ""));
const totalOf = page => page.locator("#kpis .lead1 b").textContent().then(number);
const totalIs = (page, value) => waitFor(async () => Math.abs((await totalOf(page)) - value) < 0.01);
const csv = rows => rows.map(row => row.map(cell => (cell === null ? "" : /[",\n]/.test(String(cell)) ? `"${String(cell).replaceAll('"', '""')}"` : cell)).join(",")).join("\n");
/** A plain sum of the last column over the rows that are not a cost: the tool's engine has no part in it. */
const sumOf = file => file.rows.slice(1).filter(row => !COSTS.includes(row[3])).reduce((sum, row) => sum + Number(row[row.length - 1]), 0);

const walk = async size => {
  const v = `${size.width}`;
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 600, hasTouch: size.width < 600, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await context.newPage(); page.setDefaultTimeout(15_000);
  // `pnpm build` leaves every tool page closed as committed; the site's build (scripts/build-vercel.mjs) opens the ones the catalogue opens, and so does this
  if (OPEN) await page.route(/\/tools\/instant-dashboard\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, "$1") }); });
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  const shot = name => page.screenshot({ path: path.join(OUT_DIR, `${name}-${v}.png`), fullPage: true });
  const fits = async name => check(`${v}: ${name} fits the screen`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  // the rows of the two example files as the product page counts them (the tool must say the very same lines)
  let said = null;
  try {
    if (ALONE) await page.goto(`${BASE_URL}/tools/instant-dashboard/?lang=ar`);
    else {
      await page.goto(`${BASE_URL}/products/instant-dashboard`);
      const go = page.locator('[data-cta="try-tool"]').first(); await go.waitFor();
      if (HELD) check(`${v}: the product page offers no payment, and a form to leave a number`, (await page.locator('[data-payment], [data-cta="request-subscription"], [data-cta="subscribe"]').count()) === 0 && (await page.locator('[data-cta="sale-held-lead"]').count()) > 0);
      said = Object.fromEntries(await Promise.all(["messy", "tidy"].map(async name => [name, await page.locator(`[data-account="${name}"]`).first().textContent()])));
      // the page is drawn before its script starts, so the button is pressed until it answers
      check(`${v}: the product page's button opens the tool`, await waitFor(async () => { if (page.url().includes("/tools/instant-dashboard/")) return true; await go.click({ timeout: 2000 }); await page.waitForURL(/\/tools\/instant-dashboard\//, { timeout: 2000 }); return true; }, 25_000), page.url());
    }
    check(`${v}: the café's example opens with its total`, await totalIs(page, EXAMPLE), await totalOf(page).catch(() => null));
    const rowsLine = async () => (await page.locator('[data-act="acct"] b').first().textContent()).trim();
    const tidy = await rowsLine();
    await page.locator("#tryMessy").click();
    await waitFor(async () => (await rowsLine()) !== tidy); const messy = await rowsLine();
    check(`${v}: the messy example has the same total`, await totalIs(page, EXAMPLE), await totalOf(page).catch(() => null));
    if (said) check(`${v}: the product page counts the rows of both examples as the tool does`, said.messy.includes(messy) && said.tidy.includes(tidy) && messy !== tidy, { said, messy, tidy });
    await page.locator("#backSample").click(); await waitFor(async () => (await rowsLine()) === tidy);

    // the folded sections of a phone: each heading reads the right way round, apart from its summary, in the three languages
    if (size.width < 600) for (const lang of ["en", "ur", "ar"]) {
      await page.goto(`${BASE_URL}/tools/instant-dashboard/?lang=${lang}`); await totalIs(page, EXAMPLE);
      const heads = await page.locator("button.fb").evaluateAll(list => list.map(el => { const [a, b] = [el.querySelector("span"), el.querySelector("small")].map(x => x && x.getBoundingClientRect()); let mirrored = false; for (let x = el; x; x = x.parentElement) if (/matrix\(-1/.test(getComputedStyle(x).transform)) mirrored = true; return { mirrored, apart: !b || !b.width || a.right <= b.left - 4 || b.right <= a.left - 4, start: getComputedStyle(el).direction === "rtl" ? a.right > innerWidth / 2 : a.left < innerWidth / 2 }; }));
      check(`${v}: the ${heads.length} section headings read the right way round (${lang})`, heads.length > 4 && heads.every(h => !h.mirrored && h.apart && h.start), heads);
    }

    const files = await page.evaluate(() => window.InstantDashEngine.monthFiles("ar").slice(0, 2));
    check(`${v}: the two months' files hold the sums written here`, Math.abs(sumOf(files[0]) - JUNE) < 0.01 && Math.abs(sumOf(files[1]) - JULY) < 0.01, files.map(sumOf));
    await page.locator("#trySix").click();
    check(`${v}: the button shows six months with the taps of each`, await waitFor(async () => (await page.locator("#six li b").allTextContents()).filter(text => /^\d+$/.test(text)).length === 6));
    await page.locator('#six [data-six="1"]').click();
    // since 31 Dec 2026 an earlier answer counts a row only where the other side is one it was given for: July's croissant went to a customer who had not
    // bought it in June, so that one row is shown (a look and a press, 2 taps). August holds nothing new and asks for nothing.
    const taps = await page.locator("#six li b").allTextContents();
    check(`${v}: the second month asks about its one new row only, and has its total`, (await totalIs(page, JULY)) && taps[1] === "2", { total: await totalOf(page).catch(() => null), taps });
    check(`${v}: a month with nothing new needs no tap`, taps[2] === "0", taps);
    check(`${v}: the second month is compared with the first`, /يونيو 2026/.test(await page.locator("#since").textContent()));
    await fits("the six months"); await shot("six-months");

    if (OPEN) {
      const requests = []; page.on("request", request => { if (request.method() !== "GET") requests.push(request.url()); });
      for (const [i, total] of [JUNE, JULY].entries()) {
        const name = i ? "the second month's file" : "the visitor's own file";
        await page.setInputFiles("#file", { name: `${files[i].ym}.csv`, mimeType: "text/csv", buffer: Buffer.from(csv(files[i].rows)) });
        check(`${v}: ${name} is asked about before any total`, await waitFor(async () => (await page.locator('#asks [data-w="0"]').count()) > 0 && !(await page.locator("#kpis").isVisible())));
        // the rows with no invoice number: each is a cost, and says so by its name
        const asked = await page.locator("#asks .wds li").allTextContents();
        check(`${v}: ${name}: the rows asked about are the costs`, asked.length === COSTS.length && asked.every(text => COSTS.some(cost => text.includes(cost))), asked);
        for (let k = 0; k < asked.length; k++) await page.locator(`#asks [data-w="${k}"][data-wv="out"]`).click();
        await page.locator("#asks [data-send]").click();
        await waitFor(async () => (await page.locator("[data-ngo]").isVisible()) || (await page.locator("#kpis").isVisible()));
        if (await page.locator("[data-ngo]").isVisible()) { if (await page.locator("#asks .who [data-nv=in]").count()) await page.locator("#asks .who [data-nv=in]").first().click(); await page.locator("[data-ngo]").click(); }
        check(`${v}: ${name} has its total, the costs left out`, await totalIs(page, total), await totalOf(page).catch(() => null));
      }
      await fits("the visitor's dashboard"); await shot("own-file");
      if (HELD) {
        await page.locator('#remember [data-act="save"]').click();
        check(`${v}: keeping the months belongs to the full version, which is not on sale and leads to the form`, await waitFor(async () => (await page.locator("#dk-modal").isVisible()) && (await page.locator("#dk-modal [data-go]").getAttribute("href")) === "/products/instant-dashboard#lead"));
        check(`${v}: nothing is kept on the device without it`, (await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("dk-instant-dashboard-v7-")).length)) === 0);
      }
      check(`${v}: the files went nowhere`, requests.length === 0, requests);
    } else check(`${v}: the page says it takes no file of the visitor's own yet`, await page.locator("#ownClosed").isVisible());
    check(`${v}: no script error on the way`, errors.length === 0, errors);
  } catch (error) { check(`${v}: the journey reached its end`, false, String(error.message).slice(0, 300)); await shot("stopped").catch(() => {}); }
  await context.close();
};

/** Off the store: no page names it, and its old addresses open the products. */
const gone = async size => {
  const v = `${size.width}`;
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 600, hasTouch: size.width < 600, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  const page = await context.newPage(); page.setDefaultTimeout(15_000);
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  try {
    for (const address of ["/products/instant-dashboard", "/products/instant-dashboard?lang=en", "/try/instant-dashboard", "/tools/instant-dashboard/", "/tools/instant-dashboard/index.html?lang=ar", "/tools/instant-dashboard/engine.js"]) {
      await page.goto(`${BASE_URL}${address}`);
      check(`${v}: ${address} leads to the products`, new URL(page.url()).pathname === "/products", page.url());
    }
    for (const address of ["/", "/products", "/services", "/services/dashboards", "/services/sales-dashboard", "/products/profit-lens", "/products/report-factory"]) {
      await page.goto(`${BASE_URL}${address}`);
      check(`${v}: ${address} opens`, await waitFor(() => page.locator("h1").first().isVisible()));
      await page.waitForLoadState("networkidle").catch(() => {});
      const left = await page.evaluate(() => [...document.querySelectorAll('[href*="instant-dashboard"]')].map(link => link.getAttribute("href")).concat(/الداشبورد الفوري|Instant Dashboard/.test(document.body.innerText) ? ["its name"] : []));
      check(`${v}: ${address} neither names it nor links to it`, left.length === 0, left);
    }
    await page.screenshot({ path: path.join(OUT_DIR, `gone-${v}.png`) });
    check(`${v}: no script error on the way`, errors.length === 0, errors);
  } catch (error) { check(`${v}: the journey reached its end`, false, String(error.message).slice(0, 300)); }
  await context.close();
};

// the tool's page alone (ALONE) is walked whether or not the store shows it
for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) await (storeRemoved("INSTANT_DASHBOARD") && !ALONE ? gone : walk)(size);
await browser.close();
const failed = checks.filter(item => !item.ok).length;
console.log(`${checks.length - failed} of ${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
