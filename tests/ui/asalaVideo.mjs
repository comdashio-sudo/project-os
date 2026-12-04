// Q-19 (D), owner order «للفيديو»: two continuous browser recordings (1920x1080, Arabic, light theme) of the villa compound demo structure
// (scripts/demo/asalaStructure.ts: 491 villas, 17 zones, 8 sections, 136 activities), on fabricated data in the isolated test database.
//
//   Journey 1: project board → import hub → «ملفات PMC» → «حالة الوحدة-النشاط» → choose a fabricated CSV → «فحص الملف» (preview) → confirm →
//              villa 250's card on item S3-A05 → the PMC report («آخر التحديثات», the site percentage) → back to the project board.
//   Journey 2: master plan on the project board → click villa 250 → its card → «تحديث الإنجاز» → villa + item → save → back to villa 250 → update log.
//
// Each step is recorded as it happens; a step that does not exist or fails is written to steps.json as a gap (nothing is built to hide it).
// Local only, not in CI (Actions minutes are rationed), like the other tests/ui scripts:
//
//   . env (DATABASE_URL = owner of project_os_integration_test, SERVER_DATABASE_URL = project_os_app on it, JWT_SECRET)   pnpm build
//   node --import tsx tests/ui/asalaVideo.mjs            OUT_DIR=docs/screenshots/asala-video VIDEO_PORT=4010
//
// The server runs from dist/ with storage pointed at a tiny in-memory fake S3 on 127.0.0.1 (the import file goes there by its signed PUT, as in
// production). Each run seeds a NEW demo project (code VID-xxxx) in the demo tenant, so the recordings start from the same state. Prints no secret.
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import pg from "pg";
import { sdk } from "../../server/_core/sdk.ts";
import { seedAsalaProject } from "../../scripts/demo/asalaStructure.ts";

const PORT = Number(process.env.VIDEO_PORT ?? 4010);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.env.OUT_DIR ?? "docs/screenshots/asala-video";
const ownerUrl = new URL(process.env.DATABASE_URL ?? "http://invalid/");
if (ownerUrl.pathname !== "/project_os_integration_test") { console.error("Refusing to run: DATABASE_URL must name project_os_integration_test."); process.exit(2); }
if (!process.env.SERVER_DATABASE_URL || new URL(process.env.SERVER_DATABASE_URL).pathname !== "/project_os_integration_test") { console.error("SERVER_DATABASE_URL (project_os_app on project_os_integration_test) is required."); process.exit(2); }
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"))("playwright");
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
mkdirSync(OUT_DIR, { recursive: true });

// ------------------------------------------------------------------ the demo project (fabricated), the demo administrator's session
const pool = new pg.Pool({ connectionString: ownerUrl.toString() });
const demoEmail = "demo.admin@example.test";
const openId = `email:${createHash("sha256").update(demoEmail).digest("hex").slice(0, 40)}`;
const { rows: [admin] } = await pool.query("SELECT u.id, m.tenant_id FROM users u JOIN memberships m ON m.user_id = u.id AND m.status = 'active' WHERE u.open_id = $1 ORDER BY m.created_at LIMIT 1", [openId]);
if (!admin) { console.error("The synthetic demo administrator is not seeded (scripts/seed-demo-tenant.mjs)."); process.exit(2); }
const TENANT = admin.tenant_id;
const code = `VID-${randomUUID().slice(0, 4).toUpperCase()}`;
const client = await pool.connect();
let PROJECT;
try {
  await client.query("BEGIN");
  PROJECT = (await seedAsalaProject(client, { tenantId: TENANT, ownerId: admin.id, code, name: "مجمع فلل نموذجي — فيديو (عرض)", withActuals: true })).projectId;
  await client.query("COMMIT");
} catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
const token = await sdk.issueSession(openId, { name: "Demo Admin" });
const VILLA = 250, ITEM = "S3-A05", ITEM2 = "S3-A06", VILLA2_ITEM = "S4-A02";
const today = new Date().toISOString().slice(0, 10);
// the fabricated import file: three rows of the status template (villa, activity code, status, date)
const csvPath = path.join(OUT_DIR, "demo-status-import.csv");
writeFileSync(csvPath, `رقم الوحدة,رمز النشاط,الحالة,التاريخ\n${VILLA},${ITEM},COMPLETE,${today}\n${VILLA},${ITEM2},IN_PROGRESS,${today}\n${VILLA + 1},${ITEM},COMPLETE,${today}\n`);

// ------------------------------------------------------------------ fake S3 (in memory) and the production server pointed at it
const objects = new Map();
const s3 = createServer((request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*"); response.setHeader("Access-Control-Allow-Methods", "PUT, GET, HEAD, DELETE, OPTIONS"); response.setHeader("Access-Control-Allow-Headers", "*"); response.setHeader("Access-Control-Expose-Headers", "ETag");
  if (request.method === "OPTIONS") { response.writeHead(204); response.end(); return; }
  const chunks = []; request.on("data", chunk => chunks.push(chunk));
  request.on("end", () => {
    const key = decodeURIComponent((request.url ?? "").split("?")[0]);
    if (request.method === "PUT") { const body = Buffer.concat(chunks); objects.set(key, body); response.writeHead(200, { ETag: `"${createHash("md5").update(body).digest("hex")}"` }); response.end(); }
    else if (request.method === "GET" || request.method === "HEAD") { const body = objects.get(key); if (!body) { response.writeHead(404); response.end(); } else { response.writeHead(200, { "content-length": body.length }); response.end(request.method === "GET" ? body : undefined); } }
    else if (request.method === "DELETE") { objects.delete(key); response.writeHead(204); response.end(); }
    else { response.writeHead(405); response.end(); }
  });
});
await new Promise(resolve => s3.listen(0, "127.0.0.1", resolve));
const server = spawn(process.execPath, ["dist/index.js"], {
  env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), DATABASE_URL: process.env.SERVER_DATABASE_URL, STORAGE_S3_ENDPOINT: `http://127.0.0.1:${s3.address().port}`, STORAGE_S3_REGION: "local", STORAGE_S3_ACCESS_KEY_ID: "rehearsal-key", STORAGE_S3_SECRET_ACCESS_KEY: "rehearsal-secret", STORAGE_BUCKET: "rehearsal-bucket" },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverLog = ""; server.stdout.on("data", chunk => { serverLog += chunk; }); server.stderr.on("data", chunk => { serverLog += chunk; });
for (let i = 0; i < 100; i++) {
  try { if ((await fetch(`${BASE}/healthz`)).ok) break; } catch { /* not up yet */ }
  await new Promise(resolve => setTimeout(resolve, 200));
  if (i === 99) { console.error("server did not start"); process.exit(1); }
}
const stop = () => { try { server.kill("SIGTERM"); } catch { /* gone */ } s3.close(); };
process.on("exit", stop);

// ------------------------------------------------------------------ recording helpers
const P = `/projects/${TENANT}/${PROJECT}`, M = `/m/${TENANT}/${PROJECT}`;
const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args: ["--no-sandbox"] });
const steps = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function newRecording(name) {
  const dir = path.join(OUT_DIR, `.raw-${name}`); rmSync(dir, { recursive: true, force: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "ar-SA", colorScheme: "light", deviceScaleFactor: 1, recordVideo: { dir, size: { width: 1920, height: 1080 } } });
  await context.addInitScript(() => {
    try { localStorage.setItem("project-os-language", "ar"); localStorage.setItem("theme", "light"); } catch { /* storage blocked */ }
    // a fixed caption in the corner of every frame: the step, and that everything is fabricated demo data
    const paint = () => {
      if (!document.body || document.getElementById("__video_caption")) return;
      const box = document.createElement("div"); box.id = "__video_caption";
      box.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:2147483647;max-width:720px;padding:10px 14px;border-radius:10px;background:rgba(15,23,42,.88);color:#fff;font:600 18px/1.5 system-ui,sans-serif;direction:rtl;pointer-events:none";
      box.innerHTML = '<div id="__video_step"></div><div style="font-weight:400;font-size:13px;opacity:.8">بيانات عرض مختلقة · نسخة اختبار معزولة · ليست بيئة الإنتاج</div>';
      document.body.appendChild(box);
      const step = sessionStorage.getItem("__video_step"); if (step) box.querySelector("#__video_step").textContent = step;
    };
    document.addEventListener("DOMContentLoaded", paint); setInterval(paint, 300);
  });
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE }]);
  const page = await context.newPage();
  return { context, page, dir };
}
async function caption(page, text) {
  await page.evaluate(value => { sessionStorage.setItem("__video_step", value); const el = document.getElementById("__video_step"); if (el) el.textContent = value; }, text).catch(() => {});
}
async function finishRecording({ context, page, dir }, name) {
  const video = page.video(); await context.close();
  const raw = await video.path(); const webm = path.join(OUT_DIR, `${name}.webm`); renameSync(raw, webm); rmSync(dir, { recursive: true, force: true });
  const mp4 = path.join(OUT_DIR, `${name}.mp4`);
  const ffmpeg = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-c:v", "libx264", "-preset", "veryslow", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4]);
  if (ffmpeg.status === 0 && existsSync(mp4)) { rmSync(webm); return mp4; }
  return webm;
}
async function step(journey, id, title, run) {
  const started = Date.now();
  try { const note = await run(); steps.push({ journey, id, title, works: true, note: note ?? "" }); console.log(`ok   ${journey}.${id} ${title}${note ? ` — ${note}` : ""}`); }
  catch (error) { const note = String(error?.message ?? error).split("\n")[0].slice(0, 300); steps.push({ journey, id, title, works: false, note }); console.log(`GAP  ${journey}.${id} ${title} — ${note}`); }
  finally { steps[steps.length - 1].seconds = Math.round((Date.now() - started) / 100) / 10; }
}
const frame = (page, name) => page.screenshot({ path: path.join(OUT_DIR, `${name}.png`) });
async function smoothScroll(page, locator) { await locator.evaluate(el => el.scrollIntoView({ behavior: "smooth", block: "center" })).catch(() => {}); await pause(900); }
async function highlight(locator) { await locator.evaluate(el => { el.style.outline = "4px solid #f59e0b"; el.style.outlineOffset = "3px"; }).catch(() => {}); }
const mainText = page => page.locator("body").innerText();
// a villa on the saved drawing is clicked where its number is drawn (the shapes' order is not the villas' order once a drawing is saved)
async function clickVilla(page, section, number) {
  const label = section.locator(`text[data-villa-number="${number}"], text[data-villa-detail="${number}"]`).first();
  if (await label.count()) { await smoothScroll(page, label); const box = await label.boundingBox(); if (box) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); return; } }
  await section.locator("polygon").nth(number - 1).click({ force: true });
}

// ================================================================== journey 1: import → villa + item → report → project board
{
  const rec = await newRecording("journey-1-import"); const { page } = rec;
  let heroBefore = null, heroAfter = null;
  await step(1, "1", "لوحة المشروع قبل الاستيراد", async () => {
    await page.goto(`${BASE}${P}/controls`, { waitUntil: "networkidle" }); await caption(page, "1) لوحة المشروع قبل الاستيراد"); await pause(2500);
    heroBefore = (await mainText(page)).match(/الإنجاز الموزون\s*([\d.]+%)/)?.[1] ?? null;
    await frame(page, "j1-01-board-before"); return heroBefore ? `الإنجاز الموزون ${heroBefore}` : "لم يُقرأ رقم الإنجاز";
  });
  await step(1, "2", "مركز الاستيراد ← «ملفات PMC»", async () => {
    await page.goto(`${BASE}${P}/import`, { waitUntil: "networkidle" }); await caption(page, "2) مركز الاستيراد: ملفات PMC"); await pause(1800);
    const card = page.locator(`a[href$="/pmc?tab=import"]`).first(); await highlight(card); await pause(900); await card.click();
    await page.waitForURL(/tab=import/); await page.waitForLoadState("networkidle"); await pause(1200);
  });
  await step(1, "3", "اختيار «حالة الوحدة-النشاط» والملف ثم «فحص الملف» (المعاينة)", async () => {
    await caption(page, "3) استيراد ملف: حالة الوحدة-النشاط ← فحص الملف");
    const kind = page.getByText("حالة الوحدة-النشاط").first(); await smoothScroll(page, kind); await kind.click(); await pause(900);
    await page.locator("main input[type=file]").first().setInputFiles(csvPath); await pause(900);
    const analyze = page.getByRole("button", { name: "فحص الملف" }).first(); await smoothScroll(page, analyze); await analyze.click();
    await page.getByText("تقرير التحقق").first().waitFor({ timeout: 30000 }); await pause(800);
    const report = page.getByText("تقرير التحقق").first(); await smoothScroll(page, report); await pause(2500);
    await frame(page, "j1-02-import-preview");
    const grid = page.getByText("الملف بعد المعالجة").first(); await smoothScroll(page, grid); await pause(2500);
    const body = await mainText(page); const rows = body.match(/الصفوف:\s*(\d+)/)?.[1]; const rejected = body.match(/صفوف مرفوضة:\s*(\d+)/)?.[1];
    return `المعاينة: ${rows ?? "?"} صفوف، مرفوضة ${rejected ?? "?"} — الملف رُفع بعنوان موقّع إلى تخزين S3 محلي مزيّف`;
  });
  await step(1, "4", "تأكيد الاستيراد", async () => {
    await caption(page, "4) تأكيد الاستيراد بعد المعاينة");
    const confirm = page.getByRole("button", { name: /أؤكّد استيراد \d+ صف|حفظ الملف الموافَق عليه/ }).first(); await smoothScroll(page, confirm); await highlight(confirm); await pause(900);
    await confirm.click();
    await page.getByText(/تم الحفظ|ما حُفظ/).first().waitFor({ timeout: 60000 }); const done = page.getByText(/تم الحفظ|ما حُفظ/).first(); await smoothScroll(page, done); await pause(2500);
    await frame(page, "j1-03-import-saved");
  });
  await step(1, "5", `بطاقة الفيلا ${VILLA} على البند ${ITEM}`, async () => {
    await page.goto(`${BASE}${M}/unit/${VILLA}?activity=${ITEM}`, { waitUntil: "networkidle" }); await caption(page, `5) الفيلا ${VILLA} · البند ${ITEM} بعد الاستيراد`); await pause(3000);
    await frame(page, "j1-04-villa-card");
    const body = await mainText(page); if (!body.includes(ITEM) && !/مكتمل/.test(body)) throw new Error("البطاقة لا تُظهر البند ولا حالته");
    return /مكتمل/.test(body) ? "البطاقة تُظهر «مكتمل»" : "البطاقة لا تُظهر «مكتمل»";
  });
  await step(1, "6", "النتيجة في التقرير (PMC «آخر التحديثات»)", async () => {
    await page.goto(`${BASE}${P}/pmc`, { waitUntil: "networkidle" }); await caption(page, "6) النتيجة في التقرير: آخر التحديثات"); await pause(1500);
    await page.locator("button:visible", { hasText: "آخر التحديثات" }).first().click(); await pause(3000);
    const body = await mainText(page); const site = body.match(/الموقع\s*([\d.]+%)/)?.[1];
    await frame(page, "j1-05-report-latest-updates");
    const seen = new RegExp(String(VILLA)).test(body);
    if (!seen) throw new Error(`«آخر التحديثات» لا يذكر الفيلا ${VILLA} بعد الاستيراد (بطاقة «الموقع» ${site ?? "?"})`);
    return `يذكر الفيلا ${VILLA}؛ بطاقة «الموقع» ${site ?? "?"}`;
  });
  await step(1, "7", "التقرير الشهري", async () => {
    await page.goto(`${BASE}${P}/monthly-report`, { waitUntil: "networkidle" }); await caption(page, "7) التقرير الشهري بعد الاستيراد"); await pause(3000);
    await frame(page, "j1-06-monthly-report");
  });
  await step(1, "8", "لوحة المشروع بعد الاستيراد", async () => {
    await page.goto(`${BASE}${P}/controls`, { waitUntil: "networkidle" }); await caption(page, "8) لوحة المشروع بعد الاستيراد"); await pause(3000);
    heroAfter = (await mainText(page)).match(/الإنجاز الموزون\s*([\d.]+%)/)?.[1] ?? null;
    await frame(page, "j1-07-board-after");
    return `قبل ${heroBefore ?? "?"} ← بعد ${heroAfter ?? "?"}${heroBefore === heroAfter ? " (لم يتغير الرقم المعروض بدقة منزلة واحدة: 3 خلايا من 66,776)" : ""}`;
  });
  const file = await finishRecording(rec, "journey-1-import"); console.log("video", file);
}

// ================================================================== setup for journey 2 (not recorded): the plan, the drawing, villa 250 linked
const setupNotes = [];
{
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "ar-SA", colorScheme: "light" });
  await context.addInitScript(() => { try { localStorage.setItem("project-os-language", "ar"); } catch { /* blocked */ } });
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE }]);
  const page = await context.newPage();
  try {
    await page.goto(`${BASE}${P}/controls#manager-assurance`, { waitUntil: "networkidle" });
    const create = page.getByRole("button", { name: /إنشاء الخطة الرئيسية/ });
    if (await create.count()) { const inputs = create.first().locator("xpath=ancestor::form[1]").locator("input:visible"); await inputs.nth(0).fill("MP-VID"); await inputs.nth(1).fill("الماستر بلان (عرض)"); await create.first().click(); await pause(3000); setupNotes.push("أُنشئت الخطة الرئيسية من الشاشة"); }
    await page.locator('input[type="file"][accept*=".dxf"]').first().setInputFiles("docs/demo/master-plan-demo.dxf"); await pause(6000);
    const section = page.locator('input[type="file"][accept*=".dxf"]').first().locator("xpath=ancestor::section[1]");
    setupNotes.push((await section.innerText()).match(/مؤكَّد: \d+ · مقترح: \d+ · غير مربوط: \d+/)?.[0] ?? "");
    await section.locator("polygon").nth(VILLA - 1).click({ force: true }); await pause(1200);
    const confirmOne = section.getByRole("button", { name: /^تأكيد$/ });
    if (await confirmOne.count()) { await confirmOne.first().click(); await pause(800); setupNotes.push(`أُكّد ربط الفيلا ${VILLA} وحدها`); } else setupNotes.push(`لا زر «تأكيد» لربط فيلا واحدة بعد اختيارها (رسم DXF)`);
    const confirmAll = section.locator("[data-confirm-all]");
    if (!(await confirmOne.count()) && await confirmAll.count()) { await confirmAll.first().click(); await pause(800); setupNotes.push("أُكّدت كل المقترحات"); }
    await section.getByRole("button", { name: "حفظ التخطيط" }).click(); await pause(4000);
    setupNotes.push((await section.innerText()).match(/مؤكَّد: \d+ · مقترح: \d+ · غير مربوط: \d+/)?.[0] ?? "");
  } catch (error) { setupNotes.push(`فشل التجهيز: ${String(error?.message ?? error).split("\n")[0].slice(0, 200)}`); }
  await context.close();
  console.log("setup", setupNotes.filter(Boolean).join(" · "));
}

// ================================================================== journey 2: master plan → villa → card → «تحديث الإنجاز» → save → back → log
{
  const rec = await newRecording("journey-2-master-plan"); const { page } = rec;
  let section;
  await step(2, "1", "الماستر بلان على لوحة المشروع", async () => {
    await page.goto(`${BASE}${P}/controls#manager-assurance`, { waitUntil: "networkidle" }); await caption(page, "1) الماستر بلان على لوحة المشروع"); await pause(1500);
    section = page.locator('input[type="file"][accept*=".dxf"]').first().locator("xpath=ancestor::section[1]");
    await smoothScroll(page, section.locator("svg").filter({ has: page.locator("polygon") }).first()); await pause(2000);
    await frame(page, "j2-01-master-plan");
    const polygons = await section.locator("polygon").count(); if (!polygons) throw new Error("لا رسم محفوظ على الماستر بلان");
    return `${polygons} شكلًا على الرسم المحفوظ — ${(await section.innerText()).match(/مؤكَّد: \d+ · مقترح: \d+ · غير مربوط: \d+/)?.[0] ?? ""}`;
  });
  await step(2, "2", `النقر على الفيلا ${VILLA} ← بطاقتها`, async () => {
    await caption(page, `2) النقر على الفيلا ${VILLA}`);
    await clickVilla(page, section, VILLA); await pause(2500);
    await frame(page, "j2-02-villa-clicked");
    const card = page.getByRole("link", { name: "بطاقة الفيلا" }).first();
    if (await card.count()) await smoothScroll(page, card);
    if (!(await card.count())) throw new Error(`لا لوحة «معلومات الفيلا» ولا رابط «بطاقة الفيلا» بعد النقر (الربط غير مؤكَّد على الرسم المحفوظ)`);
    await highlight(card); await pause(900); await card.click(); await page.waitForLoadState("networkidle"); await pause(2500);
  });
  await step(2, "3", "بطاقة الفيلا", async () => {
    if (!page.url().includes(`/unit/${VILLA}`)) { await page.goto(`${BASE}${M}/unit/${VILLA}?activity=${VILLA2_ITEM}`, { waitUntil: "networkidle" }); await caption(page, `3) بطاقة الفيلا ${VILLA} (فُتحت بعنوانها: لم تُفتح من الماستر بلان)`); await pause(2500); await frame(page, "j2-03-villa-card"); throw new Error("فُتحت البطاقة بعنوانها لأن النقر على الماستر بلان لم يفتحها"); }
    await caption(page, `3) بطاقة الفيلا ${VILLA}`); await pause(2000); await frame(page, "j2-03-villa-card");
  });
  await step(2, "4", "«تحديث الإنجاز» يحتفظ بالفيلا والبند", async () => {
    await caption(page, "4) «تحديث الإنجاز» من البطاقة");
    const link = page.getByRole("link", { name: "تحديث الإنجاز" }).first(); await highlight(link); await pause(900); await link.click(); await page.waitForLoadState("networkidle"); await pause(2500);
    await frame(page, "j2-04-progress-opened");
    const url = page.url(); const body = await mainText(page);
    const keeps = /unit=|villa=/.test(url) || new RegExp(`${VILLA}`).test(body.split("آخر التحديثات")[0] ?? "");
    if (!keeps) throw new Error(`الشاشة تفتح فارغة (${new URL(url).pathname.replace(TENANT, "…").replace(PROJECT, "…")}) دون الفيلا ${VILLA} ولا البند: يُختاران من جديد`);
  });
  await step(2, "5", `اختيار الفيلا ${VILLA} والبند ${VILLA2_ITEM} يدويًا ثم «احفظ»`, async () => {
    await caption(page, `5) اختيار البند ${VILLA2_ITEM} والفيلا ${VILLA} يدويًا ← مكتمل ← احفظ`);
    const combo = page.locator("[data-combobox=activity]").first(); await combo.click(); await pause(500);
    await page.keyboard.type(VILLA2_ITEM, { delay: 80 }); await pause(900);
    await page.getByRole("option").filter({ hasText: VILLA2_ITEM }).first().click(); await pause(1200);
    await page.getByRole("radio", { name: "فلل محددة" }).or(page.getByRole("button", { name: "فلل محددة" })).first().click(); await pause(900);
    const search = page.getByLabel("ابحث برقم الفيلا").first(); await search.click(); await page.keyboard.type(String(VILLA), { delay: 80 }); await pause(1000);
    await page.locator("label:visible").filter({ hasText: new RegExp(`^\\s*${VILLA}\\s*$`) }).first().click(); await pause(1000);
    await page.getByRole("radio", { name: "مكتمل" }).or(page.getByRole("button", { name: "مكتمل", exact: true })).first().click(); await pause(900);
    await frame(page, "j2-05-progress-filled");
    const save = page.getByRole("button", { name: "احفظ", exact: true }).first(); await highlight(save); await pause(900); await save.click(); await pause(2500);
    const again = page.getByRole("button", { name: /^احفظ/ }).filter({ hasText: /\d/ }); if (await again.count()) { await again.first().click(); await pause(2500); }
    await frame(page, "j2-06-progress-saved");
    const body = await mainText(page); const latest = body.split("آخر التحديثات")[1] ?? "";
    if (!new RegExp(`فيلا ${VILLA}|${VILLA}`).test(latest)) throw new Error("لم يظهر الحفظ في «آخر التحديثات» على الشاشة");
    return "ظهر في «آخر التحديثات»";
  });
  await step(2, "6", `العودة إلى الفيلا ${VILLA} على الماستر بلان بحالتها الجديدة`, async () => {
    await page.goto(`${BASE}${P}/controls#manager-assurance`, { waitUntil: "networkidle" }); await caption(page, `6) العودة إلى الفيلا ${VILLA} على الماستر بلان`); await pause(1500);
    section = page.locator('input[type="file"][accept*=".dxf"]').first().locator("xpath=ancestor::section[1]");
    await clickVilla(page, section, VILLA); await pause(2500);
    await frame(page, "j2-07-back-on-plan");
    const card = page.getByRole("link", { name: "بطاقة الفيلا" }).first(); if (!(await card.count())) throw new Error("لا تظهر لوحة الفيلا بعد النقر");
    await smoothScroll(page, card); await pause(2500); await frame(page, "j2-07-back-on-plan");
    const panel = await card.locator("xpath=ancestor::*[self::div or self::section][2]").innerText();
    const weighted = panel.match(/الإنجاز الموزون\s*(\S+)/)?.[1]; const current = panel.match(/النشاط الحالي\s*([^\n]+)/)?.[1];
    if (!weighted || weighted === "—") throw new Error(`اللوحة تظهر لكن «الإنجاز الموزون» = «${weighted ?? "?"}» والنشاط الحالي «${current ?? "?"}»: لا تعكس التحديث المحفوظ`);
    return `الإنجاز الموزون ${weighted} · النشاط الحالي ${current ?? "?"}`;
  });
  await step(2, "7", "سجل التحديثات يُظهر التحديث", async () => {
    await page.goto(`${BASE}${P}/progress-log`, { waitUntil: "networkidle" }); await caption(page, "7) سجل تحديثات الإنجاز"); await pause(3000);
    await frame(page, "j2-08-progress-log");
    const body = await mainText(page); if (!(body.includes(VILLA2_ITEM) || body.includes("التمديدات الكهروميكانيكية — بند 2")) || !body.includes(String(VILLA))) throw new Error(`السجل لا يذكر الفيلا ${VILLA} ولا البند ${VILLA2_ITEM}`);
    return "السجل يذكر التحديث";
  });
  const file = await finishRecording(rec, "journey-2-master-plan"); console.log("video", file);
}

await browser.close(); await pool.end(); stop();
writeFileSync(path.join(OUT_DIR, "steps.json"), JSON.stringify({ recordedAt: new Date().toISOString(), project: code, setup: setupNotes.filter(Boolean), steps }, null, 2) + "\n");
for (const name of readdirSync(OUT_DIR)) if (name.startsWith(".raw-")) rmSync(path.join(OUT_DIR, name), { recursive: true, force: true });
console.log(JSON.stringify({ steps: steps.length, works: steps.filter(s => s.works).length, gaps: steps.filter(s => !s.works).map(s => `${s.journey}.${s.id}`) }));
process.exit(0);
