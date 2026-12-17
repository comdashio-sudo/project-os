// Q-19 (D), owner order: desktop readability review (1920x1080 and 1280x800, Arabic RTL, light theme) of the project board, the completion
// report («تقرير الإنجاز»), the monthly report, the PMC progress report and the update log, on the villa compound demo structure
// (scripts/demo/asalaStructure.ts, fabricated data) in the isolated test database.
//
// For each page and width it writes a full-page screenshot and measures, inside tables: the smallest data font, header cells whose text is cut
// (scrollWidth > clientWidth), whether the header row stays visible after scrolling, the smallest row button (edit/undo) and the lowest text
// contrast against the cell background. Local only, not in CI (Actions minutes are rationed):
//
//   . env (DATABASE_URL = owner of project_os_integration_test, SERVER_DATABASE_URL = project_os_app on it, JWT_SECRET)   pnpm build
//   node --import tsx tests/ui/asalaReadability.mjs   OUT_DIR=docs/screenshots/asala-readability LABEL=before|after READ_PORT=4020
//   PROJECT_ID=<id from a previous run> reuses the same seeded project, so before/after shots show the same data. Prints no secret.
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import pg from "pg";
import { sdk } from "../../server/_core/sdk.ts";
import { seedAsalaProject } from "../../scripts/demo/asalaStructure.ts";

const PORT = Number(process.env.READ_PORT ?? 4020);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.env.OUT_DIR ?? "docs/screenshots/asala-readability";
const LABEL = process.env.LABEL ?? "after";
const ownerUrl = new URL(process.env.DATABASE_URL ?? "http://invalid/");
if (ownerUrl.pathname !== "/project_os_integration_test") { console.error("Refusing to run: DATABASE_URL must name project_os_integration_test."); process.exit(2); }
if (!process.env.SERVER_DATABASE_URL || new URL(process.env.SERVER_DATABASE_URL).pathname !== "/project_os_integration_test") { console.error("SERVER_DATABASE_URL (project_os_app on project_os_integration_test) is required."); process.exit(2); }
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"))("playwright");
mkdirSync(OUT_DIR, { recursive: true });

const pool = new pg.Pool({ connectionString: ownerUrl.toString() });
const demoEmail = "demo.admin@example.test";
const openId = `email:${createHash("sha256").update(demoEmail).digest("hex").slice(0, 40)}`;
const { rows: [admin] } = await pool.query("SELECT u.id, m.tenant_id FROM users u JOIN memberships m ON m.user_id = u.id AND m.status = 'active' WHERE u.open_id = $1 ORDER BY m.created_at LIMIT 1", [openId]);
if (!admin) { console.error("The synthetic demo administrator is not seeded (scripts/seed-demo-tenant.mjs)."); process.exit(2); }
const TENANT = admin.tenant_id;
let PROJECT = process.env.PROJECT_ID;
if (!PROJECT) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    PROJECT = (await seedAsalaProject(client, { tenantId: TENANT, ownerId: admin.id, code: `RDB-${randomUUID().slice(0, 4).toUpperCase()}`, name: "مجمع فلل نموذجي — قراءة (عرض)", withActuals: true })).projectId;
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}
await pool.end();
console.log(`project ${PROJECT}`);
const token = await sdk.issueSession(openId, { name: "Demo Admin" });

const server = spawn(process.execPath, ["dist/index.js"], { env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), DATABASE_URL: process.env.SERVER_DATABASE_URL }, stdio: ["ignore", "ignore", "ignore"] });
const stop = () => { try { server.kill("SIGTERM"); } catch { /* gone */ } };
process.on("exit", stop);
for (let i = 0; i < 100; i++) {
  try { if ((await fetch(`${BASE}/healthz`)).ok) break; } catch { /* not up yet */ }
  await new Promise(resolve => setTimeout(resolve, 200));
  if (i === 99) { console.error("server did not start"); process.exit(1); }
}

// a few updates through the app itself (the log is empty otherwise), only on a freshly seeded project so before/after see the same rows
if (!process.env.PROJECT_ID) {
  const today = new Date().toISOString().slice(0, 10);
  for (const [activityCode, villas, status] of [["S3-A05", ["250", "251", "252"], "COMPLETE"], ["S3-A06", ["250"], "IN_PROGRESS"], ["S4-A02", ["120", "121"], "IN_PROGRESS"]]) {
    const response = await fetch(`${BASE}/api/trpc/pmc.updateProgress`, { method: "POST", headers: { "content-type": "application/json", cookie: `app_session_id=${token}` }, body: JSON.stringify({ json: { tenantId: TENANT, projectId: PROJECT, activityCode, villas, status, date: today, confirmCount: villas.length } }) });
    if (!response.ok) console.error(`update ${activityCode}: HTTP ${response.status}`);
  }
}
const P = `/projects/${TENANT}/${PROJECT}`;
const pages = [["board", `${P}/controls`], ["completion-report", `${P}/completion-report`], ["monthly-report", `${P}/monthly-report`], ["pmc-report", `${P}/pmc`], ["progress-log", `${P}/progress-log`]];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium", headless: true, args: ["--no-sandbox"] });
const report = {};
for (const [width, height] of [[1920, 1080], [1280, 800]]) {
  const context = await browser.newContext({ viewport: { width, height }, locale: "ar-SA", colorScheme: "light" });
  await context.addInitScript(() => { try { localStorage.setItem("project-os-language", "ar"); localStorage.setItem("theme", "light"); } catch { /* blocked */ } });
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE }]);
  const page = await context.newPage();
  for (const [name, url] of pages) {
    await page.goto(`${BASE}${url}`, { waitUntil: "load" });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT_DIR, `${LABEL}-${name}-${width}.png`), fullPage: true });
    const metrics = await page.evaluate(() => {
      const rgb = value => (value.match(/[\d.]+/g) ?? []).map(Number);
      const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const background = el => { for (let node = el; node; node = node.parentElement) { const c = rgb(getComputedStyle(node).backgroundColor); if (c.length >= 3 && (c[3] ?? 1) > 0.5) return c; } return [255, 255, 255]; };
      const contrast = el => { const a = lum(rgb(getComputedStyle(el).color)), b = lum(background(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
      const tables = [...document.querySelectorAll("table")].filter(t => t.offsetParent);
      const out = { tables: tables.length, minDataFont: null, minHeaderFont: null, cutHeaders: [], stickyHeader: null, minRowButton: null, lowContrast: [] };
      for (const table of tables) {
        for (const th of table.querySelectorAll("th")) {
          const size = parseFloat(getComputedStyle(th).fontSize); out.minHeaderFont = Math.min(out.minHeaderFont ?? 99, size);
          if (th.scrollWidth > th.clientWidth + 1 && th.textContent.trim()) out.cutHeaders.push(th.textContent.trim().slice(0, 40));
        }
        for (const td of table.querySelectorAll("tbody td")) {
          if (!td.textContent.trim()) continue;
          for (const el of [td, ...td.querySelectorAll("*")]) {
            if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
            const size = parseFloat(getComputedStyle(el).fontSize); out.minDataFont = Math.min(out.minDataFont ?? 99, size);
            const ratio = contrast(el); if (ratio < 4.5 && out.lowContrast.length < 8) out.lowContrast.push(`${el.textContent.trim().slice(0, 24)} ${ratio.toFixed(2)}`);
          }
        }
        for (const button of table.querySelectorAll("tbody button, tbody a[role=button]")) {
          const r = button.getBoundingClientRect(); if (!r.width) continue;
          const smaller = Math.min(r.width, r.height); if (out.minRowButton === null || smaller < out.minRowButton.size) out.minRowButton = { size: Math.round(smaller), text: button.textContent.trim().slice(0, 24) || button.getAttribute("aria-label") };
        }
        const head = table.querySelector("thead th"); if (head) { const ratio = contrast(head); if (ratio < 4.5) out.lowContrast.push(`header ${head.textContent.trim().slice(0, 24)} ${ratio.toFixed(2)}`); }
        // a long table: scroll its own box (or the page) by 600px and see whether the header row is still on screen
        if (head && table.querySelectorAll("tbody tr").length > 15) {
          let box = table.parentElement; while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
          const before = head.getBoundingClientRect().top;
          if (box && box.scrollHeight > box.clientHeight) { box.scrollTop = 600; } else { window.scrollTo(0, window.scrollY + before + 600); }
          const top = head.getBoundingClientRect().top; out.stickyHeader = (out.stickyHeader ?? true) && top >= 0 && top < window.innerHeight;
          if (box) box.scrollTop = 0; window.scrollTo(0, 0);
        }
      }
      return out;
    });
    report[`${name}-${width}`] = metrics;
  }
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, `${LABEL}-metrics.json`), `${JSON.stringify({ project: "seeded demo project (fabricated)", report }, null, 2)}\n`);
console.log(JSON.stringify(report, null, 1));
stop();
process.exit(0);
