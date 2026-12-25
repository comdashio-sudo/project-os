// Walks a site at phone width (360 and 390 px) in a browser that behaves as a phone does (touch, mobile viewport), the way the «website test» service
// promises: «على مقاس شاشة الجوال». It opens public pages, presses and types in the page, and never sends a form (every POST that is not a read is answered here).
//   BASE_URL, OUT_DIR, PATHS (comma-separated), SCENES (a module with extra steps), PLAYWRIGHT_MODULE_DIR, PLAYWRIGHT_CHROMIUM   node phoneWalk.mjs
// Writes report.json and, per page and width, <width>-<page>-first.png (the first screen) and <width>-<page>-full.png.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL, OUT = process.env.OUT_DIR ?? "./phone-walk", PATHS = (process.env.PATHS || "/").split(",").map(p => p.trim()).filter(Boolean);
const LANG = process.env.LANG_CODE ?? "ar";
mkdirSync(OUT, { recursive: true });
const name = p => p.replace(/^\/|\/$/g, "").replace(/[/#?=]+/g, "_") || "home";
const report = { base: BASE, when: new Date().toISOString(), pages: [], scenes: [], sent: [] };

const audit = () => {
  const box = el => el.getBoundingClientRect(), H = innerHeight, W = document.documentElement.clientWidth;
  const shown = el => { const r = box(el), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05 && el.checkVisibility?.() !== false; };
  const say = el => (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 50);
  const num = t => { const m = t.match(/[\d.]+/g)?.map(Number) ?? []; return { c: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 }; };
  const lum = c => { const [r, g, b] = c.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ground = el => { for (let at = el; at; at = at.parentElement) { const s = getComputedStyle(at); if (s.backgroundImage !== "none") return null; const { c, a } = num(s.backgroundColor); if (c.length && a === 1) return c; if (c.length && a > 0) return null; } return [255, 255, 255]; };
  const texts = [...document.querySelectorAll("body *")].filter(el => shown(el) && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  const faint = [], small = [];
  for (const el of texts) { const s = getComputedStyle(el), px = parseFloat(s.fontSize), back = ground(el), f = num(s.color); if (px < 12) small.push(`${say(el)} (${px})`); if (back && f.a === 1) { const [a, b] = [lum(f.c), lum(back)].sort((x, y) => y - x), r = (a + .05) / (b + .05); if (r < (px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5)) faint.push(`${say(el)} (${r.toFixed(2)})`); } }
  const acts = [...document.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button]")].filter(shown);
  const out = [...document.querySelectorAll("body *")].filter(el => shown(el) && (box(el).right > W + 1 || box(el).left < -1) && getComputedStyle(el).position !== "fixed").filter(el => { for (let n = el.parentElement; n; n = n.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(n).overflowX) && n !== document.body && n !== document.documentElement) return false; return true; });
  // a link, button or field that runs past the edge and is cut there: the page itself hides the overflow, so no sideways scroll gives it away
  const scrolls = el => { for (let n = el.parentElement; n; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; return false; };
  const cut = acts.filter(el => { const r = box(el); return (r.right > W + 1 || r.left < -1) && r.right > 0 && r.left < W && !scrolls(el) && !el.closest("[aria-hidden=true]"); }).map(say);
  const inHeader = el => el.closest("header,nav");
  const main = acts.filter(el => { const r = box(el); return /^(A|BUTTON)$/.test(el.tagName) && !inHeader(el) && r.top >= 0 && r.bottom <= H && r.height >= 36 && r.width >= 80; }).map(say);
  const anchors = [...document.querySelectorAll('a[href*="#"]')].filter(a => a.pathname === location.pathname && a.hash.length > 1 && !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a => `${say(a)} → ${a.hash}`);
  return { title: document.title, h1: [...document.querySelectorAll("h1")].map(say), wide: document.documentElement.scrollWidth - W, out: out.slice(0, 6).map(say), cut: cut.slice(0, 12), firstScreenActions: main, smallTargets: acts.filter(el => { const r = box(el); return (r.height < 24 || r.width < 24) && getComputedStyle(el).position !== "absolute" && !(el.tagName === "A" && getComputedStyle(el).display === "inline"); }).slice(0, 12).map(el => `${say(el)} ${Math.round(box(el).width)}×${Math.round(box(el).height)}`), faint: [...new Set(faint)].slice(0, 12), small: [...new Set(small)].slice(0, 12), deadAnchors: anchors, links: [...new Set([...document.querySelectorAll("a[href]")].map(a => a.href.split("#")[0]).filter(h => h.startsWith(location.origin)))], height: document.documentElement.scrollHeight };
};

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const links = new Set();
for (const [width, height] of [[360, 780], [1440, 900]]) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: true, deviceScaleFactor: width < 700 ? 2 : 1, locale: LANG === "ar" ? "ar-SA" : "en-GB", reducedMotion: "reduce", ...(width < 700 ? { userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36" } : {}) });
  // nothing is ever sent: a write is answered here and noted
  await context.route("**/*", route => { const r = route.request(); if (r.method() === "GET" || r.method() === "HEAD" || r.method() === "OPTIONS") return route.continue(); report.sent.push(`${r.method()} ${new URL(r.url()).pathname}`); return route.fulfill({ status: 503, contentType: "application/json", body: "[]" }); });
  const page = await context.newPage(); const errors = []; page.on("pageerror", e => errors.push(String(e).slice(0, 200)));
  const settle = async () => { await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => undefined); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); };
  const open = async p => { errors.length = 0; const answer = await page.goto(BASE + p, { waitUntil: "domcontentloaded" }); await settle(); return answer; };
  const shot = (file, options = {}) => page.screenshot({ path: path.join(OUT, `${width}-${file}.png`), ...options });
  for (const p of PATHS) {
    try {
      const answer = await open(p); await shot(`${name(p)}-first`);
      const facts = await page.evaluate(audit); facts.links.forEach(l => links.add(l)); delete facts.links;
      report.pages.push({ path: p, width, status: answer?.status(), errors: [...errors], ...facts });
      await shot(`${name(p)}-full`, { fullPage: true });
    } catch (error) { report.pages.push({ path: p, width, failed: String(error).slice(0, 300) }); }
  }
  if (process.env.SCENES) { const { scenes } = await import(pathToFileURL(path.resolve(process.env.SCENES)).href); for (const [key, run] of Object.entries(scenes)) { try { report.scenes.push({ key, width, ...(await run({ page, open, settle, shot: (o = {}) => shot(`scene-${key}`, o), width })) }); } catch (error) { report.scenes.push({ key, width, failed: String(error).slice(0, 300) }); } } }
  await context.close();
}
// every internal link once
const context = await browser.newContext(); report.brokenLinks = [];
for (const link of links) { try { const r = await context.request.get(link, { maxRedirects: 5, timeout: 20000 }); if (r.status() >= 400) report.brokenLinks.push(`${r.status()} ${link}`); } catch (error) { report.brokenLinks.push(`? ${link} ${String(error).slice(0, 80)}`); } }
report.linksChecked = links.size;
await browser.close();
writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ pages: report.pages.length, noAction: report.pages.filter(p => p.firstScreenActions && !p.firstScreenActions.length).map(p => `${p.width} ${p.path}`), wide: report.pages.filter(p => p.wide > 1).map(p => `${p.width} ${p.path}`), broken: report.brokenLinks, links: links.size, scenes: report.scenes, sent: [...new Set(report.sent)] }, null, 1));
