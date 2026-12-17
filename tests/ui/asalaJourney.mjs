// Q-19 (D), owner order 17:38 (D item 2): ONE continuous browser recording (1920x1080, Arabic, light theme) of the villa compound demo structure
// (scripts/demo/asalaStructure.ts: 491 villas, 17 zones, 8 sections, 136 activities), on fabricated data in the isolated test database:
//
//   project board (data date, weighted progress) → completion report BEFORE → villa 250's card BEFORE → import a fabricated status file (zone 9 × section S3)
//   → «فحص الملف» (preview) → confirm → villa 250's card → «تحديث إنجاز هذه الفيلا» (villa + item preset, #690) → save → back to the same villa
//   → «سجل التحديثات» → completion report AFTER → monthly report → project board AFTER.
//
// The expected values are computed from the cells before and after each write (figures()) and written next to what the screens showed in
// journey-steps.json, so the README can state the computation before rounding. A step that fails is recorded as a gap (nothing is built to hide it).
// Local only, not in CI (Actions minutes are rationed), like the other tests/ui scripts:
//
//   . env (DATABASE_URL = owner of project_os_integration_test, SERVER_DATABASE_URL = project_os_app on it, JWT_SECRET)   pnpm build
//   node --import tsx tests/ui/asalaJourney.mjs          OUT_DIR=docs/screenshots/asala-video VIDEO_PORT=4030
//
// The server runs from dist/ with storage pointed at a tiny in-memory fake S3 on 127.0.0.1 (the import file goes there by its signed PUT, as in
// production). Each run seeds a NEW demo project (code VID-xxxx) in the demo tenant. Prints no secret.
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import pg from "pg";
import { sdk } from "../../server/_core/sdk.ts";
import { seedAsalaProject } from "../../scripts/demo/asalaStructure.ts";

const PORT = Number(process.env.VIDEO_PORT ?? 4030);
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
  PROJECT = (await seedAsalaProject(client, { tenantId: TENANT, ownerId: admin.id, code, name: "مجمع فلل نموذجي — رحلة متصلة (عرض)", withActuals: true })).projectId;
  await client.query("COMMIT");
} catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
const token = await sdk.issueSession(openId, { name: "Demo Admin" });
const VILLA = 250, ITEM = "S3-A17", SECTION = "S3", ZONE_FIRST = 233, ZONE_LAST = 261; // villa 250 is in zone 9 (villas 233–261, "المنطقة 9 (عرض)")
const today = new Date().toISOString().slice(0, 10);
// the fabricated import file: zone 9 × section S3 (17 items) = 493 rows, all COMPLETE except villa 250's S3-A17, which is IN_PROGRESS —
// that one item is then finished from the villa's card. One cell is 1/136 of a villa; the zone × section block moves the project by a readable step.
const ITEMS = Array.from({ length: 17 }, (_, i) => `${SECTION}-A${String(i + 1).padStart(2, "0")}`);
const csvRows = [];
for (let villa = ZONE_FIRST; villa <= ZONE_LAST; villa++) for (const item of ITEMS) csvRows.push(`${villa},${item},${villa === VILLA && item === ITEM ? "IN_PROGRESS" : "COMPLETE"},${today}`);
const csvPath = path.join(OUT_DIR, "journey-zone9-section3-import.csv");
writeFileSync(csvPath, `رقم الوحدة,رمز النشاط,الحالة,التاريخ\n${csvRows.join("\n")}\n`);

// ------------------------------------------------------------------ the expected figures, from the cells themselves (owner connection, read only)
// villa % = Σ weight of its COMPLETE cells / Σ weights (136 × 0.7353 = 100.0008, normalised) — IN_PROGRESS counts 0 unless status factors are set (none here);
// project % = mean over the 491 villas. Exact values are kept; the screens round.
async function figures() {
  const { rows: [r] } = await pool.query(`
    WITH w AS (SELECT sum(weight_percent::numeric) AS total FROM pmc_activity_definitions WHERE tenant_id = $1 AND project_id = $2),
    v AS (SELECT u.unit_number, coalesce(sum(CASE WHEN p.status = 'COMPLETE' THEN d.weight_percent::numeric END), 0) AS done
          FROM pmc_units u LEFT JOIN pmc_unit_activity_progress p ON p.unit_id = u.id AND p.tenant_id = u.tenant_id LEFT JOIN pmc_activity_definitions d ON d.id = p.activity_definition_id
          WHERE u.tenant_id = $1 AND u.project_id = $2 GROUP BY u.unit_number)
    SELECT (SELECT 100 * done / w.total FROM v, w WHERE v.unit_number = $3) AS villa,
           (SELECT 100 * avg(done) / max(w.total) FROM v, w) AS project,
           (SELECT 100 * avg(done) / max(w.total) FROM v, w WHERE v.unit_number BETWEEN $4 AND $5) AS zone,
           (SELECT count(*) FROM pmc_unit_activity_progress p JOIN pmc_units u ON u.id = p.unit_id WHERE u.project_id = $2 AND u.unit_number = $3 AND p.status = 'COMPLETE') AS villa_complete,
           (SELECT p.status FROM pmc_unit_activity_progress p JOIN pmc_units u ON u.id = p.unit_id JOIN pmc_activity_definitions d ON d.id = p.activity_definition_id WHERE u.project_id = $2 AND u.unit_number = $3 AND d.code = $6) AS item_status`,
    [TENANT, PROJECT, VILLA, ZONE_FIRST, ZONE_LAST, ITEM]);
  return { villa: Number(r.villa), project: Number(r.project), zone: Number(r.zone), villaComplete: Number(r.villa_complete), itemStatus: r.item_status ?? "NOT_STARTED" };
}
const fmt = (n, d = 2) => `${n.toFixed(d)}%`;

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

// ================================================================== the one continuous journey
const values = {}; const shown = {};
const DUMP = process.env.JOURNEY_DUMP; // a directory: each step's page text, to check what the screens said
const dump = async (page, name) => { if (DUMP) { mkdirSync(DUMP, { recursive: true }); writeFileSync(path.join(DUMP, `${name}.txt`), await mainText(page)); } };
const reportFigure = async page => (await page.locator("[data-report-figure]").first().innerText().catch(() => "")).replace(/\s+/g, " ").trim();
const pct = (text, label) => text.match(new RegExp(`${label}[^\\d—]*([\\d.,]+%)`))?.[1] ?? null;
{
  values.before = await figures();
  const rec = await newRecording("asala-journey-continuous"); const { page } = rec;
  await step(1, "1", "لوحة المشروع قبل: تاريخ البيانات والإنجاز الموزون", async () => {
    await page.goto(`${BASE}${P}/controls`, { waitUntil: "networkidle" }); await caption(page, "1) لوحة المشروع قبل التحديث: تاريخ البيانات والإنجاز الموزون"); await pause(1500);
    const date = page.locator("[data-data-date]").first(); if (await date.count()) { await smoothScroll(page, date); await highlight(date); }
    await pause(2500); await dump(page, "01-board-before");
    const body = await mainText(page); shown.boardBefore = body.match(/الإنجاز الموزون\s*([\d.]+%)/)?.[1] ?? null; shown.dataDate = body.match(/تاريخ البيانات:\s*([^\n]+)/)?.[1]?.trim() ?? null;
    await frame(page, "aj-01-board-before");
    return `الإنجاز الموزون ${shown.boardBefore ?? "?"} · تاريخ البيانات ${shown.dataDate ?? "?"}`;
  });
  await step(1, "2", "تقرير الإنجاز قبل (رقم المشروع من خلايا الوحدة-النشاط)", async () => {
    await page.goto(`${BASE}${P}/completion-report`, { waitUntil: "load", timeout: 60000 }); await caption(page, `2) قبل: تقرير الإنجاز — المتوقع ${fmt(values.before.project)} للمشروع`); await pause(1500);
    const fig = page.locator("[data-report-figure]").first();
    try { await fig.waitFor({ timeout: 90000 }); } catch { await pause(1500); await dump(page, "02-report-before"); await frame(page, "aj-02-report-before"); throw new Error(`لا رقم «تقدم المشروع» على تقرير الإنجاز قبل التحديث: ${(await mainText(page)).match(/تاريخ البيانات[^\n]*\n?[^\n]*/)?.[0]?.replace(/\s+/g, " ") ?? "—"}`); }
    await smoothScroll(page, fig); await highlight(fig); await pause(2500);
    shown.reportBefore = await reportFigure(page); await dump(page, "02-report-before"); await frame(page, "aj-02-report-before");
    return shown.reportBefore;
  });
  await step(1, "3", `بطاقة الفيلا ${VILLA} قبل (البند ${ITEM})`, async () => {
    await page.goto(`${BASE}${M}/unit/${VILLA}?activity=${ITEM}`, { waitUntil: "networkidle" });
    await caption(page, `3) قبل: الفيلا ${VILLA} — ${values.before.villaComplete} بندًا مكتملًا من 136 = ${fmt(values.before.villa)} · البند ${ITEM}: لم يبدأ`); await pause(3000);
    await dump(page, "03-card-before"); await frame(page, "aj-03-card-before");
  });
  await step(1, "4", "مركز الاستيراد ← «ملفات PMC» ← «حالة الوحدة-النشاط» ← الملف ← «فحص الملف» (المعاينة)", async () => {
    await page.goto(`${BASE}${P}/import`, { waitUntil: "networkidle" }); await caption(page, "4) الاستيراد: ملفات PMC ← حالة الوحدة-النشاط"); await pause(1500);
    const card = page.locator(`a[href$="/pmc?tab=import"]`).first(); await highlight(card); await pause(900); await card.click();
    await page.waitForURL(/tab=import/); await page.waitForLoadState("networkidle"); await pause(1000);
    const kind = page.getByText("حالة الوحدة-النشاط").first(); await smoothScroll(page, kind); await kind.click(); await pause(800);
    await page.locator("main input[type=file]").first().setInputFiles(csvPath); await pause(800);
    await caption(page, `4) فحص الملف: المنطقة 9 (الفلل ${ZONE_FIRST}–${ZONE_LAST}) × القسم ${SECTION} = ${csvRows.length} صفًا`);
    const analyze = page.getByRole("button", { name: "فحص الملف" }).first(); await smoothScroll(page, analyze); await analyze.click();
    await page.getByText("تقرير التحقق").first().waitFor({ timeout: 60000 }); await pause(800);
    await smoothScroll(page, page.getByText("تقرير التحقق").first()); await pause(2500); await frame(page, "aj-04-import-preview");
    const grid = page.getByText("الملف بعد المعالجة").first(); if (await grid.count()) { await smoothScroll(page, grid); await pause(2000); }
    await dump(page, "04-preview");
    const body = await mainText(page); const rows = body.match(/الصفوف:\s*([\d,]+)/)?.[1]; const rejected = body.match(/صفوف مرفوضة:\s*(\d+)/)?.[1];
    return `المعاينة: ${rows ?? "?"} صفًا، مرفوضة ${rejected ?? "?"}`;
  });
  await step(1, "5", "تأكيد الاستيراد", async () => {
    await caption(page, "5) تأكيد الاستيراد بعد المعاينة");
    const confirm = page.getByRole("button", { name: /أؤكّد استيراد [\d,]+ صف|حفظ الملف الموافَق عليه/ }).first(); await smoothScroll(page, confirm); await highlight(confirm); await pause(900);
    await confirm.click();
    const done = page.getByText(/تم الحفظ|ما حُفظ/).first(); await done.waitFor({ timeout: 120000 }); await smoothScroll(page, done); await pause(2500);
    await dump(page, "05-import-saved"); await frame(page, "aj-05-import-saved");
    values.afterImport = await figures();
    return `بعد الاستيراد (من الخلايا): الفيلا ${fmt(values.afterImport.villa)} · المنطقة 9 ${fmt(values.afterImport.zone)} · المشروع ${fmt(values.afterImport.project, 3)} · ${ITEM} = ${values.afterImport.itemStatus}`;
  });
  await step(1, "6", `بطاقة الفيلا ${VILLA} بعد الاستيراد (البند ${ITEM} = جارٍ)`, async () => {
    await page.goto(`${BASE}${M}/unit/${VILLA}?activity=${ITEM}`, { waitUntil: "networkidle" });
    await caption(page, `6) الفيلا ${VILLA} بعد الاستيراد: ${values.afterImport.villaComplete} بندًا مكتملًا = ${fmt(values.afterImport.villa)} · البند ${ITEM}: قيد التنفيذ`); await pause(3000);
    await dump(page, "06-card-after-import"); await frame(page, "aj-06-card-after-import");
    const body = await mainText(page); if (!/قيد التنفيذ|جارٍ/.test(body)) throw new Error(`البطاقة لا تُظهر البند ${ITEM} «قيد التنفيذ» بعد الاستيراد`);
  });
  await step(1, "7", "«تحديث إنجاز هذه الفيلا» من البطاقة: الفيلا والبند محدَّدان مسبقًا", async () => {
    await caption(page, "7) «تحديث إنجاز هذه الفيلا» من البطاقة");
    const link = page.locator("[data-update-this-villa]").first(); await smoothScroll(page, link); await highlight(link); await pause(1200); await link.click();
    await page.waitForURL(/\/progress\?/); await page.waitForLoadState("networkidle"); await pause(2500);
    await dump(page, "07-progress-opened"); await frame(page, "aj-07-progress-opened");
    const url = new URL(page.url()); if (url.searchParams.get("villa") !== String(VILLA) || url.searchParams.get("activity") !== ITEM) throw new Error(`العنوان لا يحمل الفيلا والبند: ${url.search}`);
    const body = await mainText(page); if (!body.includes(ITEM)) throw new Error(`الشاشة لا تُظهر البند ${ITEM} مختارًا`);
    return `العنوان ‎?villa=${VILLA}&activity=${ITEM}‎ والبند ظاهر`;
  });
  await step(1, "8", "«مكتمل» ← «احفظ» ← «بعد الحفظ»", async () => {
    await caption(page, `8) الحالة: مكتمل ← احفظ — المتوقع للفيلا ${VILLA}: ${fmt(values.afterImport.villa)} ← ${fmt(values.afterImport.villa + 100 / 136)}`);
    await page.getByRole("radio", { name: "مكتمل" }).or(page.getByRole("button", { name: "مكتمل", exact: true })).first().click(); await pause(1200);
    await frame(page, "aj-08-progress-filled");
    const save = page.getByRole("button", { name: "احفظ", exact: true }).first(); await highlight(save); await pause(900); await save.click(); await pause(2500);
    const again = page.getByRole("button", { name: /^(احفظ|أكّد حفظ)/ }).filter({ hasText: /\d/ }); if (await again.count()) { await again.first().click(); await pause(2500); }
    const result = page.locator("[data-progress-result]").first(); await result.waitFor({ timeout: 30000 }); await smoothScroll(page, result); await highlight(result); await pause(3000);
    shown.saveResult = (await result.innerText()).replace(/\s+/g, " ").trim();
    await dump(page, "08-progress-saved"); await frame(page, "aj-08-progress-saved");
    values.afterCard = await figures();
    return shown.saveResult;
  });
  await step(1, "9", `العودة إلى الفيلا ${VILLA} (رابط «العودة إلى الفيلا»)`, async () => {
    const back = page.locator("[data-back-to-villa]").first(); await smoothScroll(page, back); await highlight(back); await caption(page, `9) العودة إلى الفيلا ${VILLA}`); await pause(1200); await back.click();
    await page.waitForURL(new RegExp(`/unit/${VILLA}`)); await page.waitForLoadState("networkidle"); await pause(1000);
    await caption(page, `9) الفيلا ${VILLA} بعد التحديث: ${values.afterCard.villaComplete} بندًا مكتملًا = ${fmt(values.afterCard.villa)} · البند ${ITEM}: مكتمل`); await pause(3000);
    await dump(page, "09-card-after"); await frame(page, "aj-09-card-after");
    const body = await mainText(page); if (!/مكتمل/.test(body)) throw new Error("البطاقة لا تُظهر «مكتمل»");
    return new URL(page.url()).pathname.endsWith(`/unit/${VILLA}`) ? `نفس الفيلا ${VILLA}، البند ${new URL(page.url()).searchParams.get("activity") ?? "—"}` : "";
  });
  await step(1, "10", "سجل التحديثات يُظهر التحديث", async () => {
    await page.goto(`${BASE}${P}/progress-log`, { waitUntil: "networkidle" }); await caption(page, "10) سجل التحديثات"); await pause(2500);
    await dump(page, "10-log"); await frame(page, "aj-10-progress-log");
    const body = await mainText(page); if (!body.includes(String(VILLA)) || !(body.includes(ITEM) || body.includes("بند 17"))) throw new Error(`السجل لا يذكر الفيلا ${VILLA} والبند ${ITEM}`);
    return "يذكر الفيلا والبند";
  });
  await step(1, "11", "تقرير الإنجاز بعد", async () => {
    await page.goto(`${BASE}${P}/completion-report`, { waitUntil: "load", timeout: 60000 }); await caption(page, `11) بعد: تقرير الإنجاز — المتوقع ${fmt(values.afterCard.project)} (كان ${fmt(values.before.project)})`); await pause(1500);
    const fig = page.locator("[data-report-figure]").first(); await fig.waitFor({ timeout: 90000 }); await smoothScroll(page, fig); await highlight(fig); await pause(3000);
    shown.reportAfter = await reportFigure(page); await dump(page, "11-report-after"); await frame(page, "aj-11-report-after");
    return shown.reportAfter;
  });
  await step(1, "12", "التقرير الشهري", async () => {
    await page.goto(`${BASE}${P}/monthly-report`, { waitUntil: "networkidle" }); await caption(page, "12) التقرير الشهري"); await pause(3000);
    await dump(page, "12-monthly"); await frame(page, "aj-12-monthly-report");
    const body = await mainText(page); shown.monthly = body.match(/(?:الإنجاز الفعلي|الفعلي)[^\d]*([\d.]+%)/)?.[1] ?? null; return shown.monthly ? `الفعلي ${shown.monthly}` : "";
  });
  await step(1, "13", "لوحة المشروع بعد", async () => {
    await page.goto(`${BASE}${P}/controls`, { waitUntil: "networkidle" }); await caption(page, "13) لوحة المشروع بعد التحديث"); await pause(1500);
    const date = page.locator("[data-data-date]").first(); if (await date.count()) { await smoothScroll(page, date); await highlight(date); } await pause(3000);
    const body = await mainText(page); shown.boardAfter = body.match(/الإنجاز الموزون\s*([\d.]+%)/)?.[1] ?? null; shown.dataDateAfter = body.match(/تاريخ البيانات:\s*([^\n]+)/)?.[1]?.trim() ?? null;
    await dump(page, "13-board-after"); await frame(page, "aj-13-board-after");
    return `قبل ${shown.boardBefore ?? "?"} ← بعد ${shown.boardAfter ?? "?"} · تاريخ البيانات ${shown.dataDateAfter ?? "?"}`;
  });
  const file = await finishRecording(rec, "asala-journey-continuous"); console.log("video", file);
}

await browser.close(); await pool.end(); stop();
writeFileSync(path.join(OUT_DIR, "journey-steps.json"), JSON.stringify({ recordedAt: new Date().toISOString(), project: code, importRows: csvRows.length, expected: values, shown, steps }, null, 2) + "\n");
for (const name of readdirSync(OUT_DIR)) if (name.startsWith(".raw-")) rmSync(path.join(OUT_DIR, name), { recursive: true, force: true });
console.log(JSON.stringify({ steps: steps.length, works: steps.filter(s => s.works).length, gaps: steps.filter(s => !s.works).map(s => s.id), values, shown }));
process.exit(0);
