// Throw-away (never merge): the ZDE thread's read-only live look after #1047. A visitor with no account opens the free e-invoice checker, gives it
// made-up files (scripts/zatca-advice-sample.mts) and reads the advice. Plain visits; no account, nothing written, no file leaves the browser.
import { createRequire } from "node:module"; import fs from "node:fs";
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/"); const { chromium } = require("playwright");
const base = (process.argv[2] ?? "https://dashio.tasleemsa.com").replace(/\/+$/, ""); const origin = new URL(base).origin;
const files = JSON.parse(fs.readFileSync(new URL("./advice-files.json", import.meta.url), "utf8")).map(f => ({ name: f.name, mimeType: "application/xml", buffer: Buffer.from(f.base64, "base64") }));
let failed = 0; const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` — ${JSON.stringify(detail).slice(0, 700)}`}`); };
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
// what the video shows: the try-out month from the product page, signed out at phone width
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ar-SA" });
  const page = await ctx.newPage(); page.setDefaultTimeout(30000);
  await page.goto(`${base}/products/zero-data-entry`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#store-first-paint", { state: "detached", timeout: 30000 }).catch(() => undefined);
  await page.locator('[data-cta="try-tool"]').first().click(); await page.waitForURL(/zero-data-entry\/xml$/);
  await page.locator('[data-cta="zx-sample"]').click(); await page.waitForSelector("[data-counts]", { timeout: 60000 });
  const got = await page.evaluate(() => ({ figs: Object.fromEntries([...document.querySelectorAll("[data-figures] > div")].map(d => [d.getAttribute("data-fig"), d.querySelector("b")?.textContent?.trim()])),
    stake: document.querySelector("[data-stake]")?.textContent ?? "", first: document.querySelector("[data-faults] [data-invoice]")?.getAttribute("data-invoice") }));
  console.log("sample", JSON.stringify(got));
  check("the try-out month as the video shows it: 30 fine, 4 to send back, 1 question, 1,469.23 riyals at stake, AF-1182 first", got.figs.fine === "30" && got.figs.back === "4" && got.figs.ask === "1" && /1,469\.23/.test(got.stake) && got.first === "AF-1182", got);
  await ctx.close();
}
for (const width of [390, 1280]) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, isMobile: width < 600, hasTouch: width < 600, locale: "ar-SA" });
  const page = await ctx.newPage(); page.setDefaultTimeout(30000); const out = []; let watch = false; const errs = []; page.on("pageerror", e => errs.push(String(e.message).slice(0, 160)));
  page.on("request", r => { if (!watch) return; const u = new URL(r.url()); const body = r.postData() ?? "";
    if (u.origin !== origin || (r.method() !== "GET" && !/^\/api\/trpc\/diagnostics\.webVitals$|^\/_vercel\/insights\//.test(u.pathname)) || /D-501|R-730|N-610|<\?xml|PD94bWwg/.test(decodeURIComponent(r.url()) + body)) out.push(`${r.method()} ${u.origin}${u.pathname}`); });
  await page.goto(`${base}/products/zero-data-entry`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#store-first-paint", { state: "detached", timeout: 30000 }).catch(() => undefined);
  await page.locator('[data-cta="try-tool"]').first().click(); await page.waitForURL(/zero-data-entry\/xml$/);
  await page.waitForSelector('[data-cta="zx-own"] input[type="file"]', { state: "attached" });
  check(`${width}: no account`, !(await ctx.cookies()).some(c => c.name === "app_session_id"));
  watch = true;
  await page.setInputFiles('[data-cta="zx-own"] input[type="file"]', files); await page.waitForSelector("[data-counts]", { timeout: 60000 });
  const got = await page.evaluate(() => { const row = i => document.querySelector(`[data-faults] [data-invoice="${i}"]`); const b = i => row(i)?.querySelector(".zx-amount")?.textContent ?? null;
    const open = i => { const r = row(i); if (!r) return null; r.open = true; return { nums: [...r.querySelectorAll(".zx-nums dd")].map(d => d.textContent), msg: r.querySelector(".zx-msg")?.textContent ?? "", compare: r.querySelector("[data-rate-compare]")?.textContent ?? "" }; };
    return { dup: [...document.querySelectorAll("[data-duplicates] [data-duplicate]")].map(e => e.getAttribute("data-duplicate")), dupText: document.querySelector("[data-duplicates]")?.textContent ?? "", dupRow: Boolean(row("D-501")),
      n610: b("N-610"), u720: b("U-720"), u721: b("U-721"), u722: b("U-722"), r730: b("R-730"), r731: b("R-731"), p740: b("P-740"), u722o: open("U-722"), r730o: open("R-730"), n610o: open("N-610"),
      back: document.querySelector('[data-fig="back"] b')?.textContent, fine: document.querySelector('[data-fig="fine"] b')?.textContent, right: document.querySelectorAll("[data-faults] .zx-amount.is-right").length,
      wide: document.documentElement.scrollWidth > innerWidth + 1 }; });
  console.log(width, JSON.stringify({ ...got, dupText: undefined }).slice(0, 1500));
  check(`${width}: the same file twice is one copy to keep, with no row and no message to the supplier`, got.dup.join() === "D-501" && /احتفظ بنسخة واحدة ولا تدفعها مرتين/.test(got.dupText) && !got.dupRow, got);
  check(`${width}: one number with two amounts is «المبلغ غير مؤكد», and the message asks which stands`, got.n610 === "المبلغ غير مؤكد" && /تأكيد الصحيحة منهما/.test(got.n610o?.msg ?? ""), [got.n610, got.n610o]);
  check(`${width}: a dollar invoice whose SAR VAT can't be checked is «المبلغ غير مؤكد»`, got.u720 === "المبلغ غير مؤكد", got.u720);
  check(`${width}: a dollar invoice with a rate has its riyals`, /ريال/.test(got.u721 ?? ""), got.u721);
  check(`${width}: a dollar difference is shown in dollars, never beside «ريال»`, /USD/.test(got.u722 ?? "") && !/ريال/.test(got.u722 ?? "") && (got.u722o?.nums ?? []).length > 0 && got.u722o.nums.every(n => /USD/.test(n)) && /USD/.test(got.u722o.msg) && !/ريال/.test(got.u722o.msg), [got.u722, got.u722o]);
  check(`${width}: a rate off its category is «النسبة تحتاج تحققاً», with the VAT at 15% beside it`, got.r730 === "النسبة تحتاج تحققاً" && got.r731 === "النسبة تحتاج تحققاً" && /بنسبة 15% تكون الضريبة والمبلغ المستحق أكثر بـ 1,439.21 ريال/.test(got.r730o?.compare ?? ""), [got.r730, got.r731, got.r730o]);
  check(`${width}: a prepayment deducted with no details is «المبلغ غير مؤكد»`, got.p740 === "المبلغ غير مؤكد", got.p740);
  check(`${width}: no «المبلغ صحيح» among these files; 8 to send back (N-610 is two files), 1 fine`, got.right === 0 && got.back === "8" && got.fine === "1", { right: got.right, back: got.back, fine: got.fine });
  await page.goto("about:blank").catch(() => undefined); await new Promise(r => setTimeout(r, 1500)); watch = false;
  check(`${width}: nothing sent but page-speed numbers; no file left the browser`, out.length === 0, out);
  check(`${width}: no page error, no sideways scroll`, !errs.length && !got.wide, { errs, wide: got.wide });
  await ctx.close();
}
// after #1060: months whose suppliers' numbers jump, in each language: the jump takes no invoice out of the clean count, and the groups add up
const months = JSON.parse(fs.readFileSync(new URL("./gap-months.json", import.meta.url), "utf8"));
for (const lang of ["ar", "en", "ur"]) for (const [name, m] of Object.entries(months)) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: lang === "ar" ? "ar-SA" : lang === "en" ? "en-US" : "ur-PK" });
  const page = await ctx.newPage(); page.setDefaultTimeout(30000); const errs = []; page.on("pageerror", e => errs.push(String(e.message).slice(0, 160)));
  await page.goto(`${base}/products/zero-data-entry?lang=${lang}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#store-first-paint", { state: "detached", timeout: 30000 }).catch(() => undefined);
  await page.locator('[data-cta="try-tool"]').first().click(); await page.waitForURL(/zero-data-entry\/xml(\?|$)/);
  await page.waitForSelector('[data-cta="zx-own"] input[type="file"]', { state: "attached" });
  await page.setInputFiles('[data-cta="zx-own"] input[type="file"]', m.files.map(f => ({ name: f.name, mimeType: "application/xml", buffer: Buffer.from(f.base64, "base64") })));
  await page.waitForSelector("[data-counts]", { timeout: 60000 });
  const got = await page.evaluate(() => { const fig = k => Number(document.querySelector(`[data-fig="${k}"] b`)?.textContent);
    return { fine: fig("fine"), back: fig("back"), ask: fig("ask"), rounding: document.querySelectorAll("[data-rounding] .zx-row").length, copies: document.querySelectorAll("[data-duplicates] [data-duplicate]").length,
      jump: /يقفز/.test(document.querySelector("main")?.textContent ?? ""), note: Boolean(document.querySelector("[data-arabic-only]")) }; });
  console.log(lang, name, JSON.stringify(got));
  check(`${lang} ${name}: ${m.expect.fine} fine, ${m.expect.back} sent back, ${m.expect.ask} with a question`, got.fine === m.expect.fine && got.back === m.expect.back && got.ask === m.expect.ask, got);
  check(`${lang} ${name}: the groups add up to the ${m.files.length} invoices, and no counter jump is shown`, got.fine + got.back + got.ask + got.rounding + got.copies === m.files.length && !got.jump && !errs.length, { got, errs });
  check(`${lang} ${name}: the Arabic-for-now note only for English and Urdu`, got.note === (lang !== "ar"), got.note);
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} check(s) failed` : "all live checks passed"); process.exit(failed ? 1 : 0);
