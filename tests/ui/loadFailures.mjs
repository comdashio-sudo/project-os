// I3-D (owner order 04-12, «فشل التحميل»): deliberate failures on the main routes, on the local production build. For each route and scenario it
// checks what the person sees: never a blank screen, never a silent reload, a translated message with its R-XXXXX code (data-failure-code), and a
// «أعد المحاولة» that brings back only the failed part. Not in PR CI (Actions minutes are rationed); run it by hand:
//
//   . env (BASE_URL, TENANT_ID, PROJECT_ID, SESSION_FILE, OUT_DIR; optional AUDIT_LANGUAGE=ar|en|ur, SCENARIOS=chunk,401,500,slow, SLOW_ROUTES=2, WIDTHS=1280,390, ROUTES=pmc,team)
//   node tests/ui/loadFailures.mjs
//
// Scenarios: chunk = every code file but the entry fails to download (the route's own file cannot be fetched); 401 = the session ends mid-work
// (the cookie is gone, then the person opens another screen); 500 = one tRPC read fails with a server error every time until «أعد المحاولة» is pressed; slow = one read never answers (the
// client's 30 s read timeout must end it). Playwright is not a dependency (see tests/ui/audit.mjs). Nothing here prints a secret.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const { TENANT_ID, PROJECT_ID, SESSION_FILE } = process.env;
if (!TENANT_ID || !PROJECT_ID || !SESSION_FILE) throw new Error("TENANT_ID, PROJECT_ID and SESSION_FILE are required");
const OUT_DIR = process.env.OUT_DIR ?? "./load-failures-out";
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const LANGUAGE = process.env.AUDIT_LANGUAGE ?? "ar";
const LOCALE = { ar: "ar-SA", en: "en-US", ur: "ur-PK" }[LANGUAGE];
const SCENARIOS = String(process.env.SCENARIOS ?? "chunk,401,500,slow").split(",").map(s => s.trim()).filter(Boolean);
const ONLY = String(process.env.ROUTES ?? "").split(",").filter(Boolean);
const SLOW_ROUTES = Number(process.env.SLOW_ROUTES ?? 2);
const WIDTHS = String(process.env.WIDTHS ?? "1280").split(",").map(Number);
const TENANT_ID_ = TENANT_ID, PROJECT_ID_ = PROJECT_ID;
const p = `/projects/${TENANT_ID}/${PROJECT_ID}`, m = `/m/${TENANT_ID}/${PROJECT_ID}`;
const ROUTES = {
  controls: `${p}/controls`, pmc: `${p}/pmc`, "master-plan": `${p}/controls?tab=master-plan`, "daily-report": `${m}/report`, progress: `${m}/progress`,
  qc: `${m}/qc`, imports: `${p}/import`, planning: `${p}/planning`, team: `${p}/team`, administration: `/tenants/${TENANT_ID}/administration`,
};
const RETRY = /أعد المحاولة|إعادة المحاولة|Try again|Retry|دوبارہ کوشش|دوبارہ کوشش کریں|حدّث الآن|Reload now/;
const SIGN_IN = /تسجيل الدخول|Sign in|سائن ان|انتهت الجلسة|session (has )?ended|سیشن ختم/i;

const token = readFileSync(SESSION_FILE, "utf8").trim();
const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args: ["--no-sandbox"] });
const rows = [];

async function open(vp) {
  const context = await browser.newContext({ viewport: vp, locale: LOCALE, deviceScaleFactor: 1 });
  await context.addInitScript(language => { try { window.localStorage.setItem("project-os-language", language); } catch { /* blocked */ } }, LANGUAGE);
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
  const page = await context.newPage();
  const seen = { uncaught: [], navigations: 0 };
  page.on("pageerror", error => seen.uncaught.push(String(error.message ?? error).slice(0, 160)));
  page.on("framenavigated", frame => { if (frame === page.mainFrame()) seen.navigations += 1; });
  return { context, page, seen };
}

/** What the screen shows: its text length, an R-code, a retry button, and whether the marker set before the failure survived (no reload). */
const read = page => page.evaluate(() => ({
  textLength: (document.querySelector("main, [data-page-content], #root")?.innerText ?? "").trim().length,
  code: document.querySelector("[data-failure-code]")?.textContent ?? null,
  codes: document.querySelectorAll("[data-failure-code]").length,
  marker: window.__loadFailureMarker === true,
  body: (document.body?.innerText ?? "").slice(0, 4000),
}));
const settle = async (page, ms = 1500) => { await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => undefined); await page.waitForTimeout(ms); };

async function scenario(name, routeName, route, vp) {
  const { context, page, seen } = await open(vp);
  const row = { scenario: name, route: routeName, viewport: vp.width, blank: false, reload: false, code: null, retry: false, recovered: null, kept: null, note: "" };
  try {
    if (name === "chunk") {
      // a fresh page whose entry files load, but every other code file (the lazy pages and sections) fails: the connection drops as the route's own file is fetched
      const entry = new Set();
      const html = await (await fetch(new URL("/", BASE_URL))).text();
      for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) entry.add(match[1]);
      await page.route(/\/assets\/.+\.(js|css)$/, r => (entry.has(new URL(r.request().url()).pathname) ? r.continue() : r.abort("internetdisconnected")));
      await page.goto(new URL(route, BASE_URL).toString(), { waitUntil: "domcontentloaded" });
      await page.evaluate(() => { window.__loadFailureMarker = true; });
      await settle(page, 8000);
    } else {
      await page.goto(new URL(route, BASE_URL).toString(), { waitUntil: "domcontentloaded" }); await settle(page, 500);
      await page.evaluate(() => { window.__loadFailureMarker = true; });
      if (name === "401") {
        // the session ends the way it really does: the cookie is gone (expired or signed out elsewhere), so the server no longer knows the person
        await context.clearCookies();
        // the next thing the person does: open another screen inside the app, whose reads now answer 401
        await page.evaluate(to => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); }, `/projects/${TENANT_ID_}/${PROJECT_ID_}/reports`);
        await settle(page, 2500);
      } else {
        // the page's own reads fail every time (a 500, or no answer at all) until «أعد المحاولة» is pressed. The shell's reads (who-am-I, the menu,
        // the saved language, the second-step status) are collected on a neutral page first and left alone: they have their own scenarios or fall back by design.
        const shell = new Set();
        const collect = request => { const url = new URL(request.url()); if (url.pathname.startsWith("/api/trpc/")) for (const proc of url.pathname.slice(10).split(",")) shell.add(proc); };
        page.on("request", collect);
        await page.goto(new URL(`/projects/${TENANT_ID}`, BASE_URL).toString(), { waitUntil: "domcontentloaded" }); await settle(page, 500);
        page.off("request", collect);
        let failed = 0; const hit = new Set();
        const slow = name === "slow";
        await page.route(/\/api\/trpc\//, async r => {
          const procedures = new URL(r.request().url()).pathname.slice(10).split(",");
          if (r.request().method() !== "GET" || procedures.every(proc => shell.has(proc))) return r.continue();
          procedures.forEach(proc => { if (!shell.has(proc)) hit.add(proc); }); failed += 1;
          if (slow) return; // never answered: only the client's own timeout ends it
          // a batch can mix a shell read with the page's: the shell's answers are the server's own, the page's are a bare 500 (what a host or proxy sends)
          const real = procedures.some(proc => shell.has(proc)) ? await (await r.fetch()).json().catch(() => null) : null;
          const body = procedures.map((path, index) => (shell.has(path) && real?.[index]) ? real[index] : { error: { json: { message: "INTERNAL_SERVER_ERROR", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500, path } } } });
          return r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify(body) });
        });
        const target = () => [...hit].slice(0, 3).join("+");
        await page.goto(new URL(route, BASE_URL).toString(), { waitUntil: "domcontentloaded" });
        await page.evaluate(() => { window.__loadFailureMarker = true; });
        await settle(page, slow ? 34000 : 12000); // a 500 is retried three times with back-off (about 7 s) before the screen says so
        row.note = failed ? ` failed=${target()}` : " no read was intercepted";
      }
    }
    const before = await read(page);
    row.blank = before.textLength < 20;
    row.reload = !before.marker;
    row.code = before.code;
    if (name === "401") row.code = before.code ?? (SIGN_IN.test(before.body) ? "sign-in notice" : null);
    const retry = page.getByRole("button", { name: RETRY }).first();
    row.retry = (await retry.count()) > 0;
    await page.screenshot({ path: path.join(OUT_DIR, `${name}-${routeName}-${vp.width}.png`), fullPage: false });
    if (row.retry && name !== "401") {
      // what the person typed must survive the retry: type into the page's first free text field (outside the header and menu), then press «أعد المحاولة»
      const field = page.locator("main input[type='text']:visible, main input:not([type]):visible, main textarea:visible, main input[type='number']:visible").first();
      const typed = name !== "chunk" && (await field.count()) > 0;
      if (typed) await field.fill("12").catch(() => undefined);
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await page.evaluate(() => { window.__loadFailureMarker = true; });
      await retry.click({ timeout: 4000 }).catch(() => undefined);
      await settle(page, 2500);
      const after = await read(page);
      // only the failed part comes back: fewer error notices than before (a page with several failed sections recovers the one whose retry was pressed)
      row.recovered = after.codes < before.codes && after.textLength >= 20;
      if (typed) row.kept = await field.inputValue().then(value => value === "12", () => false);
      if (name !== "chunk" && !after.marker) row.note += " retry reloaded the page";
    }
    if (seen.uncaught.length) row.note += ` uncaught: ${seen.uncaught[0]}`;
  } catch (error) { row.note += ` run: ${String(error.message ?? error).slice(0, 140)}`; }
  finally { await context.close().catch(() => undefined); }
  row.pass = !row.blank && !row.reload && !!row.code && (name === "401" || row.retry) && row.kept !== false;
  rows.push(row);
  console.log(`${row.pass ? "PASS" : "FAIL"} ${name} ${routeName} ${vp.width} code=${row.code ?? "-"} retry=${row.retry} recovered=${row.recovered} kept=${row.kept} blank=${row.blank} reload=${row.reload}${row.note}`);
}

mkdirSync(OUT_DIR, { recursive: true });
for (const name of SCENARIOS) {
  const entries = Object.entries(ROUTES).filter(([key]) => !ONLY.length || ONLY.includes(key)).slice(0, name === "slow" ? SLOW_ROUTES : undefined);
  for (const [routeName, route] of entries) for (const width of WIDTHS) await scenario(name, routeName, route, { width, height: width < 600 ? 844 : 800 });
}
await browser.close();
writeFileSync(path.join(OUT_DIR, `load-failures-${LANGUAGE}.json`), JSON.stringify(rows, null, 2));
const failing = rows.filter(row => !row.pass);
console.log(JSON.stringify({ language: LANGUAGE, runs: rows.length, failing: failing.length }));
process.exit(failing.length ? 1 : 0);
