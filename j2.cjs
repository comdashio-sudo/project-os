const L = require("./lib.cjs"); const log = []; const put = (id, o) => { log.push({ id, ...o }); console.log(id, JSON.stringify(o).slice(0, 300)); };
const only = require("fs").readFileSync(".part","utf8").trim();
(async () => {
  const b = await L.chromium.launch();
  const settle = async p => { await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(600); };
  const view = async (p, id, full) => { const o = await L.outline(p); L.save(id + ".txt", o.url + "\n" + o.title + "\n\n" + await L.text(p)); L.save(id + ".controls.txt", `h=${o.height} screens=${o.screens} sw=${o.sw}/${o.cw} y=${o.scrollY}\n` + o.controls.join("\n")); await L.shot(p, id); if (full) await L.shot(p, id + "-full", true); put(id, { url: o.url, y: o.scrollY, screens: o.screens, sw: o.sw }); };
  const yOf = (p, re) => p.evaluate(src => { const r = new RegExp(src); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (r.test(n.nodeValue)) { const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); if (q.height > 0) return Math.round(q.top + scrollY); } return null; }, re);
  const run = async (name, fn, o) => { const c = await L.ctx(b, o); const p = await c.newPage(); await L.throttle(c, p, L.NET4G, 2); p.on("pageerror", e => put(name + "-pageerror", { m: e.message.slice(0, 200) })); try { await fn(p, c); } catch (e) { put(name + "-ERR", { m: e.message.slice(0, 300) }); await L.shot(p, name + "-ERR"); } put(name + "-blocked", { b: c.blocked }); await c.close(); };
  const ORDER = only === "order" || only === "pages"; const run0 = run; 
  // A: post link -> tool -> own number -> result -> price
  if (!ORDER) for (const id of ["profit-lens", "menu-profit"]) await run("A-" + id, async p => {
    await p.goto(L.BASE + "/products/" + id, { waitUntil: "commit" }); await p.locator("h1:visible").first().waitFor(); await settle(p);
    put("A-" + id + "-pageY", { price: await yOf(p, "^\\s*\\S*(39|59)"), lead: await yOf(p, "اطلب تواصلاً الآن") });
    const t = Date.now(); await p.getByRole("button", { name: /جرّبه الآن على أرقامك/ }).first().tap(); await p.waitForURL(/tools/, { timeout: 20000 }); await p.locator("h1:visible,h2:visible").first().waitFor(); put("A-" + id + "-tool-ms", { t: Date.now() - t }); await settle(p);
    await view(p, `A-${id}-1`);
    put("A-" + id + "-where", { result: await yOf(p, id === "profit-lens" ? "صافي ربحك من كل طلب" : "ربح المنيو الشهري"), privacy: await yOf(p, "متصفح"), price: await yOf(p, "(39|44\\.85|59|67\\.85)\\s*(ريال|ر\\.س)"), buy: await yOf(p, "حين يُفتح البيع|النسخة الكاملة") });
    if (id === "profit-lens") { const i = p.locator("input#price, input[name=price], input").first(); await i.tap(); await i.fill("150"); await p.waitForTimeout(500); await view(p, `A-${id}-2-changed`); await p.locator("a[href*='#lead']").first().tap(); await settle(p); await view(p, `A-${id}-3-after-cta`); }
    else { const f = p.getByRole("button", { name: /النسخة الكاملة/ }).first(); if (await f.count()) { await f.tap(); await p.waitForTimeout(700); await view(p, `A-${id}-2-full-version`); } }
  });
  if (!ORDER) await run("A-collections", async p => { await p.goto(L.BASE + "/products/collections", { waitUntil: "networkidle" }); put("A-coll-login-words", { signin: await yOf(p, "تسجيل|حساب|بريد") }); const e = p.locator("a:visible,button:visible").filter({ hasText: /مثال جاهز/ }).first(); await e.tap(); await settle(p); await view(p, "A-collections-1-example", true); });
  if (!ORDER) await run("A-zatca", async p => { await p.goto(L.BASE + "/products/zero-data-entry", { waitUntil: "networkidle" }); await view(p, "A-zde-1", true); const e = p.locator("main a:visible,main button:visible").filter({ hasText: /جرّب|افحص|شهر|XML/ }).first(); if (await e.count()) { put("A-zde-btn", { t: await e.innerText() }); await e.tap(); await settle(p); await view(p, "A-zde-2", true); } });
  if (!ORDER) await run("A-dash", async p => { await p.goto(L.BASE + "/products/instant-dashboard", { waitUntil: "networkidle" }); await view(p, "A-dash-1"); const e = p.locator("main a:visible,main button:visible").filter({ hasText: /جرّب/ }).first(); await e.tap(); await settle(p); await view(p, "A-dash-2", true); });
  if (!ORDER) await run("A-free", async p => { await p.goto(L.BASE + "/free/vat-invoice-check", { waitUntil: "networkidle" }); await view(p, "A-free", true); });
  // B: front page, real scroll, the three hero tabs
  if (!ORDER) await run("B-front", async p => {
    await p.goto(L.BASE + "/", { waitUntil: "commit" }); await p.locator("h1:visible").first().waitFor(); await settle(p); await view(p, "B-1-front");
    for (const n of ["الداشبورد الفوري", "الربح الحقيقي للمتجر"]) { await p.locator("label:visible").filter({ hasText: n }).first().tap().catch(() => {}); await p.waitForTimeout(500); await view(p, "B-1-tab-" + (n.startsWith("الد") ? "dash" : "profit")); }
    let k = 0; const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < H; y += 700) { await p.evaluate(v => scrollTo(0, v), y); await p.waitForTimeout(350); if (y > 9500 && y < 13500) await L.shot(p, "B-2-scroll-" + String(k++).padStart(2, "0")); }
    put("B-where", { firstOpenTool: await yOf(p, "Profit Lens"), allProducts: await yOf(p, "^كل المنتجات"), height: H });
  });
  if (only !== "pages") await run("B-order", async p => {
    await p.goto(L.BASE + "/", { waitUntil: "networkidle" }); let t = Date.now(); await p.locator('a[href="#services"]:visible').first().tap(); await p.waitForTimeout(800); await p.locator('a[href="/services/documents-to-excel"]:visible').first().tap(); await p.waitForURL(/documents-to-excel/); await settle(p);
    put("B-service-where", { price: await yOf(p, "199"), send: await yOf(p, "ترسل|ارفع|أرسل ملف"), seller: await yOf(p, "السجل التجاري|الرقم الضريبي|مؤسسة|شركة") });
    await p.locator('a[href="#order"]:visible').first().tap(); await p.waitForTimeout(1200); await view(p, "B-3-order");
    const tel = p.locator("input[type=tel]").last(); await tel.fill("0500000000"); await p.locator("input:not([type]):visible, input[type=text]:visible").last().fill("أحمد"); await p.locator("textarea:visible").last().fill("تجربة شكل النموذج، لا تُرسل"); await p.waitForTimeout(300); await view(p, "B-4-filled");
    const send = p.locator("button[type=submit]:visible").last(); await send.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await view(p, "B-5-ready"); put("B-send", { on: await send.isEnabled(), txt: await send.innerText() });
    await p.locator("button:visible").filter({ hasText: /حتى 100 صف/ }).last().tap(); await p.waitForTimeout(600); await view(p, "B-6-list");
    const dev = p.locator("[role=option]:visible,li:visible,button:visible").filter({ hasText: /روبوت خدمة/ }).last(); if (await dev.count()) { await dev.tap().catch(() => {}); await p.waitForTimeout(500); await view(p, "B-6-dev-chosen"); }
  });
  if (only !== "pages") await run("B-ai-dev", async p => { await p.goto(L.BASE + "/services/ai", { waitUntil: "networkidle" }); await p.locator("a:visible").filter({ hasText: "أخبرني حين تُفتح" }).nth(2).tap(); await p.waitForTimeout(1200); await view(p, "B-8-dev-form"); });
  if (!ORDER) await run("B-ai", async p => { await p.goto(L.BASE + "/services/ai#ai-support", { waitUntil: "networkidle" }); await p.waitForTimeout(800); await view(p, "B-7-ai", true); });
  L.save("log.json", log);
  // C: every page, three languages, two widths
  if (only === "all" || only === "pages") {
    const c0 = await L.ctx(b); const p0 = await c0.newPage(); await p0.goto(L.BASE + "/products", { waitUntil: "networkidle" }); const prods = await p0.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/products/"]')].map(a => a.getAttribute("href").split(/[?#]/)[0]))]);
    await p0.goto(L.BASE + "/services", { waitUntil: "networkidle" }); const servs = await p0.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/services/"]')].map(a => a.getAttribute("href").split(/[?#]/)[0]))]); await c0.close();
    const urls = ["/", "/products", "/services", "/policies", "/free/vat-invoice-check", ...prods, ...servs]; L.save("urls.json", urls); const jobs = []; for (const lang of ["ar", "en", "ur"]) for (const w of [390, 1440]) for (const u of urls) jobs.push({ lang, w, u }); const rows = []; let n = 0;
    const work = async () => { for (;;) { const j = jobs[n++]; if (!j) return; const c = await L.ctx(b, { width: j.w, locale: { ar: "ar-SA", en: "en-US", ur: "ur-PK" }[j.lang] }); const p = await c.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message.slice(0, 120)));
      const id = `${j.lang}-${j.w}${j.u === "/" ? "-front" : j.u.replace(/\//g, "-")}`; try {
        await p.addInitScript(() => { window.__cls = 0; window.__sh = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__sh.push([+e.value.toFixed(3), Math.round(e.startTime), (e.sources || []).slice(0, 2).map(s => { const n = s.node && (s.node.nodeType === 1 ? s.node : s.node.parentElement); return n ? n.tagName + "." + String(n.className).slice(0, 40) : "?"; }).join(",")]); } }).observe({ type: "layout-shift", buffered: true }); });
        const r = await p.goto(L.BASE + j.u + (j.lang === "ar" ? "" : "?lang=" + j.lang), { waitUntil: "networkidle", timeout: 45000 });
        const early = await p.evaluate(() => window.__cls);
        await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 50)); } scrollTo(0, 0); }); await p.waitForTimeout(400);
        const d = await p.evaluate(() => { const cw = document.documentElement.clientWidth; const vis = e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.opacity !== "0"; }; const over = [], clip = [], small = [];
          for (const e of document.querySelectorAll("main *, body > *")) { if (!vis(e)) continue; const r = e.getBoundingClientRect(); if ((r.right > cw + 2 || r.left < -2) && e.children.length === 0 && (e.textContent || "").trim()) { let a = e.parentElement, scroll = false; while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (/auto|scroll|hidden|clip/.test(o)) { scroll = true; break; } a = a.parentElement; } if (!scroll) over.push([e.tagName, e.textContent.trim().slice(0, 50), Math.round(r.left), Math.round(r.right)]); }
            const own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()); if (own) { const s = getComputedStyle(e); if (e.scrollWidth > e.clientWidth + 2 && /hidden|clip/.test(s.overflowX) && e.clientWidth > 0) clip.push([e.tagName, e.textContent.trim().slice(0, 60), e.scrollWidth, e.clientWidth]); if (parseFloat(s.fontSize) < 12) small.push([parseFloat(s.fontSize), e.textContent.trim().slice(0, 40)]); } }
          return { dir: document.documentElement.dir, lang: document.documentElement.lang, title: document.title, desc: (document.querySelector("meta[name=description]") || {}).content, h: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, cw, cls: +window.__cls.toFixed(3), sh: window.__sh.filter(x => x[0] >= 0.01).slice(0, 6), over: over.slice(0, 8), clip: clip.slice(0, 8), small: small.length, smallEx: small.slice(0, 3), img: [...document.images].filter(i => i.complete && !i.naturalWidth).length }; });
        rows.push({ id, u: j.u, lang2: j.lang, w: j.w, status: r && r.status(), early: +early.toFixed(3), errs, ...d }); L.save(id + ".txt", await L.text(p)); await maskShot(p, id);
      } catch (e) { rows.push({ id, err: e.message.slice(0, 200) }); } await c.close(); } };
    const maskShot = async (p, id) => { await L.shot(p, id, true); };
    await Promise.all([work(), work(), work(), work()]); L.save("pages.json", rows);
  }
  L.save("log.json", log); await b.close();
})();
