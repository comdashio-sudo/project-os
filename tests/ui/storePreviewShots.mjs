// Owner's P0 (2026-12-22): the store arranged by customer need, photographed from its static preview (scripts/store-preview) in Arabic and English at
// 390, 768, 1440 and 1920 px: the store, the store filtered to one need, and five offer pages (a tool, a TASLEEM product, a package, a service, what is coming).
// The same hard checks as tests/ui/storeShots.mjs: WCAG AA contrast, no sideways scroll, nothing cut off at a side, the right direction, 44px targets on a
// phone (40px on a tablet), no page error, and none of TASLEEM's own colours painted on DASHIO's store (its mark is an image beside its own products).
//   PREVIEW_URL (default http://127.0.0.1:4173/) OUT_DIR PLAYWRIGHT_MODULE_DIR PLAYWRIGHT_CHROMIUM   node tests/ui/storePreviewShots.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/", "noop.js"));
const { chromium } = require("playwright");
const BASE = process.env.PREVIEW_URL ?? "http://127.0.0.1:4173/";
const OUT_DIR = path.join(process.env.OUT_DIR ?? "./ui-audit-out", "store-preview");
mkdirSync(OUT_DIR, { recursive: true });
const VIEWPORTS = [{ width: 390, height: 844, touch: 44 }, { width: 768, height: 1024, touch: 40 }, { width: 1440, height: 900, touch: 0 }, { width: 1920, height: 1080, touch: 0 }];
const PAGES = [
  { name: "store", page: "/products" },
  { name: "store-get-paid", page: "/products", need: "get_paid" },
  { name: "zero-data-entry", page: "/products/zero-data-entry" },
  { name: "tsl-money", page: "/products/tsl-money" },
  { name: "pmo", page: "/products/pmo" },
  { name: "p6-small", page: "/products/p6-small" },
  { name: "follow-up-whatsapp", page: "/products/follow-up-whatsapp" },
];
// LIVE=1: the same checks on the live site's own /products (the "before" shots); only the store page, which has no need filter there
const LIVE = process.env.LIVE === "1";
const TARGETS = LIVE ? [{ name: "live-store", page: "/products" }] : PAGES;
const FOREIGN = ["rgb(15, 23, 42)", "rgb(56, 189, 248)"];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const report = [];
let hard = 0;
for (const lang of ["ar", "en"]) for (const target of TARGETS) for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: lang === "ar" ? "ar-SA" : "en-GB", hasTouch: vp.touch > 0, isMobile: vp.width < 500, deviceScaleFactor: 1 });
  await context.addInitScript(language => { try { window.localStorage.setItem("project-os-language", language); } catch { /* storage blocked */ } }, lang);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await page.goto(LIVE ? new URL(`${target.page}?lang=${lang}`, BASE).href : `${BASE}?page=${encodeURIComponent(target.page)}`, { waitUntil: "networkidle" });
  if (target.need) await page.click(`[data-need="${target.need}"]`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const facts = await page.evaluate(({ touch, foreign }) => {
    const vw = document.documentElement.clientWidth;
    const insideScroller = el => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true; return false; };
    const visible = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const all = [...document.querySelectorAll("main *")];
    const offscreen = all.filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.left < -1 || b.right > vw + 1) && getComputedStyle(el).position !== "fixed" && !insideScroller(el); }).slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 30)}»`);
    const targets = [...document.querySelectorAll("main button, main a[href], main [role=radio]")].filter(visible).filter(el => el.getAttribute("aria-hidden") !== "true" && !el.closest("p, li"));
    const small = touch ? targets.filter(el => el.getBoundingClientRect().height < touch).map(el => `${el.tagName.toLowerCase()} «${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}» ${Math.round(el.getBoundingClientRect().height)}px`) : [];
    const foreignColour = all.filter(visible).filter(el => { const s = getComputedStyle(el); return foreign.includes(s.backgroundColor) || foreign.includes(s.color); }).slice(0, 6).map(el => `${el.tagName.toLowerCase()} «${(el.textContent ?? "").trim().slice(0, 24)}»`);
    const rgba = value => { const m = /rgba?\(([^)]+)\)/.exec(value); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
    const over = (top, under) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)).concat(1); };
    const ground = el => { const layers = []; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage && s.backgroundImage !== "none") return null; const c = rgba(s.backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let out = [255, 255, 255, 1]; for (const layer of layers.reverse()) out = over(layer, out); return out; };
    const lum = c => { const [r, g, b] = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
    const ownText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 0);
    const lowContrast = [...document.body.querySelectorAll("main *")].filter(visible).filter(ownText).filter(el => !el.closest("[aria-hidden=true], [disabled], .sr-only")).flatMap(el => {
      const bg = ground(el); const fg = rgba(getComputedStyle(el).color); if (!bg || !fg) return [];
      const s = getComputedStyle(el); const size = parseFloat(s.fontSize); const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      const value = ratio(over(fg, bg), bg); return value < (large ? 3 : 4.5) ? [`${el.tagName.toLowerCase()} «${el.textContent.trim().slice(0, 24)}» ${value.toFixed(2)}:1`] : [];
    }).slice(0, 8);
    return { lowContrast, dir: document.documentElement.dir || getComputedStyle(document.body).direction, sideScroll: document.documentElement.scrollWidth - vw, offscreen, small, foreignColour, cards: document.querySelectorAll("article[data-product]").length };
  }, { touch: vp.touch, foreign: FOREIGN });
  const file = path.join(OUT_DIR, `${target.name}-${lang}-${vp.width}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const failures = [];
  if (facts.dir !== (lang === "ar" ? "rtl" : "ltr")) failures.push(`direction ${facts.dir} for ${lang}`);
  if (facts.sideScroll > 1) failures.push(`page scrolls sideways by ${facts.sideScroll}px`);
  if (facts.offscreen.length) failures.push(`cut off at a side edge: ${facts.offscreen.join("; ")}`);
  if (facts.small.length) failures.push(`controls under ${vp.touch}px: ${facts.small.join("; ")}`);
  if (facts.foreignColour.length) failures.push(`TASLEEM colours painted on DASHIO's store: ${facts.foreignColour.join("; ")}`);
  if (facts.lowContrast.length) failures.push(`text under WCAG AA contrast: ${facts.lowContrast.join("; ")}`);
  if (errors.length) failures.push(`page errors: ${errors.join("; ")}`);
  hard += failures.length;
  report.push({ lang, page: target.name, width: vp.width, file: path.basename(file), ...facts, failures });
  console.log(`${failures.length ? "FAIL" : "ok  "} ${target.name} ${lang} ${vp.width}px${failures.length ? " | " + failures.join(" | ") : ""}`);
  await context.close();
}
await browser.close();
writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify({ widths: VIEWPORTS.map(v => v.width), hard, shots: report }, null, 2));
process.exit(hard && !LIVE ? 1 : 0);
