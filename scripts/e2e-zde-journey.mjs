// D126 journey (owner's order 2026-12-22, via ChatGPT): ONE customer path for Zero Data Entry, walked in a real browser against the production build and the
// real database, on a phone (390 px) and on a computer (1440 px), each with its own synthetic person:
//
//   store → the tool's page (approved price, what it delivers) → «Try it for a week» → the sign-in page, which returns to the trial page
//   → signed in: the mobile number for the one-trial-per-person rule → the trial opens at once, with no review (owner's decision 2026-12-22)
//   → the store owner still sees the number's request on /store-admin and may review it; the visitor does not wait for him
//   → the tool: a scanned PDF is refused and starts NOTHING → a synthetic Arabic PDF is read and the week starts at that first good result (server clock; owner's decision 2026-12-22)
//   → export refused before payment → the same person on a second e-mail and a second device gets no new trial; the first person's own new device renews nothing
//   → the owner records a bank transfer he has seen (D-37) → export opens for Zero Data Entry, and stays closed for Invest (the right product only)
//
// The end of the week itself, with no charge, is proven on the server's clock in server/productTrials.database.test.ts and server/zeroDataEntry.database.test.ts
// (a browser cannot wait half an hour). Every person is synthetic (*.example.test), every phone number made up, every file synthetic (server/testing/fixtures).
// The only direct SQL is setup (the people) and READING; the steps go through the screens and the API as a person would.
//
//   . env (DATABASE_URL = the owner, SERVER_DATABASE_URL = project_os_app, both naming project_os_integration_test; JWT_SECRET)   pnpm build
//   node --import tsx scripts/e2e-zde-journey.mjs            OUT_DIR=./zde-journey-out for screenshots
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import pg from "pg";
import { sdk } from "../server/_core/sdk.ts";
import { openIdForEmail } from "../server/_core/auth/emailCode.ts";
import { ownFileOpen, storeListed } from "../shared/storeCatalog.ts";
import { zatcaInvoice, zatcaSet } from "./zatca-generate.ts";
import { projectErrorMessages } from "../shared/projectErrors.ts";
// the server answers in the visitor's language, so the refusal is known by its code or by one of that code's messages
const isOwnFileClosed = error => typeof error === "string" && (error === "PROJECT_OS_OWN_FILE_CLOSED" || Object.values(projectErrorMessages.PROJECT_OS_OWN_FILE_CLOSED).includes(error));

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool stays closed to buyers' own files until its quality card passes. The journey reads open or closed from the
// same catalogue the store and the server use, walks the try-out as it is today, and fails where the page or the server says otherwise. The full journey below
// runs once the tool opens; scripts/e2e-open-journeys-local.sh walks it while the tool is still closed, by opening it in a throw-away copy only.
const OPEN = ownFileOpen("ZERO_DATA_ENTRY");
console.log(`Zero Data Entry is ${OPEN ? "open" : "closed"} to buyers' own files in shared/storeCatalog.ts`);

const PORT = Number(process.env.ZDE_JOURNEY_PORT ?? 3331);
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = process.env.OUT_DIR ?? "./zde-journey-out";
const ownerUrl = new URL(process.env.DATABASE_URL ?? "");
if (ownerUrl.pathname !== "/project_os_integration_test") { console.error("Refusing to run: DATABASE_URL must name project_os_integration_test."); process.exit(2); }
if (!process.env.SERVER_DATABASE_URL) { console.error("SERVER_DATABASE_URL (the restricted application role) is required."); process.exit(2); }
mkdirSync(OUT_DIR, { recursive: true });
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/")("playwright");
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM ?? undefined;

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: Boolean(ok), ...(detail === undefined ? {} : { detail }) }); console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`); };
const waitFor = async (condition, ms = 20000) => { const until = Date.now() + ms; while (Date.now() < until) { if (await condition().catch(() => false)) return true; await new Promise(resolve => setTimeout(resolve, 150)); } return false; };
const fixture = name => path.resolve("server/testing/fixtures", name);

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const one = async (sql, params = []) => (await pool.query(sql, params)).rows[0];

// ---- the server under test: the production build, as the restricted application role. The platform owner is the account of OWNER_EMAIL, as in
// production (server/_core/userRole.ts gives that address, and only it, the administrator role on every request).
const stamp = Date.now().toString(36);
const OWNER_EMAIL = `zde-owner-${stamp}@example.test`;
const server = spawn(process.execPath, ["dist/index.js"], { env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), DATABASE_URL: process.env.SERVER_DATABASE_URL, OWNER_EMAIL }, stdio: ["ignore", "pipe", "pipe"] });
let serverLog = ""; server.stdout.on("data", chunk => { serverLog += chunk; }); server.stderr.on("data", chunk => { serverLog += chunk; });
process.on("exit", () => server.kill("SIGTERM"));
for (let i = 0; i < 100; i++) {
  try { if ((await fetch(`${BASE_URL}/healthz`)).ok) break; } catch { /* not up yet */ }
  await new Promise(resolve => setTimeout(resolve, 200));
  if (i === 99) { console.error("server did not start:\n" + serverLog.slice(-600)); process.exit(1); }
}

// ---- the people (setup only): the store owner, and per screen size one visitor and the same visitor's second e-mail
const people = {};
const person = async (key, role = "user") => {
  const email = role === "admin" ? OWNER_EMAIL : `zde-${key}-${stamp}@example.test`; const openId = role === "admin" ? openIdForEmail(OWNER_EMAIL) : `zde-journey-${key}-${stamp}`;
  await pool.query("INSERT INTO users (open_id, name, email, login_method, role) VALUES ($1, $2, $3, 'test', $4)", [openId, `ZDE ${key}`, email, role]);
  const user = await one("SELECT id FROM users WHERE open_id = $1", [openId]);
  people[key] = { id: user.id, email, token: await sdk.issueSession(openId, { name: `ZDE ${key}` }) };
};
await person("owner", "admin");
const wire = input => ({ json: input });
const call = async (who, procedure, input, method = "GET") => {
  const url = method === "POST" ? `${BASE_URL}/api/trpc/${procedure}?batch=1` : `${BASE_URL}/api/trpc/${procedure}?batch=1&input=${encodeURIComponent(JSON.stringify({ 0: wire(input) }))}`;
  const response = await fetch(url, { method, headers: { "content-type": "application/json", cookie: `app_session_id=${people[who].token}` }, body: method === "POST" ? JSON.stringify({ 0: wire(input) }) : undefined });
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.[0]?.error) return { error: body?.[0]?.error?.json?.message ?? String(response.status) };
  return { data: body[0].result.data.json };
};

// the analytics check below serves this server under the live address, so the visitor counter (client/src/lib/visitStats.ts, on the live host only) runs
const LIVE_HOST = "dashio.tasleemsa.com";
// the live name resolves to this machine and skips any proxy, so not even the browser's early connection to it reaches the real site; every request under it
// is answered by the routes of that check
const browser = await chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: [`--host-resolver-rules=MAP ${LIVE_HOST} 127.0.0.1`, `--proxy-bypass-list=${LIVE_HOST}`] });
const open = async (who, viewport) => {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600, locale: "ar-SA", acceptDownloads: true });
  if (who) await context.addCookies([{ name: "app_session_id", value: people[who].token, url: BASE_URL }]);
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  return { context, page, errors };
};
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT_DIR, `${name}.png`), fullPage: true }); };
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// ---- the try-out while the tool is closed to buyers' own files: the store lists it with its example, its page asks for a number, every way into the try-out
// ends at that form before any sign-in, and the server reads no file
const closedJourney = async (size, me) => {
  const v = size.label;
  const visitor = await open(null, size.viewport);
  await visitor.page.goto(`${BASE_URL}/products`);
  // since #1033 the front is for shopping: the buyer reaches the tool by the problem («فواتير») in the store's own search, and its page holds the rest
  await visitor.page.locator("#sf-q").fill("فواتير");
  const card = visitor.page.locator('.sf-results [data-item="ZERO_DATA_ENTRY"]');
  check(`${v}: the store lists Zero Data Entry, as the catalogue does`, storeListed("ZERO_DATA_ENTRY") && await waitFor(() => card.isVisible()));
  check(`${v}: the store fits the screen (no sideways scroll)`, (await overflow(visitor.page)) <= 1, await overflow(visitor.page));
  await shot(visitor.page, `${v}-1-store`);
  await card.locator("a.sf-go").first().click();
  await visitor.page.waitForURL(/\/products\/zero-data-entry$/);
  // coordinator 2026-12-25 (#1014): the page offers the e-invoice month checker (its own gate ZDE_XML, open, not on sale); the PDF and Word reader stays
  // closed (ZERO_DATA_ENTRY), so the page keeps the form to leave a number and no way to pay
  const XML_OPEN = ownFileOpen("ZDE_XML");
  check(`${v}: the e-invoice checker is open to try and the reader stays closed, as the catalogue says`, XML_OPEN && !OPEN);
  const heldPanel = visitor.page.locator('[data-own-file="held"]');
  check(`${v}: the tool's page keeps the form to leave a number`, await waitFor(() => heldPanel.isVisible()) && (await heldPanel.locator("form").count()) === 1);
  const lead = visitor.page.locator('[data-cta="sale-held-lead"]').first();
  check(`${v}: the page's second button leads to that form, not to a sign-in or a payment`, (await lead.getAttribute("href")) === "#lead");
  const tryXml = visitor.page.locator('[data-cta="try-tool"]').first();
  check(`${v}: the main button offers the free try on the visitor's month's files, with no timer`, (await tryXml.innerText()).trim() === "جرّبه مجاناً على ملفات شهرك" && (await visitor.page.locator('[data-cta="subscribe"], [data-cta="product-trial"]').count()) === 0, await tryXml.innerText());
  // near the start, what it takes, what it doesn't check and where the files go (coordinator, 2026-12-25)
  const tryLine = await visitor.page.locator("[data-try-line]").innerText().catch(() => "");
  check(`${v}: under the button, what it takes, what it doesn't check and where the files go`, /XML/.test(tryLine) && /التوقيع الرقمي/.test(tryLine) && /ترتيب العناصر/.test(tryLine) && /لا تُحفظ/.test(tryLine), tryLine);
  check(`${v}: the page promises no reading of PDFs or photos`, !/من PDF وWord|يقرأ الفاتورة/.test(await visitor.page.locator("main").innerText()));
  check(`${v}: no bank account or IBAN on the page`, (await visitor.page.locator("[data-iban], [data-bank-account]").count()) === 0 && !/SA84/.test(await visitor.page.locator("main").innerText()));
  // not sold: no «Payment and activation» panel and no pay button on its page (the server refuses too: PROJECT_OS_SALE_HELD)
  check(`${v}: the tool's page offers no payment`, (await visitor.page.locator('[data-payment], [data-cta="request-subscription"], [data-cta="subscribe"]').count()) === 0);
  check(`${v}: the tool's page fits the screen`, (await overflow(visitor.page)) <= 1, await overflow(visitor.page));
  await shot(visitor.page, `${v}-2-tool-page`);
  // a visitor's press opens the checker itself, with no account (coordinator 2026-12-26): the check runs on the visitor's device
  await tryXml.click();
  check(`${v}: a visitor's press opens the e-invoice checker, with no sign-in`, await waitFor(async () => /\/zero-data-entry\/xml$/.test(visitor.page.url())), visitor.page.url());
  await visitor.page.waitForLoadState("networkidle");
  // from here on, the files are the visitor's: nothing may be posted, nothing may go to another site (analytics included), and no request may carry a file
  const sent = [];
  visitor.page.on("request", r => { const url = r.url(); const body = r.postData() ?? ""; if (!speedOnly(r) && (r.method() !== "GET" || !url.startsWith(BASE_URL) || /\/api\//.test(url))) sent.push(`${r.method()} ${url}`); if (holdsFile(url + body)) sent.push(`file in ${r.method()} ${url}`); });
  check(`${v}: the visitor's checker says the check runs on the device and the files never leave it`, /لا تغادر ملفاتك جهازك/.test(await visitor.page.locator("[data-takes]").innerText()));
  await visitor.page.locator('[data-cta="zx-sample"]').click();
  check(`${v}: the try-out month opens with no account and gives the page's own figures`, await waitFor(async () => (await visitor.page.locator("[data-counts]").count()) === 1) &&
    (await visitor.page.locator('[data-fig="fine"] b').innerText()) === "30" && (await visitor.page.locator('[data-fig="back"] b').innerText()) === "4" && (await visitor.page.locator('[data-fig="ask"] b').innerText()) === "1" &&
    /1,469\.23/.test(await visitor.page.locator("[data-stake]").innerText()) && /36 فُحصت/.test(await visitor.page.locator("[data-counts-line]").innerText()), await visitor.page.locator("[data-counts]").innerText().catch(() => ""));
  await visitor.page.goto(`${BASE_URL}/zero-data-entry/xml`); await visitor.page.waitForLoadState("networkidle"); sent.length = 0;
  const visitorMonth = xmlMonthFiles();
  await visitor.page.locator('[data-cta="zx-own"] input[type="file"]').setInputFiles(visitorMonth);
  check(`${v}: a visitor's own month is answered with no account: the invoice with a wrong VAT goes back to the supplier`, await waitFor(async () => (await visitor.page.locator("[data-counts]").count()) === 1 && /T-101/.test(await visitor.page.locator("[data-faults]").innerText())));
  check(`${v}: without an account the month's Excel file is held back`, (await visitor.page.locator("[data-workbook-held]").count()) === 1 && (await visitor.page.locator('[data-cta="zx-workbook"]').count()) === 0);
  await visitor.page.waitForTimeout(1500);
  check(`${v}: nothing left the visitor's device while the month was checked: no other site, no post but the page-speed numbers, no file in any request`, sent.length === 0, sent);
  check(`${v}: the visitor's checker fits the screen`, (await overflow(visitor.page)) <= 1, await overflow(visitor.page));
  // analytics included (coordinator 2026-12-26): on the live address the page loads the visitor counter, and Vercel's script posts what it is handed to
  // /_vercel/insights/event. A stand-in for that script records every call and posts it the same way; a press may be counted (its button name and the
  // page's path), but no call and no request may hold a file's name or anything from inside it
  // no service worker: under the live address its own fetches would bypass these routes and reach the real site (CI run 2883)
  const counted = await browser.newContext({ viewport: size.viewport, locale: "ar-SA", serviceWorkers: "block" });
  // nothing reaches the real site or any other: every request is answered here, by this server or by the stand-in
  const elsewhere = [];
  await counted.route("**", route => { elsewhere.push(route.request().url()); return route.abort(); });
  await counted.route(url => url.hostname === LIVE_HOST, async route => {
    const u = new URL(route.request().url());
    return route.fulfill({ response: await route.fetch({ url: `${BASE_URL}${u.pathname}${u.search}` }) });
  });
  await counted.route("**/_vercel/insights/script.js", route => route.fulfill({ contentType: "text/javascript", body: `(() => {
    const post = args => { window.__counted.push(JSON.stringify(args)); fetch("/_vercel/insights/event", { method: "POST", body: JSON.stringify(args) }).catch(() => {}); };
    window.__counted = []; for (const args of window.vaq || []) post(args); window.va = (...args) => post(args); })();` }));
  await counted.route("**/_vercel/insights/event", route => route.fulfill({ status: 200, body: "" }));
  const live = await counted.newPage(); const liveSent = []; const liveErrors = [];
  live.on("pageerror", e => liveErrors.push(String(e.message).slice(0, 160))); live.on("console", m => { if (m.type() === "error") liveErrors.push(m.text().slice(0, 160)); });
  live.on("request", r => { const body = r.postData() ?? ""; if (r.method() !== "GET" && !/\/_vercel\/insights\/event$/.test(r.url()) && !speedOnly(r)) liveSent.push(`${r.method()} ${r.url()}`); if (holdsFile(r.url() + body)) liveSent.push(`file in ${r.method()} ${r.url()}`); });
  await live.goto(`https://${LIVE_HOST}/zero-data-entry/xml`); await live.waitForLoadState("networkidle");
  await live.locator('[data-cta="zx-sample"]').click();
  const liveSample = await waitFor(async () => (await live.locator("[data-counts]").count()) === 1); await live.waitForTimeout(500);
  check(`${v}: on the live address the try-out month opens too`, liveSample, { liveErrors, elsewhere });
  const callsSample = await live.evaluate(() => window.__counted ?? null);
  await live.goto(`https://${LIVE_HOST}/zero-data-entry/xml`); await live.waitForLoadState("networkidle");
  await live.locator('[data-cta="zx-own"]').click().catch(() => undefined);
  await live.locator('[data-cta="zx-own"] input[type="file"]').setInputFiles(xmlMonthFiles());
  check(`${v}: on the live address the visitor's own month is answered too`, await waitFor(async () => /T-101/.test(await live.locator("[data-faults]").innerText())), { liveErrors, elsewhere });
  await live.waitForTimeout(1500);
  const callsOwn = await live.evaluate(() => window.__counted ?? null);
  const calls = Array.isArray(callsSample) && Array.isArray(callsOwn) ? [...callsSample, ...callsOwn] : null;
  check(`${v}: on the live address the visitor counter runs, and of the check it gets only the button pressed and the page`, Array.isArray(calls) && calls.some(c => /"cta":"zx-sample"/.test(c)) && calls.some(c => /"cta":"zx-own"/.test(c)) &&
    calls.every(c => !/T-10\d|310000000000003|مؤسسة الاختبار|\.xml|Invoice/.test(c)), calls);
  check(`${v}: on the live address, too, no file left the device: nothing posted but the counter's events and the page-speed numbers, and no request held a file`, liveSent.length === 0 && elsewhere.length === 0, { liveSent, elsewhere });
  await counted.close();
  await shot(visitor.page, `${v}-3-xml-month-visitor`);
  for (const way of ["/try/zero-data-entry", "/zero-data-entry/try"]) {
    await visitor.page.goto(`${BASE_URL}${way}`);
    check(`${v}: a visitor opening ${way} lands on the tool's form, before any sign-in`, await waitFor(async () => /\/products\/zero-data-entry#lead$/.test(visitor.page.url())), visitor.page.url());
  }
  check(`${v}: no page error on the way`, visitor.errors.length === 0, visitor.errors);
  await visitor.context.close();
  const signedIn = await open(me, size.viewport);
  for (const way of ["/try/zero-data-entry", "/zero-data-entry/try"]) {
    await signedIn.page.goto(`${BASE_URL}${way}`);
    check(`${v}: signed in, ${way} also lands on the form, and no file field is shown`, await waitFor(async () => /\/products\/zero-data-entry#lead$/.test(signedIn.page.url())) && (await signedIn.page.locator('input[type="file"]').count()) === 0, signedIn.page.url());
  }
  // signed in: the same free check on the device, the workbook held back without a subscription, and no try-out started
  await signedIn.page.goto(`${BASE_URL}/products/zero-data-entry`);
  await signedIn.page.locator('[data-cta="try-tool"]').first().click();
  check(`${v}: signed in, the press opens the e-invoice checker`, await waitFor(async () => /\/zero-data-entry\/xml$/.test(signedIn.page.url())), signedIn.page.url());
  const where = signedIn.page.locator("[data-takes]");
  check(`${v}: the checker says what it takes and where the files go, before the upload`, /لا يتحقق من صحة التوقيع الرقمي/.test(await where.innerText()) && /لا تغادر ملفاتك جهازك/.test(await where.innerText()));
  await signedIn.page.waitForLoadState("networkidle");
  const sentSigned = []; signedIn.page.on("request", r => { if (!speedOnly(r) && (r.method() !== "GET" || !r.url().startsWith(BASE_URL))) sentSigned.push(`${r.method()} ${r.url()}`); if (holdsFile(r.url() + (r.postData() ?? ""))) sentSigned.push(`file in ${r.method()} ${r.url()}`); });
  const month = xmlMonthFiles();
  await signedIn.page.locator('[data-cta="zx-own"] input[type="file"]').setInputFiles(month);
  check(`${v}: the person's own month is answered: the invoice with a wrong VAT goes back to the supplier`, await waitFor(async () => (await signedIn.page.locator("[data-counts]").count()) === 1 && /T-101/.test(await signedIn.page.locator("[data-faults]").innerText())));
  check(`${v}: without a subscription the month's Excel file is held back`, (await signedIn.page.locator("[data-workbook-held]").count()) === 1 && (await signedIn.page.locator('[data-cta="zx-workbook"]').count()) === 0);
  check(`${v}: signed in, the free check sent nothing either`, sentSigned.length === 0, sentSigned);
  check(`${v}: the checker fits the screen`, (await overflow(signedIn.page)) <= 1, await overflow(signedIn.page));
  await shot(signedIn.page, `${v}-3-xml-month`);
  check(`${v}: no page error in the checker`, signedIn.errors.length === 0, signedIn.errors);
  await signedIn.context.close();
  const pdf = readFileSync(fixture("daily-report-ar-libreoffice.pdf")).toString("base64");
  for (const procedure of ["zeroDataEntry.preview", "zeroDataEntry.export"]) {
    const refused = await call(me, procedure, { fileName: "daily.pdf", fileBase64: pdf }, "POST");
    check(`${v}: the server reads no file through ${procedure}`, isOwnFileClosed(refused.error), refused);
  }
  const trial = await one("SELECT count(*)::int AS n FROM product_trials WHERE started_by_user_id = $1", [people[me].id]);
  check(`${v}: nothing started a try-out for this person`, trial.n === 0, trial);
};

// three made-up e-invoices, T-101 with a VAT amount off by more than a rounding: the generator's numbers come from one running seed, so each month
// starts it again (seed 1), or the invoice's fault would depend on how many invoices were made before it
// what may leave the page during the free check, and nothing else: the page-speed measure (client/src/lib/webVitals.ts), posted when the page is hidden,
// holding three numbers, how the page was opened and its route; on the live address also the visitor counter's events (checked below). Any request that
// holds a file's name, its seller, its numbers or its XML fails the journey.
const holdsFile = text => /T-10\d|310000000000003|مؤسسة الاختبار|PD94bWwg|<\?xml|Invoice/.test(text);
const speedOnly = r => {
  if (r.method() !== "POST" || !/\/api\/trpc\/diagnostics\.webVitals$/.test(new URL(r.url()).pathname)) return false;
  try { const { json } = JSON.parse(r.postData() ?? ""); return Object.keys(json).every(k => ["route", "lcp", "inp", "cls", "navigation"].includes(k)) && json.route === "/zero-data-entry/xml" && ["lcp", "inp", "cls"].every(k => json[k] === undefined || typeof json[k] === "number"); } catch { return false; }
};
const xmlMonthFiles = () => { zatcaSet(0, 1); return [100, 101, 102].map(n => ({ name: `310000000000003_2026_T-${n}.xml`, mimeType: "application/xml", buffer: Buffer.from(zatcaInvoice(n === 101 ? "vatAmount" : null, n, { seller: "مؤسسة الاختبار", sellerVat: "310000000000003", buyerVat: "300000000000003", icv: n, id: `T-${n}` }).xml) })); };
const SIZES = [{ label: "390", viewport: { width: 390, height: 844 }, phone: "0551230390" }, { label: "1440", viewport: { width: 1440, height: 900 }, phone: "0551231440" }];
for (const size of SIZES) {
  const v = size.label; const me = `visitor${v}`; const twin = `twin${v}`;
  await person(me); await person(twin);
  if (!OPEN) { await closedJourney(size, me); continue; }

  // 1. the store, as a visitor (no session)
  const visitor = await open(null, size.viewport);
  await visitor.page.goto(`${BASE_URL}/products`);
  // since #1033 the front is for shopping: the buyer reaches the tool by the problem («فواتير») in the store's own search
  await visitor.page.locator("#sf-q").fill("فواتير");
  const card = visitor.page.locator('.sf-results [data-item="ZERO_DATA_ENTRY"]');
  check(`${v}: the store shows Zero Data Entry`, await waitFor(() => card.isVisible()));
  // TASLEEM's products are in the «الهندسة والمشاريع» section, each leading to its page in this store, where its account stays on TASLEEM
  await visitor.page.locator('.sf-tile[data-category="engineering"]').click();
  const tasleemLinks = await visitor.page.locator('[data-open="engineering"] [data-item^="TSL-"] a.sf-go').evaluateAll(links => links.map(link => link.getAttribute("href")));
  check(`${v}: every TASLEEM product the store shows opens its own page in the store`, tasleemLinks.length > 0 && tasleemLinks.every(href => /^\/products\/tsl-[a-z-]+$/.test(href ?? "")), tasleemLinks);
  check(`${v}: the store fits the screen (no sideways scroll)`, (await overflow(visitor.page)) <= 1, await overflow(visitor.page));
  await shot(visitor.page, `${v}-1-store`);

  // 2. the tool's page: the approved price and what it delivers today, then «Try it for a week» → sign-in that returns to the trial page
  await card.locator("a.sf-go").first().click();
  await visitor.page.waitForURL(/\/products\/zero-data-entry$/);
  const price = visitor.page.locator('[data-price="DOCS_EMPLOYEE"]');
  check(`${v}: the tool's page shows the approved price, 99 SAR a month`, await waitFor(async () => /99|٩٩/.test(await price.innerText())), await price.innerText().catch(() => null));
  check(`${v}: the tool's page says exactly what it delivers and its limits`, (await visitor.page.locator('[data-section="zde-scope"] [data-scope="ready"] li').count()) >= 5 && (await visitor.page.locator('[data-section="zde-scope"] [data-scope="limits"] li').count()) >= 3);
  // a buyer sees how to subscribe on the tool's page while card payment is not live: contact us (a number or TikTok), never a bank account (owner's order V6)
  const buy = visitor.page.locator('#buy [data-payment="contact"]');
  check(`${v}: the tool's page says how to subscribe now: contact us, with no bank account`, await waitFor(async () => (await buy.locator("[data-lead-form]").count()) === 1 && !/IBAN|آيبان/i.test(await buy.innerText())), await buy.innerText().catch(() => null));
  check(`${v}: the tool's page fits the screen`, (await overflow(visitor.page)) <= 1, await overflow(visitor.page));
  await shot(visitor.page, `${v}-2-tool-page`);
  await visitor.page.locator('[data-cta="try-tool"]').first().click();
  await visitor.page.waitForURL(/\/login/);
  check(`${v}: «Try it for a week» opens the sign-in page that comes back to the trial page`, new URL(visitor.page.url()).searchParams.get("next") === "/try/zero-data-entry", visitor.page.url());
  await shot(visitor.page, `${v}-3-sign-in`);
  await visitor.context.close();

  // 3. signed in (the session the e-mail code issues): one mobile number per person, and the trial is open without waiting for a review
  const a = await open(me, size.viewport);
  await a.page.goto(`${BASE_URL}/try/zero-data-entry`);
  check(`${v}: before the trial the page asks for the mobile number`, await waitFor(async () => (await a.page.locator("[data-trial-state]").getAttribute("data-trial-state")) === "identity_required"));
  await a.page.locator('input[inputmode="tel"]').fill(size.phone);
  await a.page.locator('form button[type="submit"]').click();
  check(`${v}: the number alone opens the trial, with no review`, await waitFor(async () => (await a.page.locator("[data-trial-state]").getAttribute("data-trial-state")) === "trial_available"));
  await shot(a.page, `${v}-4-trial-open`);

  const owner = await open("owner", size.viewport);
  await owner.page.goto(`${BASE_URL}/store-admin`);
  const request = owner.page.locator("[data-trial-request]", { hasText: people[me].email });
  const seen = await waitFor(() => request.isVisible());
  await shot(owner.page, `${v}-5-owner-trial-request`);
  if (!seen) console.log(`owner page said: ${(await owner.page.locator("main").innerText().catch(() => "")).slice(0, 900).replace(/\s+/g, " ")}`);
  check(`${v}: the owner sees the trial request with the visitor's e-mail, never the number`, seen && !(await owner.page.locator("main").innerText()).includes(size.phone.slice(2)));
  if (!seen) { console.log(serverLog.slice(-1500)); break; }
  await request.locator('[data-cta="approve-identity"]').click();
  check(`${v}: the owner's approval clears the request`, await waitFor(async () => (await request.count()) === 0));

  // 4. the tool: a refused file starts nothing; the first good result starts the week on the server's clock
  await a.page.goto(`${BASE_URL}/try/zero-data-entry`);
  check(`${v}: after the owner's review the trial is still available and not started`, await waitFor(async () => (await a.page.locator("[data-trial-state]").getAttribute("data-trial-state")) === "trial_available"));
  await a.page.locator('[data-cta="open-tool"]').click();
  await a.page.waitForURL(/\/zero-data-entry\/try$/);
  const trialRow = () => one("SELECT first_result_at, expires_at FROM product_trials WHERE started_by_user_id = $1 AND product_code = 'ZERO_DATA_ENTRY'", [people[me].id]);
  const upload = async (page, name) => {
    await page.locator('[data-page="zero-data-entry-try"] input[type="file"]').setInputFiles(fixture(name));
    await waitFor(async () => (await page.locator("[data-file]").innerText()).includes(name));
    await waitFor(async () => !(await page.locator('[data-cta="zde-read"]').isDisabled()));
    await page.locator('[data-cta="zde-read"]').click();
  };
  await upload(a.page, "daily-report-scanned.pdf");
  check(`${v}: a scanned PDF is refused with a reason`, await waitFor(async () => (await a.page.locator("[data-result]").getAttribute("data-result")) === "failed"));
  check(`${v}: a refused file does not start the trial`, (await trialRow()) === undefined);
  const before = Date.now();
  await upload(a.page, "daily-report-ar-libreoffice.pdf");
  check(`${v}: the synthetic Arabic PDF is read and its first correct result shows`, await waitFor(async () => (await a.page.locator("[data-result]").getAttribute("data-result")) === "done"));
  const after = Date.now();
  const started = await trialRow();
  check(`${v}: the week starts at that first good result, by the server's clock`, started && new Date(started.first_result_at).getTime() >= before - 2000 && new Date(started.first_result_at).getTime() <= after + 2000
    && new Date(started.expires_at).getTime() - new Date(started.first_result_at).getTime() === 7 * 24 * 60 * 60 * 1000, started);
  check(`${v}: the result shows the report's own mistake (the total that does not add up)`, /20|٢٠/.test(await a.page.locator("[data-preview]").innerText()) && /22|٢٢/.test(await a.page.locator("[data-preview]").innerText()));
  check(`${v}: the tool fits the screen`, (await overflow(a.page)) <= 1, await overflow(a.page));
  await shot(a.page, `${v}-6-first-result`);

  // 5. export locked before payment, on the screen and on the server
  const exportButton = a.page.locator('[data-cta="zde-export"]');
  check(`${v}: the export button is locked during the trial`, await exportButton.isDisabled());
  const pdf = readFileSync(fixture("daily-report-ar-libreoffice.pdf")).toString("base64");
  const refused = await call(me, "zeroDataEntry.export", { fileName: "daily.pdf", fileBase64: pdf }, "POST");
  check(`${v}: the server refuses export before payment`, /PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT|Export needs a confirmed payment|التصدير يحتاج تأكيد الدفع/.test(refused.error ?? ""), refused);

  // 6. the same person: a second e-mail on a second device gets no trial of its own; their own new device renews nothing
  const t = await open(twin, size.viewport);
  await t.page.goto(`${BASE_URL}/try/zero-data-entry`);
  await t.page.locator('input[inputmode="tel"]').fill(`+966 ${size.phone.slice(1, 3)} ${size.phone.slice(3)}`);
  await t.page.locator('form button[type="submit"]').click();
  check(`${v}: the same number from a second e-mail is the same person: no second trial`, await waitFor(async () => (await t.page.locator("[data-trial-state]").getAttribute("data-trial-state")) === "trial_used_by_other_account"));
  const twinPreview = await call(twin, "zeroDataEntry.preview", { fileName: "daily.pdf", fileBase64: pdf }, "POST");
  check(`${v}: and the server gives that account no preview`, Boolean(twinPreview.error), twinPreview);
  await shot(t.page, `${v}-7-second-email-no-trial`);
  await t.context.close();
  const again = await open(me, size.viewport);
  const accessAgain = await call(me, "productTrials.access", { product: "ZERO_DATA_ENTRY" });
  check(`${v}: a new device for the same account keeps the same end time`, accessAgain.data?.state === "trial_active" && new Date(accessAgain.data.trialEndsAt).getTime() === new Date(started.expires_at).getTime(), accessAgain);
  await again.context.close();

  // 7. the owner records the bank transfer he has seen arrive; export opens for this product only
  await owner.page.goto(`${BASE_URL}/store-admin`);
  const bank = owner.page.locator('[data-section="admin-bank-transfer"]');
  await bank.locator('[data-field="buyer-email"]').fill(people[me].email);
  await bank.locator('[data-field="transfer-ref"]').fill(`TR${v}${stamp}`.toUpperCase());
  await bank.locator('[data-cta="record-bank-transfer"]').click();
  check(`${v}: the owner's activation records 99 SAR + 15% VAT = 113.85`, await waitFor(async () => /113[.,٫]85|١١٣/.test(await bank.locator("[data-recorded]").innerText())), await bank.locator("[data-recorded]").innerText().catch(() => null));
  const sale = await one("SELECT sku, amount_halalas, vat_halalas, provider FROM product_tool_purchases WHERE user_id = $1 AND amount_halalas IS NOT NULL", [people[me].id]);
  check(`${v}: the sale is the store's own price, recorded once`, sale?.sku === "DOCS_EMPLOYEE" && sale.amount_halalas === 9900 && sale.vat_halalas === 1485 && sale.provider === "manual", sale);
  await shot(owner.page, `${v}-8-owner-activated`);
  await owner.context.close();
  await a.page.reload();
  await upload(a.page, "daily-report-ar-libreoffice.pdf");
  await waitFor(async () => (await a.page.locator("[data-result]").getAttribute("data-result")) === "done");
  const opened = a.page.locator('[data-cta="zde-export"]');
  check(`${v}: after payment the export button opens`, await waitFor(async () => !(await opened.isDisabled())));
  const [download] = await Promise.all([a.page.waitForEvent("download"), opened.click()]);
  const file = await download.path();
  const bytes = file ? readFileSync(file) : Buffer.alloc(0);
  check(`${v}: the export is a real Excel file`, bytes.length > 100 && bytes.subarray(0, 2).toString() === "PK", { size: bytes.length });
  const invest = await call(me, "productTrials.access", { product: "INVEST" });
  check(`${v}: Invest stays locked: only the product bought opens`, invest.data && invest.data.allowed.export === false, invest);
  await shot(a.page, `${v}-9-export-open`);
  check(`${v}: no page error on the way`, a.errors.length === 0, a.errors);
  await a.context.close();
}

await browser.close();
await pool.end();
const failed = checks.filter(item => !item.ok);
writeFileSync(path.join(OUT_DIR, "checks.json"), JSON.stringify(checks, null, 2));
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
