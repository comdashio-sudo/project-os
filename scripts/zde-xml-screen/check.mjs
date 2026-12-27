// The e-invoice month screen on a real screen (phone 360 × 780, desktop 1440 × 900), with the try-out month (coordinator 2026-12-24, round 2):
// - before the tap, a small finished example of the result; one tap opens the month;
// - first, three figures (invoices fine, to send back, questions) and the VAT at stake; the coverage sentence small, with «ما الذي لم نفحصه»;
// - one folded line per invoice to send back, with invoice, supplier, cause and riyals, largest first; a halala or two in «فروق تقريب» at the end;
// - opening a line shows what the invoice says and what it should be, the differences that follow folded, and the supplier message to copy;
// - the whole result, nothing opened, fits in three phone screens;
// - believable names: no planted-fault file names; thousands separators;
// - the workbook's note, and nothing that says ready for a VAT return or accepted by ZATCA; the promise in three languages; no sideways scroll, no errors.
//   PLAYWRIGHT=/opt/node-tools/node_modules/playwright/index.js CHROMIUM=/tmp/chromium node scripts/zde-xml-screen/check.mjs <out dir>
const pw = await import(process.env.PLAYWRIGHT ?? "playwright"); const { chromium } = pw.chromium ? pw : pw.default;
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const dist = "/tmp/zde-xml-screen-dist"; const out = path.resolve(process.argv[2] ?? "/tmp/zde-xml-screen-shots"); fs.mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => { const p = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname)); const f = fs.existsSync(p) && fs.statSync(p).isFile() ? p : path.join(dist, "index.html"); res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res); }).listen(0);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--no-sandbox"] });
let failures = 0; const fail = (...a) => { failures++; console.log("FAIL", ...a); };
const innerHeightOf = width => (width < 600 ? 780 : 900);
const num = s => Number(String(s).replace(/[^\d.]/g, ""));
for (const width of [360, 1440]) {
  const H = width < 600 ? 780 : 900;
  const ctx = await browser.newContext({ viewport: { width, height: H }, deviceScaleFactor: width < 600 ? 2 : 1, reducedMotion: "reduce", locale: "ar-SA", hasTouch: width < 600 });
  const page = await ctx.newPage(); const errs = [];
  page.on("console", m => { if (m.type() === "error") errs.push(m.text()); }); page.on("pageerror", e => errs.push(String(e)));
  // the free check runs on the device (coordinator 2026-12-26): from the tap on, nothing may leave the page but GETs of its own code
  const sent = []; page.on("request", r => { if (r.method() !== "GET" || !r.url().startsWith(`http://localhost:${server.address().port}/`)) sent.push(`${r.method()} ${r.url()}`); });
  await page.goto(`http://localhost:${server.address().port}/`);
  if (!(await page.isVisible("[data-example]"))) fail("no example before the tap", width);
  // the first screen, before any scroll, lets a visitor open the example or choose their own files, with no account (coordinator 2026-12-26)
  const firstScreen = await page.evaluate(() => [document.querySelector("[data-cta=zx-sample]"), document.querySelector("[data-cta=zx-own] button")].map(e => e ? Math.round(e.getBoundingClientRect().bottom) : null));
  if (firstScreen.some(b => b === null || b > innerHeightOf(width))) fail("the example or the own-files button is below the first screen", width, firstScreen);
  await page.screenshot({ path: path.join(out, `start-ar-${width}.png`) });
  await page.click("[data-cta=zx-sample]");
  await page.waitForSelector("[data-counts]", { timeout: 15000 });
  if (sent.length) fail("the try-out month sent something", width, sent);
  // the page's own engine, with the canvas reading the PNG and pdf.js the JPEG, gives the server's own answer for the same month (view.json, written by
  // scripts/zatca-sample.ts from the server's engine): the same counts line, and the same files not checked, each with the same state
  const serverView = JSON.parse(fs.readFileSync(new URL("./view.json", import.meta.url), "utf8"));
  const here = await page.evaluate(() => ({ counts: document.querySelector("[data-counts-line]")?.textContent ?? "" }));
  if (!here.counts.includes(serverView.countsLine.ar)) fail("the page's counts differ from the server's", width, serverView.countsLine.ar);
  const look = await page.evaluate(() => {
    const t = s => document.querySelector(s)?.textContent ?? "";
    const rows = [...document.querySelectorAll("[data-faults] > .zx-list > .zx-row")].map(r => ({ inv: r.getAttribute("data-invoice"), seller: r.querySelector("bdi")?.textContent, cause: r.querySelector(".zx-cause")?.textContent, amount: r.querySelector(".zx-amount")?.firstChild?.textContent, label: r.querySelector(".zx-amount small")?.textContent }));
    return {
      firstAfterHead: document.querySelector(".zx-head")?.nextElementSibling?.hasAttribute("data-counts"),
      figs: [...document.querySelectorAll("[data-figures] > div")].map(d => [d.getAttribute("data-fig"), d.querySelector("b")?.textContent]),
      stake: t("[data-stake]"), rows, rounding: document.querySelectorAll("[data-rounding] .zx-row").length,
      text: document.body.innerText, height: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth > innerWidth + 1,
      names: [...document.querySelectorAll("[data-missing-file] .zx-fname")].map(e => e.textContent),
      book: t("[data-workbook] .zx-small"), missing: [...document.querySelectorAll("[data-missing-file]")].map(e => [e.getAttribute("data-missing-file"), e.querySelector(".zx-state")?.textContent]),
    };
  });
  console.log(width, JSON.stringify({ ...look, text: undefined }));
  if (!look.firstAfterHead) fail("the figures are not first", width);
  if (look.figs.map(f => f[0]).join() !== "fine,back,ask" || look.figs.some(f => !/^\d+$/.test(f[1] ?? ""))) fail("three figures", look.figs);
  if (!/\d,\d{3}\.\d\d/.test(look.stake)) fail("VAT at stake without thousands separator", look.stake);
  if (!look.rows.length || look.rows.some(r => !r.inv || !r.seller || !r.cause || r.amount === undefined)) fail("a line without invoice, supplier, cause or riyals", width);
  const amounts = look.rows.map(r => num(r.amount)); if (amounts.join() !== [...amounts].sort((a, b) => b - a).join()) fail("lines not largest first", amounts);
  if (!look.rounding) fail("no rounding group", width);
  if (Number(look.figs.find(f => f[0] === "back")?.[1]) !== look.rows.length) fail("the send-back tile doesn't match the list", look.figs, look.rows.length);
  if (look.names.some(n => /\.(png|jpe?g|pdf|xml)$/i.test(n ?? ""))) fail("a file name shown with its extension in an Arabic line", look.names);
  if (/فاتورة سليمة/.test(look.text)) fail("«فاتورة سليمة» says more than was checked", width);
  if (look.rows.some(r => Number(String(r.amount).replace(/[^\d.]/g, "")) > 2 && !/شامل الضريبة/.test(r.label ?? ""))) fail("a riyal figure without what it covers", width);
  if (/fault-|Sample |Example /.test(look.text)) fail("made-up test names on the page", width);
  if (/جاهزة للإقرار|جاهز للإقرار|تقبله الهيئة|مقبولة لدى الهيئة|فُحصت بالكامل/.test(look.text)) fail("the page claims more than was checked", width);
  if (!look.book.includes("فُحصت فقط") || !look.book.includes("ليست مبالغ جاهزة لإقرار")) fail("workbook note", look.book);
  if (!look.missing.some(m => m[1] === "صورة، لم نقرأ رمزها")) fail("the unread picture is not named as such", width);
  if (width < 600 && look.height > 3 * H) fail("the result needs more than three phone screens", look.height, 3 * H);
  if (look.wide) fail("sideways scroll", width);
  await page.screenshot({ path: path.join(out, `month-ar-${width}.png`) });
  await page.screenshot({ path: path.join(out, `month-ar-${width}-full.png`), fullPage: true });
  // the largest line opened: what it says and should be, the follow-on differences folded, the message to copy
  const first = page.locator("[data-faults] > .zx-list > .zx-row").first();
  await first.locator("summary").first().click();
  const opened = await first.evaluate(r => ({ nums: r.querySelectorAll(".zx-open > .zx-diff .zx-nums").length, follows: r.querySelector("[data-follows]")?.getAttribute("data-follows"), followsOpen: r.querySelector("[data-follows]")?.hasAttribute("open"), msg: r.querySelector(".zx-msg")?.textContent ?? "", copy: Boolean(r.querySelector("[data-copy]")) }));
  console.log(width, "opened", JSON.stringify(opened));
  if (!opened.nums || !opened.follows || opened.followsOpen || !opened.copy || !/\d,\d{3}\.\d\d/.test(opened.msg)) fail("opened line", JSON.stringify(opened));
  await first.screenshot({ path: path.join(out, `line-open-ar-${width}.png`) });
  await first.locator("[data-copy]").click();
  const said = await page.waitForFunction(() => document.querySelector("[data-faults] .zx-row [data-copy]")?.textContent === "نُسخت الرسالة", null, { timeout: 3000 }).then(() => true, () => false);
  if (!said) fail("copy press did not say copied", width);
  await first.locator("[data-follows] > summary").click();
  await first.screenshot({ path: path.join(out, `line-follows-ar-${width}.png`) });
  if (errs.length) fail("console", width, errs.join(" | "));
  for (const lang of ["ar", "en", "ur"]) {
    await page.goto(`http://localhost:${server.address().port}/?promise=${lang}`);
    const p = await page.textContent(`[data-promise=${lang}]`);
    if (!p || !/99/.test(p)) fail("promise without its price", lang, width);
    // a visitor who chose English or Urdu is told, in their language, that the results are in Arabic for now (critic 2026-12-26)
    const note = await page.locator("[data-arabic-only]").textContent().catch(() => null);
    if (lang === "ar" ? note !== null : !note || !(lang === "en" ? /Arabic for now/ : /عربی میں/).test(note)) fail("the Arabic-for-now note", lang, width, note);
    await page.locator(".zx-head").screenshot({ path: path.join(out, `promise-${lang}-${width}.png`) });
  }
  await ctx.close();
}
// the three notices, in their own group (coordinator, 2026-12-25): never in the tiles, the rows to send back or the VAT figure; and where to get XML
for (const width of [360, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 780 : 900 }, deviceScaleFactor: width < 600 ? 2 : 1, reducedMotion: "reduce", locale: "ar-SA" });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e)));
  const sentN = []; page.on("request", r => { if (r.method() !== "GET" || !r.url().startsWith(`http://localhost:${server.address().port}/`)) sentN.push(`${r.method()} ${r.url()}`); });
  await page.goto(`http://localhost:${server.address().port}/`);
  if (!(await page.isVisible("[data-where-xml] summary"))) fail("no «where do I get XML» before the upload", width);
  await page.click("[data-where-xml] summary"); await page.screenshot({ path: path.join(out, `where-xml-ar-${width}.png`) });
  // the visitor's own files, chosen from the device: a made-up month that raises the three notices (scripts/zatca-notices-sample.mts)
  const own = JSON.parse(fs.readFileSync(new URL("./notices-files.json", import.meta.url), "utf8")).map(f => ({ name: f.name, mimeType: "application/xml", buffer: Buffer.from(f.base64, "base64") }));
  await page.setInputFiles('[data-cta="zx-own"] input[type="file"]', own); await page.waitForSelector("[data-counts]");
  if (sentN.length) fail("the visitor's own files were sent", width, sentN);
  const got = await page.evaluate(() => ({ notices: [...document.querySelectorAll("[data-notice]")].map(n => n.getAttribute("data-notice")),
    inRows: [...document.querySelectorAll("[data-faults] .zx-row, [data-questions] *")].some(e => /مورد آخر بين فواتير|يسبق فاتورة قبلها|فاتورة مبسطة بمبلغ/.test(e.textContent ?? "")) }));
  if (got.notices.length !== 3) fail("notices", width, got.notices);
  // a seller whose dates run against its counter more than once: one line, the rest under «show all» (coordinator, 2026-12-25)
  const more = page.locator('[data-notice="DATE_AGAINST_COUNTER"] [data-notice-more]');
  if (!(await more.count())) fail("no «show all» under the date notice", width); else { await more.locator("summary").click(); if ((await more.locator("li").count()) < 1) fail("«show all» opens nothing", width); }
  if (got.inRows) fail("a notice shows among the faults or the questions", width);
  if (errs.length) fail("console", width, errs);
  await (await page.$("[data-notices]")).screenshot({ path: path.join(out, `notices-ar-${width}.png`) });
  console.log(width, "notices", got.notices.join(", "));
  await ctx.close();
}
// a browser with no createImageBitmap and no OffscreenCanvas (Safari before 16.4): the PNG receipt is decoded by an <img> on a regular canvas, and the try-out
// month gives the server's own counts line, its two QR receipts included (coordinator 2026-12-26)
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: "ar-SA" });
  await ctx.addInitScript(() => { delete window.createImageBitmap; delete window.OffscreenCanvas; });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e)));
  await page.goto(`http://localhost:${server.address().port}/`);
  const gone = await page.evaluate(() => typeof window.createImageBitmap === "undefined" && typeof window.OffscreenCanvas === "undefined");
  await page.click("[data-cta=zx-sample]"); await page.waitForSelector("[data-counts]", { timeout: 15000 });
  const line = await page.evaluate(() => document.querySelector("[data-counts-line]")?.textContent ?? "");
  const serverView = JSON.parse(fs.readFileSync(new URL("./view.json", import.meta.url), "utf8"));
  if (!gone || !line.includes(serverView.countsLine.ar)) fail("without createImageBitmap and OffscreenCanvas the counts differ from the server's", gone, line);
  if (errs.length) fail("page errors without createImageBitmap", errs);
  console.log("no createImageBitmap/OffscreenCanvas:", line);
  await ctx.close();
}
// advice the data supports (critic 2026-12-26, scripts/zatca-advice-sample.mts): a file uploaded twice is one copy to keep, with no row to send back and no
// supplier message; a row whose difference can't be put in riyals says «المبلغ غير مؤكد», never «المبلغ صحيح»
for (const width of [360, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 780 : 900 }, deviceScaleFactor: width < 600 ? 2 : 1, locale: "ar-SA" });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e)));
  await page.goto(`http://localhost:${server.address().port}/`);
  const own = JSON.parse(fs.readFileSync(new URL("./advice-files.json", import.meta.url), "utf8")).map(f => ({ name: f.name, mimeType: "application/xml", buffer: Buffer.from(f.base64, "base64") }));
  await page.setInputFiles('[data-cta="zx-own"] input[type="file"]', own); await page.waitForSelector("[data-counts]", { timeout: 15000 });
  const got = await page.evaluate(() => {
    const row = inv => document.querySelector(`[data-faults] [data-invoice="${inv}"]`);
    const badge = inv => row(inv)?.querySelector(".zx-amount")?.textContent ?? null;
    return { dup: [...document.querySelectorAll("[data-duplicates] [data-duplicate]")].map(e => e.getAttribute("data-duplicate")), dupText: document.querySelector("[data-duplicates]")?.textContent ?? "",
      dupRow: Boolean(row("D-501")), dupCopy: document.querySelectorAll("[data-duplicates] .zx-copy").length, n610: badge("N-610"), u720: badge("U-720"), u721: badge("U-721"), u722: badge("U-722"),
      r730: badge("R-730"), r731: badge("R-731"), p740: badge("P-740"),
      r730open: (() => { const r = row("R-730"); if (!r) return null; r.open = true; return { compare: r.querySelector("[data-rate-compare]")?.textContent ?? "", todo: r.querySelector(".zx-todo")?.textContent ?? "", msg: r.querySelector(".zx-msg")?.textContent ?? "", label: r.querySelector(".zx-nums div:last-child dt")?.textContent ?? "" }; })(),
      u722open: (() => { const r = row("U-722"); if (!r) return null; r.open = true; return { nums: [...r.querySelectorAll(".zx-nums dd")].map(d => d.textContent), msg: r.querySelector(".zx-msg")?.textContent ?? "" }; })(),
      back: document.querySelector('[data-fig="back"] b')?.textContent, fine: document.querySelector('[data-fig="fine"] b')?.textContent,
      wide: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  console.log(width, "advice", JSON.stringify({ ...got, dupText: undefined }));
  if (got.dup.join() !== "D-501" || !/احتفظ بنسخة واحدة ولا تدفعها مرتين/.test(got.dupText) || got.dupRow || got.dupCopy) fail("the file uploaded twice", width, got);
  if (got.n610 !== "المبلغ غير مؤكد" || got.u720 !== "المبلغ غير مؤكد") fail("«المبلغ صحيح» where the amount is open", width, got);
  if (!/ريال/.test(got.u721 ?? "")) fail("the dollar invoice with a rate has its riyals", width, got);
  // a dollar difference is shown in dollars, in the row, its figures and its supplier message: never beside «ريال» (coordinator 2026-12-26)
  if (!/USD/.test(got.u722 ?? "") || /ريال/.test(got.u722 ?? "") || !got.u722open?.nums.length || !got.u722open.nums.every(n => /USD/.test(n)) || !/USD/.test(got.u722open.msg) || /ريال/.test(got.u722open.msg)) fail("a dollar difference shown as riyals", width, got.u722, got.u722open);
  // a rate off its category's with nothing else wrong: «النسبة تحتاج تحققاً» and the VAT at 15% beside it, never «المبلغ صحيح» (quality 2026-12-26)
  if (got.r730 !== "النسبة تحتاج تحققاً" || got.r731 !== "النسبة تحتاج تحققاً" || got.p740 !== "المبلغ غير مؤكد") fail("«المبلغ صحيح» on a rate in question or a prepayment unchecked", width, got);
  if (!/بنسبة 15% تكون الضريبة والمبلغ المستحق أكثر بـ 1,439.21 ريال/.test(got.r730open?.compare ?? "") || !/فلا نقول إن الفاتورة صحيحة ولا إنها خطأ/.test(got.r730open?.todo ?? "") || /المبلغ صحيح|والصحيح/.test((got.r730open?.todo ?? "") + (got.r730open?.msg ?? "")) || got.r730open?.label !== "نسبة الفئة") fail("the rate in question's comparison", width, got.r730open);
  if (width === 360) { await page.locator('[data-invoice="R-730"]').screenshot({ path: path.join(out, "rate-check-ar.png") }); }
  // N-610 is two invoices with one number, both sent back in one row (each file counts once in its group)
  if (got.back !== "8" || got.fine !== "1") fail("the figures with a duplicate", width, got);
  if (got.wide || errs.length) fail("advice screen", width, got.wide, errs);
  await page.locator("[data-duplicates]").screenshot({ path: path.join(out, `duplicates-ar-${width}.png`) });
  await page.locator('[data-faults] [data-invoice="N-610"]').click(); await page.locator('[data-faults] [data-invoice="N-610"]').screenshot({ path: path.join(out, `same-number-ar-${width}.png`) });
  await ctx.close();
}
// months whose suppliers' counters jump, as real ones do (scripts/zatca-gap-months.mts): the jump takes no invoice out of the clean count, is no
// question and no message, and every invoice is in one group: fine + sent back + with a question + extra copies = the invoices checked (critic and
// coordinator 2026-12-26). In each language the page offers.
{
  const months = JSON.parse(fs.readFileSync(new URL("./gap-months.json", import.meta.url), "utf8"));
  for (const width of [360, 1440]) for (const lang of ["ar", "en", "ur"]) for (const [name, m] of Object.entries(months)) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 780 : 900 }, deviceScaleFactor: 1, locale: lang === "ar" ? "ar-SA" : lang === "en" ? "en-US" : "ur-PK" });
    const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e)));
    await page.goto(`http://localhost:${server.address().port}/?promise=${lang}`);
    await page.setInputFiles('[data-cta="zx-own"] input[type="file"]', m.files.map(f => ({ name: f.name, mimeType: "application/xml", buffer: Buffer.from(f.base64, "base64") })));
    await page.waitForSelector("[data-counts]", { timeout: 15000 });
    const got = await page.evaluate(() => {
      const fig = k => Number(document.querySelector(`[data-fig="${k}"] b`)?.textContent);
      return { fine: fig("fine"), back: fig("back"), ask: fig("ask"), copies: [...document.querySelectorAll("[data-duplicates] [data-duplicate]")].length, rounding: [...document.querySelectorAll("[data-rounding] .zx-row")].length,
        text: document.querySelector("main")?.textContent ?? "", wide: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    const checked = m.files.length;
    if (got.fine !== m.expect.fine || got.back !== m.expect.back || got.ask !== m.expect.ask) fail("a month with jumping numbers: its figures", name, lang, width, { ...got, text: undefined }, m.expect);
    if (got.fine + got.back + got.rounding + got.ask + got.copies !== checked) fail("the groups add up to the invoices checked", name, lang, width, { ...got, text: undefined }, checked);
    if (/عدّاد فواتير المورد يقفز|يقفز/.test(got.text)) fail("a counter jump shown as a question", name, lang, width);
    if (got.wide || errs.length) fail("jumping-numbers screen", name, lang, width, got.wide, errs);
    if (width === 360 && lang === "ar" && name === "few") await page.locator("[data-figures]").screenshot({ path: path.join(out, "gap-few-ar.png") });
    await ctx.close();
  }
}
// the payment means code: right codes stay fine, a wrong one goes back with its code in plain words and «المبلغ صحيح», a missing one is a file not checked
{
  const files = JSON.parse(fs.readFileSync(new URL("./means-month.json", import.meta.url), "utf8"));
  for (const width of [360, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 780 : 900 }, deviceScaleFactor: width < 600 ? 2 : 1, locale: "ar-SA" });
    const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e)));
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.setInputFiles('[data-cta="zx-own"] input[type="file"]', files.map(f => ({ name: f.name, mimeType: "application/xml", buffer: Buffer.from(f.base64, "base64") })));
    await page.waitForSelector("[data-counts]", { timeout: 15000 });
    const got = await page.evaluate(() => {
      const fig = k => Number(document.querySelector(`[data-fig="${k}"] b`)?.textContent);
      const row = i => document.querySelector(`[data-faults] [data-invoice="${i}"]`);
      const r = row("P-308"); if (r) r.open = true;
      return { fine: fig("fine"), back: fig("back"), ask: fig("ask"), badge: r?.querySelector(".zx-amount")?.textContent ?? null, cause: r?.querySelector(".zx-cause")?.textContent ?? "",
        msg: r?.querySelector(".zx-msg")?.textContent ?? "", rows: [...document.querySelectorAll("[data-faults] [data-invoice]")].map(e => e.getAttribute("data-invoice")),
        unchecked: [...document.querySelectorAll("[data-missing-file]")].map(e => e.getAttribute("data-missing-file")), wide: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    console.log(width, "means", JSON.stringify(got).slice(0, 600));
    if (got.fine !== 8 || got.back !== 3 || got.ask !== 0) fail("payment means: the figures", width, got);
    if (got.rows.sort().join() !== "P-308,P-309,P-310") fail("payment means: only the wrong codes go back", width, got.rows);
    if (got.badge !== "المبلغ صحيح" || !/رمز طريقة الدفع \(99\) ليس من رموز الهيئة/.test(got.cause + got.msg) || !/المبلغ لا يتغير/.test(got.msg) || /إشعار/.test(got.msg)) fail("payment means: the row and its message", width, got);
    if (!got.unchecked.includes("P-311.xml")) fail("payment means: a payment means with no code is a file not checked", width, got.unchecked);
    if (got.wide || errs.length) fail("payment means screen", width, got.wide, errs);
    if (width === 360) await page.locator('[data-faults] [data-invoice="P-308"]').screenshot({ path: path.join(out, "payment-means-ar.png") });
    await ctx.close();
  }
}
await browser.close(); server.close();
console.log(failures ? `${failures} failure(s)` : "all checks passed", out);
process.exit(failures ? 1 : 0);
