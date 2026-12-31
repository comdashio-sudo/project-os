// Collections agent journey (owner's yes 2026-12-23: the try-out opens as soon as a mobile number is entered, with no manual approval, like Zero Data
// Entry and Invest; one try-out per number, a week long since the owner's «موافق» of 2026-12-23, drizzle/0087). Walked in a real browser against the production build and the real database, on a phone
// (390 px) and on a computer (1440 px), each with its own synthetic person:
//
//   the agent's page → «try» → the sign-in page wears the store (navy, the agent's name) → signed in: the mobile number alone opens the try-out
//   → the agent's screen: pasted invoices → a ranked board and a reminder text, nothing sent to anyone → the week ends → new runs and sending lock, a number can be left for the day subscriptions open
//   → the same number on a second e-mail gets no second try-out → a person whose number was still waiting for review before this change is not stuck.
//
// The week is ended by moving the trial's start and end a week and a minute into the past in the database, with its fixed-start trigger lifted for that one update (a browser
// cannot wait a week); that is the one write outside setup.
// Every person is synthetic (*.example.test), every phone number made up.
//
//   . env as scripts/e2e-zde-journey.mjs   pnpm build   node --import tsx scripts/e2e-collections-journey.mjs   OUT_DIR=./collections-journey-out
//   node --import tsx scripts/e2e-zde-journey.mjs            OUT_DIR=./collections-journey-out for screenshots
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import pg from "pg";
import { sdk } from "../server/_core/sdk.ts";
import { ownFileOpen, storeListed } from "../shared/storeCatalog.ts";
import { projectErrorMessages } from "../shared/projectErrors.ts";
// the server answers in the visitor's language, so the refusal is known by its code or by one of that code's messages
const isOwnFileClosed = error => typeof error === "string" && (error === "PROJECT_OS_OWN_FILE_CLOSED" || Object.values(projectErrorMessages.PROJECT_OS_OWN_FILE_CLOSED).includes(error));

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): the agent stays closed to buyers' own invoices, and off the store's list, until its quality card passes. The journey
// reads both from the same catalogue the store and the server use, walks the agent as it is today, and fails where the page or the server says otherwise.
// The full journey below runs once it opens; scripts/e2e-open-journeys-local.sh walks it while it is closed, by opening it in a throw-away copy only.
const OPEN = ownFileOpen("COLLECTIONS");
const LISTED = storeListed("COLLECTIONS");
console.log(`Collections is ${OPEN ? "open" : "closed"} to buyers' own files and ${LISTED ? "listed" : "not listed"} in the store (shared/storeCatalog.ts)`);

const PORT = Number(process.env.COLLECTIONS_JOURNEY_PORT ?? 3332);
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = process.env.OUT_DIR ?? "./collections-journey-out";
const ownerUrl = new URL(process.env.DATABASE_URL ?? "");
if (ownerUrl.pathname !== "/project_os_integration_test") { console.error("Refusing to run: DATABASE_URL must name project_os_integration_test."); process.exit(2); }
if (!process.env.SERVER_DATABASE_URL) { console.error("SERVER_DATABASE_URL (the restricted application role) is required."); process.exit(2); }
mkdirSync(OUT_DIR, { recursive: true });
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/")("playwright");
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM ?? undefined;

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: Boolean(ok), ...(detail === undefined ? {} : { detail }) }); console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`); };
const waitFor = async (condition, ms = 20000) => { const until = Date.now() + ms; while (Date.now() < until) { if (await condition().catch(() => false)) return true; await new Promise(resolve => setTimeout(resolve, 150)); } return false; };
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const one = async (sql, params = []) => (await pool.query(sql, params)).rows[0];

const stamp = Date.now().toString(36);
const OWNER_EMAIL = `cols-owner-${stamp}@example.test`;
const server = spawn(process.execPath, ["dist/index.js"], { env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), DATABASE_URL: process.env.SERVER_DATABASE_URL, OWNER_EMAIL } });
let serverLog = ""; server.stdout.on("data", chunk => { serverLog += chunk; }); server.stderr.on("data", chunk => { serverLog += chunk; });
process.on("exit", () => server.kill("SIGTERM"));
for (let i = 0; i < 100; i++) {
  try { if ((await fetch(`${BASE_URL}/healthz`)).ok) break; } catch { /* not up yet */ }
  await new Promise(resolve => setTimeout(resolve, 200));
  if (i === 99) { console.error("server did not start:\n" + serverLog.slice(-600)); process.exit(1); }
}

const people = {};
const person = async key => {
  const email = `cols-${key}-${stamp}@example.test`; const openId = `cols-journey-${key}-${stamp}`;
  await pool.query("INSERT INTO users (open_id, name, email, login_method, role) VALUES ($1, $2, $3, 'test', 'user')", [openId, `Cols ${key}`, email]);
  const user = await one("SELECT id FROM users WHERE open_id = $1", [openId]);
  people[key] = { id: user.id, email, token: await sdk.issueSession(openId, { name: `Cols ${key}` }) };
};
const call = async (who, procedure, input, method = "GET") => {
  const wire = { 0: { json: input } };
  const url = method === "POST" ? `${BASE_URL}/api/trpc/${procedure}?batch=1` : `${BASE_URL}/api/trpc/${procedure}?batch=1&input=${encodeURIComponent(JSON.stringify(wire))}`;
  const response = await fetch(url, { method, headers: { "content-type": "application/json", cookie: `app_session_id=${people[who].token}` }, body: method === "POST" ? JSON.stringify(wire) : undefined });
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.[0]?.error) return { error: body?.[0]?.error?.json?.message ?? String(response.status) };
  return { data: body[0].result.data.json };
};
const browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
const open = async (who, viewport) => {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600, locale: "ar-SA", timezoneId: "Asia/Riyadh" });
  if (who) await context.addCookies([{ name: "app_session_id", value: people[who].token, url: BASE_URL }]);
  const page = await context.newPage(); page.setDefaultTimeout(20_000);
  // `pnpm build` leaves every tool page closed as committed; the site's build (scripts/build-vercel.mjs) opens the ones the catalogue opens, and so does this
  if (ownFileOpen("COLLECTIONS")) await page.route(/\/tools\/collections\/(index\.html)?(\?.*)?$/, async route => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/(<html [^>]*?) data-own="closed"/, "$1") }); });
  const errors = []; page.on("pageerror", error => errors.push(String(error.message).slice(0, 160)));
  return { context, page, errors };
};
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT_DIR, `${name}.png`), fullPage: true }); };
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const state = page => page.locator("[data-trial-state]").first().getAttribute("data-trial-state");
const giveNumber = async (page, phone) => { await page.locator('input[inputmode="tel"]').fill(phone); await page.locator('form button[type="submit"]').click(); };
// a white page shows as rgb(255, 255, 255); the store's navy is dark
const isDark = color => { const [r, g, b] = (color.match(/\d+/g) ?? ["255", "255", "255"]).map(Number); return r + g + b < 200; };
const due = days => { const d = new Date(Date.now() - days * 86_400_000); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
const PASTED = ["رقم الفاتورة\tالعميل\tتاريخ الاستحقاق\tالمبلغ\tالمدفوع\tالبريد\tالجوال",
  `INV-101\tشركة المثال للمقاولات\t${due(75)}\t48000\t8000\tap@client-a.example.test\t0500000101`,
  `INV-102\tمؤسسة النموذج التجارية\t${due(20)}\t12500\t0\tfinance@client-b.example.test\t0500000102`,
  `INV-103\tمكتب العينة الهندسي\t${due(-10)}\t6000\t0\tpay@client-c.example.test\t0500000103`].join("\n");

// ---- the agent while it is closed to buyers' own files: the store lists it or not (as the catalogue says), its page asks for a number and opens the ready
// example in the browser, every way into the try-out on a buyer's own file ends at that form before any sign-in, and the server reads no invoice
const closedJourney = async (size, me) => {
  const v = size.label;
  const visitor = await open(null, size.viewport);
  await visitor.page.goto(`${BASE_URL}/products`);
  // since #1033 the front is for shopping: the agent is found by the problem («تحصيل») in the store's own search
  await waitFor(() => visitor.page.locator("[data-item]").first().isVisible());
  await visitor.page.locator("#sf-q").fill("تحصيل");
  await waitFor(() => visitor.page.locator(".sf-results").isVisible());
  const listed = await visitor.page.locator('.sf-results [data-item="COLLECTIONS"]').count();
  check(`${v}: the store ${LISTED ? "lists" : "does not list"} the agent, as the catalogue says`, (listed > 0) === LISTED, listed);
  await visitor.page.goto(`${BASE_URL}/products/collections`);
  const closedPanel = visitor.page.locator('[data-own-file="closed"]');
  check(`${v}: the agent's page says it is closed to the buyer's own file, with the form to leave a number`, await waitFor(() => closedPanel.isVisible()) && (await closedPanel.locator("form").count()) === 1);
  if (!LISTED) check(`${v}: the agent's page says it is being tested and is not in the store yet`, await visitor.page.locator('[data-section="testing"]').isVisible());
  check(`${v}: the page's button leads to that form, not to a sign-in or a payment`, (await visitor.page.locator('[data-cta="own-file-lead"]').first().getAttribute("href")) === "#lead" && (await visitor.page.locator('[data-cta="subscribe"], [data-cta="product-trial"]').count()) === 0);
  check(`${v}: the agent's page fits the screen`, (await overflow(visitor.page)) <= 1, await overflow(visitor.page));
  await shot(visitor.page, `${v}-1-agent-page`);
  await visitor.page.goto(`${BASE_URL}/tools/collections/index.html`);
  check(`${v}: the ready example shows today's list with a message, says it is made-up, and takes no file`, await waitFor(async () => /اليوم/.test(await visitor.page.locator("#state").innerText())) && (await visitor.page.locator(".own-file-closed").isVisible()) && (await visitor.page.locator('input[type="file"]').count()) === 0);
  await shot(visitor.page, `${v}-2-example`);
  for (const way of ["/try/collections", "/collections/try"]) {
    await visitor.page.goto(`${BASE_URL}${way}`);
    check(`${v}: a visitor opening ${way} lands on the agent's form, before any sign-in`, await waitFor(async () => /\/products\/collections#lead$/.test(visitor.page.url())), visitor.page.url());
  }
  check(`${v}: no page error on the way`, visitor.errors.length === 0, visitor.errors);
  await visitor.context.close();
  const signedIn = await open(me, size.viewport);
  for (const way of ["/try/collections", "/collections/try"]) {
    await signedIn.page.goto(`${BASE_URL}${way}`);
    check(`${v}: signed in, ${way} also lands on the form, and no field takes invoices`, await waitFor(async () => /\/products\/collections#lead$/.test(signedIn.page.url())) && (await signedIn.page.locator('textarea, input[type="file"]').count()) === 0, signedIn.page.url());
  }
  await signedIn.context.close();
  const refused = await call(me, "collections.preview", { sheet: null, pasted: PASTED, documents: [], events: [], sender: "" }, "POST");
  check(`${v}: the server reads no invoice through collections.preview`, isOwnFileClosed(refused.error), refused);
  const trial = await one("SELECT count(*)::int AS n FROM product_trials WHERE started_by_user_id = $1", [people[me].id]);
  check(`${v}: nothing started a try-out for this person`, trial.n === 0, trial);
};

const SIZES = [{ label: "390", viewport: { width: 390, height: 844 }, phone: "0551240390" }, { label: "1440", viewport: { width: 1440, height: 900 }, phone: "0551241440" }];
for (const size of SIZES) {
  const v = size.label; const me = `visitor${v}`; const twin = `twin${v}`; const waiting = `waiting${v}`;
  await person(me); await person(twin); await person(waiting);
  if (!OPEN) { await closedJourney(size, me); continue; }

  // 1. the agent's page as a visitor → «try» → the sign-in page, in the store's own look
  const visitor = await open(null, size.viewport);
  await visitor.page.goto(`${BASE_URL}/products/collections`);
  const tryButton = visitor.page.locator('[data-cta="try-tool"]').first();
  check(`${v}: the agent's page shows its try button`, await waitFor(() => tryButton.isVisible()));
  await tryButton.click();
  await visitor.page.waitForURL(/\/login/);
  const login = visitor.page.locator("main[data-login-store]");
  check(`${v}: «try» opens a sign-in page that wears the store, not the platform's white page`, await waitFor(() => login.isVisible())
    && isDark(await login.evaluate(el => getComputedStyle(el).backgroundColor)), await login.evaluate(el => getComputedStyle(el).backgroundColor).catch(() => null));
  check(`${v}: the sign-in page names the agent`, /وكيل التحصيل/.test(await login.innerText()), (await login.innerText().catch(() => "")).slice(0, 200));
  await visitor.page.waitForTimeout(800); // the page fades in
  check(`${v}: the sign-in page fits the screen`, (await overflow(visitor.page)) <= 1, await overflow(visitor.page));
  await shot(visitor.page, `${v}-1-sign-in`);
  await visitor.context.close();

  // 2. a person whose number was already waiting for a review (a review-only tool) is not stuck on the agent
  // the number is given through the API: the review-only tool's sign-up page (/try/autopilot) now goes to its lead form while that tool is closed
  const w = await open(waiting, size.viewport);
  await call(waiting, "productTrials.registerIdentity", { phone: `05512${v.padStart(5, "9")}` }, "POST");
  const waitingRow = await one("SELECT i.status FROM product_trial_identities i JOIN product_trial_accounts a ON a.identity_id = i.id WHERE a.user_id = $1", [people[waiting].id]);
  const waitingAccess = await call(waiting, "collections.access");
  check(`${v}: a number still waiting for review can start the agent's try-out at once`, waitingRow?.status === "pending_review" && waitingAccess.data?.state === "none", { waitingRow, waitingAccess });
  await w.context.close();

  // the site's root is the store for everyone (coordinator's buyer check 2026-12-23): signed out, /workspace asks to sign in and comes back to it
  const out = await open(null, size.viewport);
  await out.page.goto(`${BASE_URL}/workspace`);
  check(`${v}: signed out, the workspace's address opens the sign-in page that comes back to it`, await waitFor(async () => new URL(out.page.url()).pathname === "/login" && new URL(out.page.url()).searchParams.get("next") === "/workspace"), out.page.url());
  await out.context.close();

  // 3. signed in: the root stays the store, with «مساحة عملي» to the workspace; then the mobile number alone opens the try-out, with no review
  const a = await open(me, size.viewport);
  await a.page.goto(`${BASE_URL}/`);
  const mine = a.page.locator('header [data-cta="my-workspace"]');
  check(`${v}: signed in, the root shows the store and «مساحة عملي»`, await waitFor(() => mine.isVisible()) && (await a.page.locator("[data-item]").count()) > 0);
  await a.page.waitForTimeout(2500);
  check(`${v}: and stays the store (no switch to the workspace after a moment)`, new URL(a.page.url()).pathname === "/" && (await a.page.locator("[data-item]").count()) > 0 && await mine.isVisible());
  await shot(a.page, `${v}-2a-root-signed-in`);
  await mine.click();
  check(`${v}: «مساحة عملي» opens the workspace at its own address`, await waitFor(async () => new URL(a.page.url()).pathname === "/workspace" && (await a.page.locator("[data-item]").count()) === 0), a.page.url());
  await waitFor(async () => (await a.page.locator("main h1, main h2").count()) > 0, 10000);
  await shot(a.page, `${v}-2b-workspace`);
  await a.page.goto(`${BASE_URL}/try/collections`);
  check(`${v}: before the try-out the page asks for the mobile number`, await waitFor(async () => (await state(a.page)) === "identity_required"));
  await giveNumber(a.page, size.phone);
  check(`${v}: the number alone opens the try-out, with no review`, await waitFor(async () => (await state(a.page)) === "trial_available"));
  await shot(a.page, `${v}-2-try-out-open`);

  // 4. the agent in the browser: the sheet stays on the device, what it can't know is asked, no figure shows before «yes», and «yes» starts the week
  await a.page.goto(`${BASE_URL}/collections/try`);
  check(`${v}: the agent's address hands over to the agent in the browser`, await waitFor(async () => new URL(a.page.url()).pathname === "/tools/collections/index.html"), a.page.url());
  await a.page.getByRole("button", { name: "ابدأ بملفي" }).click();
  const outboundBefore = (serverLog.match(/resend|sendMail|whatsapp/gi) ?? []).length;
  await a.page.setInputFiles("#pick", { name: "receivables.tsv", mimeType: "text/tab-separated-values", buffer: Buffer.from(PASTED, "utf8") });
  check(`${v}: it asks which figure is owed before showing any`, await waitFor(async () => (await a.page.locator('#asks [data-q="owe"]').count()) === 1) && (await a.page.locator("#confirm").count()) === 0);
  for (let k = 0; k < 12 && (await a.page.locator("#asks .ask").count()); k++) { await a.page.locator("#asks .opts button").first().click(); await a.page.waitForTimeout(100); }
  check(`${v}: it reads the sheet back in words and waits for a yes`, await waitFor(async () => /شركة المثال للمقاولات/.test(await a.page.locator("#confirm").innerText())));
  check(`${v}: reading the sheet started nothing`, (await call(me, "collections.access")).data?.state === "none");
  await a.page.locator("#yes").click();
  check(`${v}: three invoices are on the list`, await waitFor(async () => (await a.page.locator("#all .job").count()) === 3));
  await a.page.evaluate(() => { document.querySelector("#jobs button")?.click(); });
  const draft = await a.page.locator(".letter pre").first().innerText().catch(() => "");
  check(`${v}: a reminder text is ready for the person to send themselves`, new Date(Date.now() + 3 * 3600_000).getUTCDay() >= 5 || (draft.length > 40 && /INV-101/.test(draft)), draft.slice(0, 160)); // no reminders on a Friday or a Saturday, by the clock in Riyadh as the tool reads it (UTC said Thursday until 3 in the morning of Friday, 2027-01-01)
  check(`${v}: nothing was sent to the debtors by the server`, (serverLog.match(/resend|sendMail|whatsapp/gi) ?? []).length === outboundBefore);
  const row = await one("SELECT first_result_at, expires_at FROM product_trials WHERE started_by_user_id = $1 AND product_code = 'COLLECTIONS'", [people[me].id]);
  check(`${v}: the first result started one week on the server's clock`, row && new Date(row.expires_at).getTime() - new Date(row.first_result_at).getTime() === 7 * 86_400_000, row);
  check(`${v}: the screen counts the time left`, await waitFor(async () => /باقٍ من تجربتك/.test(await a.page.locator("#days").innerText())));
  const clipped = await a.page.evaluate(() => [...document.querySelectorAll("main p, main h1, main h2")].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1); }).map(el => ({ text: el.textContent.slice(0, 40), left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right), ws: getComputedStyle(el).whiteSpace })));
  check(`${v}: no line of the agent's screen runs off the screen`, clipped.length === 0, clipped);
  check(`${v}: the agent's screen fits the screen`, (await overflow(a.page)) <= 1, await overflow(a.page));
  await shot(a.page, `${v}-3-board`);

  // 5. the week ends: new runs and sending lock, what was read stays with the way to subscribe, and the server refuses a new plan
  // sixty days back, so that the week is over before the days the tool was closed: a week that met them gets that time back (OWN_FILE_CLOSED_PERIODS)
  // the trial's start and end are fixed by a trigger in production; the test lifts it for this one row, as the database owner, and puts it straight back
  const db = await pool.connect();
  try {
    await db.query("BEGIN"); await db.query("ALTER TABLE product_trials DISABLE TRIGGER product_trials_start_is_fixed");
    await db.query("UPDATE product_trials SET first_result_at = first_result_at - interval '60 days', expires_at = expires_at - interval '60 days' WHERE started_by_user_id = $1 AND product_code = 'COLLECTIONS'", [people[me].id]);
    await db.query("ALTER TABLE product_trials ENABLE TRIGGER product_trials_start_is_fixed"); await db.query("COMMIT");
  } finally { db.release(); }
  await a.page.reload();
  check(`${v}: after the week the screen says the try-out ended, with nothing charged`, await waitFor(async () => (await a.page.locator('#door[data-state="trial_ended"]').count()) === 1) && /لم يُخصم/.test(await a.page.locator("#door").innerText()));
  check(`${v}: and no reminder can be opened after the end`, (await a.page.locator("#jobs, .letter").count()) === 0);
  // not sold yet (shared/storeHeldTrial.ts): the way on is to leave a number, on the agent's page and on its try-out page, and no checkout shows anywhere
  await a.page.locator("#door a.btn").click();
  check(`${v}: the end is not a dead end: a number can be left to be told when subscriptions open`, await waitFor(async () => (await a.page.locator('[data-sale="not-open"] form').count()) === 1) && (await a.page.locator('[data-checkout], [data-cta="subscribe"]').count()) === 0);
  await a.page.goto(`${BASE_URL}/try/collections`);
  check(`${v}: the try-out page says the week ended and offers no payment`, await waitFor(async () => (await state(a.page)) === "trial_expired" && (await a.page.locator('[data-sale="not-open"]').count()) === 1) && (await a.page.locator('[data-checkout]').count()) === 0);
  const late = await call(me, "collections.start", { lines: 3 }, "POST");
  check(`${v}: the server refuses a new file after the week`, Boolean(late.error), late);
  await shot(a.page, `${v}-4-ended`);
  check(`${v}: no page error on the way`, a.errors.length === 0, a.errors);
  await a.context.close();

  // 6. the same number on a second e-mail: no second try-out
  const t = await open(twin, size.viewport);
  await t.page.goto(`${BASE_URL}/try/collections`);
  await waitFor(async () => (await state(t.page)) === "identity_required");
  await giveNumber(t.page, `+966 ${size.phone.slice(1, 3)} ${size.phone.slice(3)}`);
  check(`${v}: the same number from a second e-mail gets no second try-out`, await waitFor(async () => (await state(t.page)) === "trial_used_by_other_account"), await state(t.page).catch(() => null));
  await t.context.close();
}

await browser.close();
await pool.end();
const failed = checks.filter(item => !item.ok);
writeFileSync(path.join(OUT_DIR, "checks.json"), JSON.stringify(checks, null, 2));
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
