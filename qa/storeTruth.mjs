// Throw-away: reads every public page of the live store in three languages, keeps its words, and looks for dead links, dead buttons, cut buttons and jumps. Sends nothing: every write is answered here.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR, "noop.js"));
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL, OUT = process.env.OUT_DIR; const out = { pages: {}, links: [], hashes: [], buttons: [], shifts: [], outside: {} };
const SEEDS = ["/", "/products", "/services", "/for-companies", "/policies", "/dashio", "/free/vat-invoice-check", ...["autopilot", "collections", "invest", "executive", "pmo", "project", "tsl-docs", "tsl-itp", "tsl-daily", "tsl-control", "tsl-valuations", "tsl-closeout", "tsl-money", "zero-data-entry", "instant-dashboard", "profit-lens", "menu-profit"].map(s => `/products/${s}`), ...["ai", "planning", "dashboards", "automation", "data", "cost", "real-estate", "documents-to-excel", "sales-dashboard", "invoice-reminders", "website-test", "app-repair"].map(s => `/services/${s}`)];
const page_ = /^\/(products|services|free|for-companies|policies|dashio)(\/|$)|^\/$/, name = p => p.replace(/^\//, "").replace(/\W+/g, "_") || "home";
const browser = await chromium.launch();
const start = async (lang, width) => {
  const phone = width < 700, c = await browser.newContext({ viewport: { width, height: phone ? 780 : 900 }, isMobile: phone, hasTouch: phone, reducedMotion: "reduce", locale: { ar: "ar-SA", en: "en-GB", ur: "ur-PK" }[lang] });
  await c.addInitScript(l => { try { localStorage.setItem("project-os-language", l); } catch { /* blocked */ } }, lang);
  await c.route("**/*", r => /^(GET|HEAD|OPTIONS)$/.test(r.request().method()) ? r.continue() : r.fulfill({ status: 503, contentType: "application/json", body: "[]" }));
  const page = await c.newPage(); page.on("dialog", d => d.dismiss()); return { c, page };
};
const go = async (page, p) => { const r = await page.goto(BASE + p, { waitUntil: "domcontentloaded" }); await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => undefined); await page.waitForTimeout(350); return r; };
const read = () => { const W = document.documentElement.clientWidth, seen = el => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden"; }; const scrolls = el => { for (let n = el.parentElement; n; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; return false; };
  return { title: document.title, words: document.body.innerText, all: document.querySelector("main")?.textContent ?? "", wide: document.documentElement.scrollWidth - W, cut: [...document.querySelectorAll("a[href],button,input,select,textarea")].filter(el => { const r = el.getBoundingClientRect(); return seen(el) && (r.right > W + 1 || r.left < -1) && r.right > 0 && r.left < W && !scrolls(el) && !el.closest("[aria-hidden=true]"); }).map(el => el.textContent.trim().slice(0, 40)), ids: [...document.querySelectorAll("[id]")].map(e => e.id), links: [...document.querySelectorAll("a[href]")].map(a => [a.href, a.textContent.trim().replace(/\s+/g, " ").slice(0, 60)]) }; };
const todo = [...SEEDS], done = new Set(), ids = {}, links = new Map();
for (const lang of ["ar", "en", "ur"]) {
  const { c, page } = await start(lang, 360); mkdirSync(`${OUT}/txt/${lang}`, { recursive: true });
  const list = lang === "ar" ? todo : [...done];
  for (let i = 0; i < list.length; i++) { const p = list[i]; if (lang === "ar") { if (done.has(p)) continue; done.add(p); }
    const errors = [], listen = e => errors.push(String(e).slice(0, 160)); page.on("pageerror", listen);
    try { const r = await go(page, p), d = await page.evaluate(read); writeFileSync(`${OUT}/txt/${lang}/${name(p)}.txt`, `${d.title}\n${d.words}\n=====HIDDEN TOO=====\n${d.all}`);
      out.pages[`${lang} ${p}`] = { status: r.status(), wide: d.wide, cut: d.cut, errors };
      if (lang === "ar") { ids[p] = d.ids; for (const [h, t] of d.links) { if (!links.has(h)) links.set(h, [p, t]); const u = new URL(h); if (u.origin === BASE && page_.test(u.pathname) && !done.has(u.pathname)) todo.push(u.pathname); } }
    } catch (e) { out.pages[`${lang} ${p}`] = { failed: String(e).slice(0, 200) }; }
    page.off("pageerror", listen); }
  await c.close();
}
// the tools' own pages: their words and where their links lead
{ const { c, page } = await start("ar", 360); mkdirSync(`${OUT}/txt/tools`, { recursive: true });
  for (const p of [...new Set([...links.keys()].map(h => new URL(h)).filter(u => u.origin === BASE && u.pathname.startsWith("/tools/")).map(u => u.pathname))]) { try { const r = await go(page, p), d = await page.evaluate(read); writeFileSync(`${OUT}/txt/tools/${name(p)}.txt`, d.words); out.pages[`tool ${p}`] = { status: r.status(), wide: d.wide, cut: d.cut }; ids[p] = d.ids; for (const [h, t] of d.links) if (!links.has(h)) links.set(h, [p, t]); } catch (e) { out.pages[`tool ${p}`] = { failed: String(e).slice(0, 160) }; } }
  // every link once; a link to a place inside a page must find it there
  for (const [h, [from, text]] of links) { const u = new URL(h); if (!/^http/.test(u.protocol)) continue;
    if (u.origin === BASE) { if (u.hash.length > 1) { const id = decodeURIComponent(u.hash.slice(1)); if (!(ids[u.pathname] ?? []).includes(id)) { try { await go(page, u.pathname + u.search + u.hash); const there = await page.evaluate(i => ({ found: !!document.getElementById(i), y: Math.round(scrollY) }), id); if (!there.found) out.hashes.push({ h: u.pathname + u.hash, from, text, ...there }); } catch { out.hashes.push({ h: u.pathname + u.hash, from, text, failed: true }); } } }
      else { const r = await c.request.get(h, { timeout: 15000 }).catch(() => null); if (!r || r.status() >= 400) out.links.push({ h, from, text, status: r?.status() ?? null }); } }
    else if (/tasleemsa\.com$/.test(u.hostname)) { const r = await c.request.get(h, { timeout: 15000 }).catch(() => null); if (!r || r.status() >= 400) out.links.push({ h, from, text, status: r?.status() ?? null }); } }
  for (const h of ["https://app.tasleemsa.com/pricing"]) { try { await page.goto(h, { waitUntil: "networkidle", timeout: 30000 }).catch(() => undefined); out.outside[h] = (await page.evaluate(() => document.body.innerText)).slice(0, 6000); } catch (e) { out.outside[h] = String(e).slice(0, 200); } }
  // every button in the page's own body, pressed once: a press that changes nothing at all is a dead button
  for (const p of done) { try { await go(page, p); const n = await page.locator("main button:visible").count();
      for (let i = 0; i < Math.min(n, 45); i++) { const b = page.locator("main button:visible").nth(i); if (!(await b.count()) || await b.isDisabled()) continue; const label = (await b.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 50) || await b.getAttribute("aria-label"); const pressed = await b.evaluate(e => e.getAttribute("aria-pressed") === "true" || e.getAttribute("aria-checked") === "true" || e.getAttribute("aria-selected") === "true");
        const before = await page.evaluate(() => [document.documentElement.outerHTML, location.href, scrollY].join("|")); await b.click({ timeout: 2500 }).catch(e => out.buttons.push({ p, label, cannot: String(e).slice(0, 120) })); await page.waitForTimeout(220);
        const after = await page.evaluate(() => [document.documentElement.outerHTML, location.href, scrollY].join("|")).catch(() => "moved"); if (before === after && !pressed) out.buttons.push({ p, label });
        if (!page.url().endsWith(p)) await go(page, p); else if (await page.locator("[role=dialog]:visible,[role=listbox]:visible").count()) await page.keyboard.press("Escape"); } } catch (e) { out.buttons.push({ p, failed: String(e).slice(0, 160) }); } }
  await c.close(); }
for (const p of ["/", "/products", "/products/zero-data-entry", "/products/profit-lens"]) for (const width of [1440, 360]) { const { c, page } = await start("ar", width); await page.addInitScript(() => { window.__cls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls.push([Math.round(e.startTime), Number(e.value.toFixed(4)), e.sources?.[0]?.node?.className ?? ""]); }).observe({ type: "layout-shift", buffered: true }); }); await go(page, p); await page.waitForTimeout(1500); out.shifts.push({ p, width, cls: await page.evaluate(() => window.__cls) }); await c.close(); }
await browser.close(); writeFileSync(`${OUT}/truth.json`, JSON.stringify(out, null, 1)); console.log(Object.keys(out.pages).length, "pages", out.links.length, out.hashes.length, out.buttons.length);
