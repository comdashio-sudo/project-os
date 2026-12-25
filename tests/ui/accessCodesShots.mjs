// The owner's free-access codes photographed end to end on a throw-away database: his page, the customer's page, and the tool opening. Real server answers.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ExcelJS from "exceljs";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js"));
const { chromium } = require("playwright");
const { BASE_URL, OUT_DIR, SESSIONS, STAGE } = process.env;
mkdirSync(OUT_DIR, { recursive: true });
const token = name => readFileSync(path.join(SESSIONS, name), "utf8").trim();
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const problems = [];
const SAMPLE = "ABCD-EFGH-JKMN"; // the pictures never show a working code, not even a throw-away one
async function open(name, width) {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 780 : 900 }, locale: "ar-SA", hasTouch: width < 500, isMobile: width < 500, deviceScaleFactor: width < 500 ? 2 : 1 });
  await context.addInitScript(() => { try { localStorage.setItem("project-os-language", "ar"); } catch { /* */ } });
  await context.addCookies([{ name: "app_session_id", value: token(name), url: BASE_URL }]);
  const page = await context.newPage(); last = page;
  page.on("pageerror", error => problems.push(`${STAGE} ${name} ${width}: page error ${String(error).slice(0, 160)}`));
  page.setDefaultTimeout(12_000);
  page.on("response", async r => { if (r.url().includes("/api/trpc") && (r.status() >= 400 || process.env.TRACE)) console.log(r.status(), r.url().slice(0, 160), (await r.text().catch(() => "")).slice(0, 300)); });
  page.on("console", m => { if (m.type() === "error") console.log("console", m.text().slice(0, 300)); });
  return { context, page };
}
let last;
process.on("uncaughtException", async error => { console.log(String(error).slice(0, 600)); try { console.log(last.url(), (await last.evaluate(() => document.body.innerText)).slice(0, 600)); await last.screenshot({ path: path.join(OUT_DIR, "failure.png") }); } catch (e) { console.log(String(e)); } process.exit(1); });
async function shot(page, file, width, fullPage = true) {
  if (fullPage) await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.evaluate(sample => { for (const el of document.querySelectorAll("code")) if (/^[A-Z0-9]{4}(-[A-Z0-9]{4}){2}$/.test(el.textContent)) el.textContent = sample; for (const el of document.querySelectorAll("input")) if (/^[A-Z0-9]{4}(-[A-Z0-9]{4}){2}$/.test(el.value)) el.value = sample; }, SAMPLE);
  const found = await page.evaluate(narrow => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`scrolls sideways ${document.documentElement.scrollWidth}`);
    if (document.documentElement.dir !== "rtl" && getComputedStyle(document.querySelector("main")).direction !== "rtl") out.push("not right to left");
    if (narrow) for (const el of document.querySelectorAll("main button, main a, main input, main [role=combobox]")) { const r = el.getBoundingClientRect(); if (r.width && r.height && r.height < 43 && r.width > 1) out.push(`small control ${Math.round(r.height)}px: ${(el.textContent || el.id).slice(0, 40)}`); }
    for (const el of document.querySelectorAll("main *")) if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === "hidden" && el.clientWidth > 1) out.push(`cut text: ${el.textContent.slice(0, 40)}`);
    return out;
  }, width < 500);
  for (const one of found) if (!/small control 40px: (كل الحلول|صفحة المنتج)/.test(one)) problems.push(`${file}: ${one}`);
  await page.screenshot({ path: path.join(OUT_DIR, `${file}-${width}.png`), fullPage });
  console.log("shot", file, width, found.join(" | "));
}
const pick = async (page, label, option) => { await page.getByRole("combobox", { name: label, exact: true }).click(); await page.getByRole("option", { name: option }).first().click(); };
for (const width of [360, 1440]) {
  const customer = width === 360 ? "one" : "two";
  const admin = await open("admin", width);
  await admin.page.goto(`${BASE_URL}/store-admin/codes`, { waitUntil: "networkidle" });
  await admin.page.waitForSelector('[data-form="new-code"]');
  await shot(admin.page, `${STAGE}-1-owner-page`, width);
  if (STAGE === "open") { await pick(admin.page, "الأداة", /Invest/); await pick(admin.page, "المدة", "شهران"); }
  await admin.page.getByLabel("لمن هذا الكود").fill("أحمد، عميل مثال");
  await admin.page.click('[data-cta="create-code"]');
  await admin.page.waitForSelector("[data-new-code] code");
  const code = (await admin.page.textContent("[data-new-code] code")).trim();
  await shot(admin.page, `${STAGE}-2-owner-new-code`, width);
  const buyer = await open(customer, width);
  if (STAGE === "open") {
    await buyer.page.goto(`${BASE_URL}/products/invest`, { waitUntil: "networkidle" });
    const link = buyer.page.locator('[data-cta="have-code"]');
    if (await link.count()) { await link.scrollIntoViewIfNeeded(); await shot(buyer.page, `${STAGE}-3-product-page-link`, width, false); await link.click(); } else { problems.push("no code link on the product page"); await buyer.page.goto(`${BASE_URL}/redeem`); }
  } else await buyer.page.goto(`${BASE_URL}/redeem`, { waitUntil: "networkidle" });
  await buyer.page.waitForSelector('[data-page="redeem"] input');
  await shot(buyer.page, `${STAGE}-4-customer-page`, width);
  await buyer.page.fill('[data-page="redeem"] input', code);
  await buyer.page.click('[data-cta="redeem-code"]');
  await buyer.page.waitForSelector(STAGE === "open" ? "[data-redeemed]" : "[data-not-open]");
  await shot(buyer.page, `${STAGE}-5-customer-after`, width);
  if (STAGE === "closed" && process.env.OWNER_PREVIEW) {
    // the owner uses a code of his own on a closed tool: it opens for him alone, under the notice
    if (width === 360) {
      await admin.page.goto(`${BASE_URL}/redeem`, { waitUntil: "networkidle" });
      await admin.page.fill('[data-page="redeem"] input', code);
      await admin.page.click('[data-cta="redeem-code"]');
      await admin.page.waitForSelector("[data-redeemed] [data-experimental]");
      await shot(admin.page, "owner-preview-1-redeemed", width);
    }
    await admin.page.goto(`${BASE_URL}/zero-data-entry/try`, { waitUntil: "networkidle" });
    await admin.page.waitForSelector("[data-experimental]");
    await shot(admin.page, "owner-preview-2-owner-on-closed-tool", width, false);
    // the tools that work in the browser: one page each, the notice, and an Excel file and a document taken from the tool's own export
    if (width === 1440) for (const slug of ["profit-lens", "instant-dashboard", "quote-builder", "menu-profit", "shop-stock", "report-factory", "smart-compare", "cashflow-simulator"]) {
      const call = (name, json) => admin.page.evaluate(async ([name, json]) => { const r = await fetch(`/api/trpc/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ json }) }); const b = await r.json(); return b.result ? b.result.data.json : b; }, [name, json]);
      const product = slug.toUpperCase().replace(/-/g, "_");
      // before a code of his, the page is closed to him too
      await admin.page.goto(`${BASE_URL}/tools/${slug}/`, { waitUntil: "networkidle" });
      if (await admin.page.locator("[data-experimental]").count()) problems.push(`${slug}: open before any code`);
      const made = await call("storeAccess.create", { product, lengthCount: 5, lengthUnit: "day", maxPeople: 1, usableUntil: new Date(Date.now() + 864e5).toISOString(), note: "" });
      const used = await call("storeAccess.redeem", { code: made.code });
      if (used.opened !== true || used.experimental !== true) problems.push(`${slug}: ${JSON.stringify(used).slice(0, 200)} ${JSON.stringify(made).slice(0, 200)}`);
      await admin.page.goto(`${BASE_URL}/tools/${slug}/`, { waitUntil: "networkidle" });
      await admin.page.waitForSelector("[data-experimental]").catch(() => problems.push(`${slug}: still closed`));
      await admin.page.waitForTimeout(400);
      await admin.page.evaluate(() => scrollTo(0, 500));
      const top = await admin.page.evaluate(() => { const el = document.querySelector("[data-experimental]"); return el ? el.getBoundingClientRect().top : null; });
      if (top !== 0) problems.push(`${slug}: the notice is not fixed at the top (${top})`);
      await admin.page.screenshot({ path: path.join(OUT_DIR, `owner-tool-${slug}-${width}.png`) });
      if (slug === "profit-lens") continue; // it hands over one ready Excel file only, and hides it while experimental
      if (!(await admin.page.evaluate(() => window.DK.gate("gExport")))) problems.push(`${slug}: the export is still locked for the owner`);
      for (const [kind, run] of [["xlsx", () => window.DK.exportXlsx("x.xlsx", [{ name: "a", rows: [["b", 2]] }])], ["doc", () => window.DK.downloadBlob("x.doc", new Blob(["\ufeff<html><body><p>b</p></body></html>"], { type: "application/msword" }))]]) {
        const [file] = await Promise.all([admin.page.waitForEvent("download"), admin.page.evaluate(run)]);
        const bytes = readFileSync(await file.path());
        if (!file.suggestedFilename().startsWith("EXPERIMENTAL-")) problems.push(`${slug} ${kind}: name ${file.suggestedFilename()}`);
        const first = kind === "doc" ? bytes.toString("utf8") : await (async () => { const book = new ExcelJS.Workbook(); await book.xlsx.load(bytes); return `${book.worksheets[0].name} ${book.worksheets[0].getCell("A1").value}`; })();
        if (!first.includes("تجريبي، لم يجتز فحص الدقة")) problems.push(`${slug} ${kind}: no notice inside`);
        console.log("export", slug, file.suggestedFilename(), first.slice(0, 120));
      }
      await admin.page.emulateMedia({ media: "print" });
      if (!(await admin.page.locator("[data-experimental]").isVisible())) problems.push(`${slug}: not on paper`);
      await admin.page.emulateMedia({ media: null });
    }
    if (width === 1440) { await buyer.page.goto(`${BASE_URL}/tools/instant-dashboard/`, { waitUntil: "networkidle" }); if (await buyer.page.locator("[data-experimental]").count()) problems.push("a customer opened a closed browser tool"); }
    await buyer.page.goto(`${BASE_URL}/zero-data-entry/try`, { waitUntil: "networkidle" });
    await buyer.page.waitForURL(/products\/zero-data-entry/).catch(() => problems.push("a customer reached a closed tool"));
  }
  if (STAGE === "open") {
    await buyer.page.goto(`${BASE_URL}/try/invest`, { waitUntil: "networkidle" });
    await buyer.page.waitForSelector("[data-free-until]").catch(() => problems.push("the tool page does not show the free period"));
    await shot(buyer.page, `${STAGE}-6-tool-page`, width);
    await admin.page.goto(`${BASE_URL}/store-admin/codes`, { waitUntil: "networkidle" });
    await admin.page.waitForSelector("[data-person]");
    await shot(admin.page, `${STAGE}-7-owner-who-used-it`, width);
    const stranger = await open(customer, width);
    await stranger.page.goto(`${BASE_URL}/store-admin/codes`, { waitUntil: "networkidle" });
    if (await stranger.page.locator("form, [data-access-code]").count()) problems.push("a customer can see the owner's page");
    await stranger.context.close();
  }
  await buyer.context.close(); await admin.context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, `report-${STAGE}.json`), JSON.stringify(problems, null, 1));
console.log(JSON.stringify(problems, null, 1));
process.exit(problems.length ? 1 : 0);
