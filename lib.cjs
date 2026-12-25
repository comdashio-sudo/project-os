const { chromium } = require("playwright"); const fs = require("fs"); const path = require("path");
const BASE = "https://dashio.tasleemsa.com"; const OUT = process.env.OUT_DIR || "./out"; fs.mkdirSync(OUT, { recursive: true });
const PHONE = /(\+|00)?\s?966[\s\-]?5[\d\s\-]{7,11}\d|\b05\d[\d\s\-]{6,10}\d/g;
const mask = t => t.replace(PHONE, m => m.replace(/\d/g, "•"));
const NET4G = { offline: false, latency: 40, downloadThroughput: 9 * 1024 * 1024 / 8, uploadThroughput: 3 * 1024 * 1024 / 8 };
const NETSLOW = { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 };
async function ctx(browser, o = {}) {
  const width = o.width || 390, m = width < 800;
  const c = await browser.newContext({ viewport: { width, height: o.height || (m ? 844 : 900) }, deviceScaleFactor: m ? 2 : 1, isMobile: m, hasTouch: m, locale: o.locale || "ar-SA", timezoneId: "Asia/Riyadh", serviceWorkers: "block",
    ...(m ? { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" } : {}) });
  c.blocked = [];
  await c.route("**/*", r => { const q = r.request(); if (q.method() !== "GET" && q.method() !== "HEAD" && q.method() !== "OPTIONS") { c.blocked.push(q.method() + " " + q.url().slice(0, 120)); return r.abort(); } return r.continue(); });
  return c;
}
async function throttle(c, page, net, cpu) { const s = await c.newCDPSession(page); await s.send("Network.enable"); await s.send("Network.emulateNetworkConditions", net); if (cpu) await s.send("Emulation.setCPUThrottlingRate", { rate: cpu }); }
const maskPage = page => page.evaluate(src => { const re = new RegExp(src, "g"); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { re.lastIndex = 0; if (re.test(n.nodeValue) && !/x{2}/.test(n.nodeValue)) { re.lastIndex = 0; n.nodeValue = n.nodeValue.replace(re, m => m.replace(/\d/g, "•")); } } }, PHONE.source).catch(() => {});
async function shot(page, name, full) { await maskPage(page); await page.screenshot({ path: path.join(OUT, name + ".jpg"), type: "jpeg", quality: 55, fullPage: !!full, ...(full ? { scale: "css" } : {}) }).catch(e => console.log(name, e.message)); }
const outline = page => page.evaluate(() => { const vh = innerHeight; const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none"; };
  return { url: location.href, title: document.title, scrollY: Math.round(scrollY), height: document.documentElement.scrollHeight, screens: +(document.documentElement.scrollHeight / vh).toFixed(1), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    controls: [...document.querySelectorAll("a,button,input,select,textarea,summary,[role=button],[role=tab]")].filter(vis).map(e => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}${e.type && e.tagName !== "A" ? ":" + e.type : ""} | ${(e.innerText || e.getAttribute("aria-label") || e.placeholder || e.name || e.id || "").trim().replace(/\s+/g, " ").slice(0, 90)} | v=${(e.value && e.tagName === "INPUT" ? String(e.value).slice(0, 20) : "")} | y=${Math.round(r.top + scrollY)} h=${Math.round(r.height)} w=${Math.round(r.width)} | ${e.getAttribute("href") || ""}`; }) }; });
const text = async page => mask(await page.evaluate(() => (document.querySelector("[role=dialog]") ? "[DIALOG]\n" + document.querySelector("[role=dialog]").innerText + "\n[PAGE]\n" : "") + (document.querySelector("main") || document.body).innerText));
const save = (n, d) => fs.writeFileSync(path.join(OUT, n), typeof d === "string" ? d : JSON.stringify(d, null, 1));
module.exports = { chromium, fs, path, BASE, OUT, mask, NET4G, NETSLOW, ctx, throttle, shot, outline, text, save };
