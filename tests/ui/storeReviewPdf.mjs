// One-off (coordinator 2026-12-25): the live store as a buyer sees it, in a PDF the owner can hand to another reviewer. Visits the live site only,
// declines cookies, signs in to nothing and sends nothing. Every page at phone width, four at 1440, each with its link, title and visible text.
// The store's phone number is masked in the pictures and the text. Output: OUT_DIR/store-review-*.pdf and summary.json.
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "playwright"));
const BASE = "https://dashio.tasleemsa.com";
const OUT = process.env.OUT_DIR ?? "./review-out";
mkdirSync(OUT, { recursive: true });
const LIVE_COMMIT = process.env.LIVE_COMMIT ?? "";
const PHONE_RE = /(\+|00)?\s?966[\s\-]?5[\d\s\-]{7,11}\d|\b05\d[\d\s\-]{6,10}\d/g;
const maskText = text => text.replace(PHONE_RE, match => match.replace(/\d/g, "•"));

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const problems = [];

async function open(context, url) {
  const page = await context.newPage();
  const response = await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 60000 }).catch(error => { problems.push(`${url}: ${error.message}`); return null; });
  if (response && response.status() >= 400) problems.push(`${url}: HTTP ${response.status()}`);
  await page.waitForTimeout(800);
  // decline cookies if a banner asks
  for (const name of [/رفض/, /الضرورية فقط/, /Decline/i, /Reject/i]) {
    const button = page.getByRole("button", { name }).first();
    if (await button.isVisible().catch(() => false)) { await button.click().catch(() => {}); break; }
  }
  // walk to the bottom so pictures that wait for the reader load, then back to the top
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(600);
  // mask the store's phone number on the page itself before any picture
  await page.evaluate(source => {
    const re = new RegExp(source, "g");
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) if (re.test(node.nodeValue)) { re.lastIndex = 0; node.nodeValue = node.nodeValue.replace(re, m => m.replace(/\d/g, "•")); }
    for (const link of document.querySelectorAll('a[href^="tel:"], a[href*="wa.me/"], a[href*="api.whatsapp.com"]')) { link.setAttribute("href", "#masked"); if (/\d{6,}/.test(link.textContent)) link.textContent = link.textContent.replace(/\d/g, "•"); }
    for (const field of document.querySelectorAll("input, textarea")) field.value = "";
  }, PHONE_RE.source);
  return page;
}

async function shots(page, width, sliceHeight) {
  const height = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
  const parts = [];
  for (let y = 0; y < height && parts.length < 14; y += sliceHeight) {
    const buffer = await page.screenshot({ type: "jpeg", quality: 60, fullPage: true, clip: { x: 0, y, width, height: Math.min(sliceHeight, height - y) } });
    parts.push(buffer.toString("base64"));
  }
  return { parts, height, cut: height > sliceHeight * 14 };
}

async function readPage(page) {
  return page.evaluate(() => ({ title: document.title, text: (document.querySelector("main") ?? document.body).innerText }));
}

const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, locale: "ar-SA", reducedMotion: "reduce", serviceWorkers: "block" });
const wide = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "ar-SA", reducedMotion: "reduce", serviceWorkers: "block" });

// the list of pages, taken from the live store itself
const listPage = await open(phone, "/products");
const productLinks = await listPage.evaluate(() => [...new Set([...document.querySelectorAll('#store-catalog a[href^="/products/"]')].map(a => a.getAttribute("href").split("?")[0]))]);
const catalog = await listPage.evaluate(() => [...document.querySelectorAll("#store-catalog a.sl-cat-item")].map(a => ({ href: a.getAttribute("href"), state: a.dataset.state, name: a.querySelector("b")?.textContent?.trim() ?? "", badge: a.querySelector("[data-readiness]")?.textContent?.trim() ?? "" })));
await listPage.close();
const servicesPage = await open(phone, "/services");
// each service sits on its group's page (/services/<group>#<service>): one visit per group page shows every service, its two prices and its sample
const serviceList = await servicesPage.evaluate(() => [...document.querySelectorAll("a[data-service], a[data-ai-service]")].map(a => ({ href: a.getAttribute("href"), name: a.querySelector(".sv-name")?.textContent?.trim() ?? a.textContent.trim() })));
const serviceLinks = [...new Set(serviceList.map(item => item.href.split(/[?#]/)[0]))];
await servicesPage.close();

const sections = [];
async function visit(url, label, group) {
  const page = await open(phone, url);
  const read = await readPage(page);
  const shot = await shots(page, 390, 1400);
  await page.close();
  sections.push({ group, url, label, title: read.title, text: maskText(read.text).replace(/\n{3,}/g, "\n\n").trim().slice(0, 14000), phone: shot });
  console.log(`phone ${url} ${shot.parts.length} slices, ${shot.height}px`);
}
for (const [url, label] of [["/", "الصفحة الأولى"], ["/products", "المتجر: كل المنتجات"], ["/services", "الخدمات"], ["/policies", "سياسات المتجر"]]) await visit(url, label, "main");
for (const url of productLinks) await visit(url, "صفحة منتج", "products");
for (const url of serviceLinks) await visit(url, "صفحة خدمة", "services");

// the request form as it stands, empty, nothing typed and nothing sent
{
  const page = await open(phone, "/products");
  const form = page.locator("#store-lead").first();
  if (await form.count()) {
    await form.scrollIntoViewIfNeeded();
    const buffer = await form.screenshot({ type: "jpeg", quality: 65 });
    sections.push({ group: "main", url: "/products#store-lead", label: "نموذج طلب التواصل (فارغ، لم يُرسل)", title: await page.title(), text: maskText(await form.innerText()), phone: { parts: [buffer.toString("base64")], height: 0, cut: false } });
  } else problems.push("/products: no #store-lead form found");
  await page.close();
}
// four pages at 1440
const wideShots = [];
for (const url of ["/", "/products", "/services", productLinks[0]]) {
  if (!url) continue;
  const page = await open(wide, url);
  const shot = await shots(page, 1440, 900);
  await page.close();
  wideShots.push({ url, parts: shot.parts.slice(0, 6) });
  console.log(`wide ${url} ${shot.parts.length} slices`);
}

const now = new Date();
const riyadh = new Intl.DateTimeFormat("ar-SA-u-nu-latn", { timeZone: "Asia/Riyadh", dateStyle: "full", timeStyle: "short" }).format(now);
const byBadge = {};
for (const item of catalog) (byBadge[item.badge || item.state] ??= []).push(item.name);

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const img = (b64, cls) => `<img class="${cls}" src="data:image/jpeg;base64,${b64}">`;
function sectionHtml(section) {
  return `<section><h2>${esc(section.label)}</h2><p class="meta" dir="ltr">${esc(BASE + section.url)}</p><p class="meta">${esc(section.title)}</p>
<div class="slices">${section.phone.parts.map(b => img(b, "ph")).join("")}</div>${section.phone.cut ? `<p class="meta">الصفحة أطول مما صُوّر؛ النص أدناه كامل.</p>` : ""}
<h3>النص الظاهر في الصفحة</h3><pre>${esc(section.text)}</pre></section>`;
}
const cover = `<section class="cover"><h1>متجر DASHIO كما يراه المشتري الآن</h1>
<p>${esc(BASE)}، بالعربية. صور حقيقية من الموقع الحي، ونص كل صفحة تحت صورها.</p>
<ul>
<li>ما هو المتجر: متجر DASHIO لأدوات رقمية تعمل على أمثلة، وخدمات تُنفَّذ للعميل، بالعربية أولاً.</li>
<li>وقت التصوير: ${esc(riyadh)} (بتوقيت الرياض).</li>
<li>النسخة الحية: الالتزام ${esc(LIVE_COMMIT)} على Vercel (الإنتاج).</li>
<li>عدد الصفحات المصوّرة: ${sections.length} بعرض الهاتف (390)، و${wideShots.length} بعرض 1440.</li>
<li>المنتجات المعروضة في «كل المنتجات»: ${catalog.length}، وحالتها كما تكتبها الصفحة: ${Object.entries(byBadge).map(([k, v]) => `${esc(k)} ${v.length}`).join("، ")}.</li>
<li>مفتوح للتجربة مجاناً: المنتجات بحالة «تجريبي» و«باختيارات جاهزة» تفتح على مثال جاهز ببيانات اصطناعية، بلا تسجيل ولا بطاقة. ملف المشتري نفسه لا يُفتح قبل اجتياز فحص الدقة.</li>
<li>غير معروض للبيع بعد: لا منتج ولا خدمة يُشترى إلكترونياً اليوم؛ الأسعار المكتوبة أسعار عند الفتح.</li>
<li>الدفع بالبطاقة مغلق حتى ينجح اختبار الدفع ويوافق المالك.</li>
<li>الخدمات: ${serviceList.length} خدمة في ${serviceLinks.length} صفحات مجموعات؛ كل خدمة بسعريها (عادي ومستعجل) وعينتها في صفحة مجموعتها، في الجزء الثاني.</li>
<li>إصدار يُختبر الآن (خمسة طلبات دمج) سيغيّر ثلاث صفحات أدوات؛ هذه الصور قبله.</li>
<li>رقم جوال المتجر مخفي (•) في الصور والنص. لم يُسجَّل دخول ولم يُرسل أي نموذج، ورُفضت ملفات تعريف الارتباط حيث سُئل عنها.</li>
</ul>
<h3>المنتجات كما تظهر في القائمة</h3><table>${catalog.map(item => `<tr><td>${esc(item.name)}</td><td>${esc(item.badge)}</td><td dir="ltr">${esc(item.href)}</td></tr>`).join("")}</table>
${problems.length ? `<h3>ما تعذّر تصويره</h3><pre>${esc(problems.join("\n"))}</pre>` : ""}</section>`;
const wideHtml = `<section><h2>أربع صفحات بعرض 1440</h2>${wideShots.map(w => `<p class="meta" dir="ltr">${esc(BASE + w.url)}</p><div class="wide">${w.parts.map(b => img(b, "wd")).join("")}</div>`).join("")}</section>`;
const css = `@page{size:A4;margin:10mm}body{font-family:"Noto Naskh Arabic","Noto Sans Arabic","Noto Sans",sans-serif;direction:rtl;font-size:10pt;color:#111}
h1{font-size:20pt}h2{font-size:14pt;margin:0 0 2mm;break-before:page}.cover h1{margin-top:0}h3{font-size:11pt;margin:4mm 0 2mm}
.meta{margin:0 0 1mm;color:#555;font-size:9pt}.slices{display:flex;flex-wrap:wrap;gap:3mm;justify-content:flex-start}
.ph{width:58mm;height:auto;border:1px solid #ccc;break-inside:avoid}.wide{display:flex;flex-direction:column;gap:3mm}.wd{width:180mm;border:1px solid #ccc;break-inside:avoid}
pre{white-space:pre-wrap;font-family:inherit;font-size:9pt;line-height:1.55;margin:0}table{border-collapse:collapse;font-size:9pt}td{border:1px solid #ddd;padding:1mm 2mm}`;

async function makePdf(name, body) {
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`;
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: "load", timeout: 120000 });
  const file = path.join(OUT, name);
  await page.pdf({ path: file, format: "A4", printBackground: true, margin: { top: "10mm", bottom: "10mm", left: "10mm", right: "10mm" } });
  await context.close();
  console.log(`${name} ${statSync(file).size} bytes`);
  return statSync(file).size;
}
const main = sections.filter(s => s.group === "main"), products = sections.filter(s => s.group === "products"), services = sections.filter(s => s.group === "services");
const sizes = {};
sizes.part1 = await makePdf("store-review-1-front-products.pdf", cover + main.map(sectionHtml).join("") + wideHtml + products.map(sectionHtml).join(""));
sizes.part2 = await makePdf("store-review-2-services.pdf", `<section class="cover"><h1>متجر DASHIO: صفحات الخدمات</h1><p>الجزء الثاني. وقت التصوير: ${esc(riyadh)}. الالتزام الحي ${esc(LIVE_COMMIT)}. رقم الجوال مخفي.</p></section>` + services.map(sectionHtml).join(""));
writeFileSync(path.join(OUT, "summary.json"), JSON.stringify({ services: serviceList, at: now.toISOString(), riyadh, liveCommit: LIVE_COMMIT, pages: sections.map(s => ({ url: s.url, slices: s.phone.parts.length, height: s.phone.height, cut: s.phone.cut })), wide: wideShots.map(w => w.url), catalog, problems, sizes }, null, 2));
await browser.close();
console.log(`problems: ${problems.length}`);
