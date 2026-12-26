import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path";
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js"))("playwright");
const out = process.env.OUT_DIR; fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(); const report = [];
for (const lang of ["ar", "en", "ur"]) for (const w of [360, 1440]) {
  for (const slug of ["exam-builder", "cv-studio"]) {
  const c = await b.newContext({ viewport: { width: w, height: w < 500 ? 800 : 900 }, isMobile: w < 500, hasTouch: w < 500, acceptDownloads: true }); await c.addInitScript(l => { try { localStorage.setItem("project-os-language", l); } catch {} }, lang);
  const p = await c.newPage(), errors = []; p.on("pageerror", e => errors.push(String(e).slice(0, 200)));
  await p.goto(`http://127.0.0.1:4173/products/${slug}?lang=${lang}`, { waitUntil: "load" }); await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/${slug}-${lang}-${w}-page-first.png` });
  const facts = await p.evaluate(() => ({ h1: document.querySelector("h1")?.textContent, covers: document.querySelector("[data-covers]")?.textContent, cta: document.querySelector('[data-cta="try-tool"]')?.textContent, state: document.querySelector("[data-readiness]")?.getAttribute("data-readiness"), held: Boolean(document.querySelector('[data-own-file="held"] [data-lead-form]')), pay: Boolean(document.querySelector("#buy,[data-payment],[data-cta=subscribe]")), price: document.querySelector('[data-section="price"]')?.textContent, over: document.documentElement.scrollWidth - innerWidth }));
  await p.addStyleTag({ content: ".sl-top,.sl-mbar{position:static!important}.sl-mbar{display:none!important}" }); await p.screenshot({ path: `${out}/${slug}-${lang}-${w}-page.png`, fullPage: true });
  report.push({ slug, lang, w, ...facts, errors: [...errors] });
  if (lang !== "ur") { await p.goto(`http://127.0.0.1:4173/tools/${slug}/?lang=${lang}`, { waitUntil: "load" }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${slug}-${lang}-${w}-tool.png` }); const own = await p.evaluate(() => document.documentElement.getAttribute("data-own")); const [d] = await Promise.all([p.waitForEvent("download"), p.click(slug === "exam-builder" ? "#papers" : "#word")]); report.push({ slug, lang, w, tool: own, file: d.suggestedFilename(), errors }); }
  await c.close(); }
}
await b.close(); fs.writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1)); console.log(JSON.stringify(report));
