// Usage: node scripts/check-lead-form-fit.mjs .vercel/output/static /products /products/zero-data-entry …  (after scripts/build-vercel.mjs). Prints every element of a
// contact form (.sl-lead-form) wider than its card, at 360, 390 and 768 px, in Arabic, English and Urdu; "bad 0" when none. Needs Playwright and Chromium.
import { createRequire } from "node:module";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? import.meta.url);
const { chromium } = require("playwright");
const root = process.argv[2]; const paths = process.argv.slice(3);
const srv = http.createServer((req, res) => { const u = new URL(req.url, "http://x");
  if (u.pathname.startsWith("/api/")) { res.writeHead(200, { "content-type": "application/json" }); return res.end("[]"); }
  let f = path.join(root, u.pathname); if (/^\/products\/[a-z0-9-]+$/.test(u.pathname)) f = path.join(root, "store-pages", u.pathname.slice(10) + ".html"); else if (u.pathname === "/products") f = path.join(root, "products.html");
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, "index.html");
  const t = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".woff2": "font/woff2" }[path.extname(f)] || "application/octet-stream"; res.writeHead(200, { "content-type": t }); res.end(fs.readFileSync(f)); }).listen(0);
const port = srv.address().port;
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM, args: ["--no-sandbox"] });
let bad = 0;
for (const lang of ["ar", "en", "ur"]) for (const w of [360, 390, 768]) for (const p of paths) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 } }); const pg = await ctx.newPage();
  await pg.addInitScript(l => { try { localStorage.setItem("language", l); localStorage.setItem("lang", l); } catch {} }, lang);
  await pg.goto(`http://127.0.0.1:${port}${p}?lang=${lang}`, { waitUntil: "networkidle" }); await pg.waitForTimeout(1200);
  const r = await pg.evaluate(() => { const out = []; for (const form of document.querySelectorAll(".sl-lead-form")) { const fb = form.getBoundingClientRect(); for (const el of form.querySelectorAll("*")) { const e = el.getBoundingClientRect(); if (e.width && (e.right > fb.right + 0.5 || e.left < fb.left - 0.5)) out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""} +${Math.round(Math.max(e.right - fb.right, fb.left - e.left))}`); } } return { lang: document.documentElement.lang, forms: document.querySelectorAll(".sl-lead-form").length, out: [...new Set(out)].slice(0, 6) }; });
  if (r.out.length) bad++;
  console.log(lang, r.lang, w, p, "forms=" + r.forms, r.out.length ? JSON.stringify(r.out) : "ok");
  await ctx.close();
}
console.log("bad", bad); await b.close(); srv.close();
