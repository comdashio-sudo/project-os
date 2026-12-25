const L = require("./lib.cjs");
(async () => { const b = await L.chromium.launch(); const rows = [], T0 = Date.now();
  const pages = [["/", null], ["/products", null], ["/services", null], ["/products/profit-lens", null], ["/tools/profit-lens/index.html", "input"], ["/tools/menu-profit/index.html", "btn"], ["/tools/instant-dashboard/index.html", "btn"]];
  const prof = { phoneSlow: { w: 390, net: L.NETSLOW, cpu: 4 }, phone4g: { w: 390, net: L.NET4G, cpu: 2 }, desktop: { w: 1440, net: { offline: false, latency: 40, downloadThroughput: 10 * 1048576 / 8, uploadThroughput: 5 * 1048576 / 8 }, cpu: 1 } };
  for (let r = 0; r < 3; r++) for (const [pn, pr] of Object.entries(prof)) for (const [u, kind] of pages) {
    if (Date.now() - T0 > 9 * 60000) break; const t1 = Date.now();
    const c = await L.ctx(b, { width: pr.w }); const p = await c.newPage(); await L.throttle(c, p, pr.net, pr.cpu);
    await p.addInitScript(() => { window.__m = { lcp: 0, cls: 0, ev: [], sh: [] }; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__m.cls += e.value; if (e.value > 0.01) window.__m.sh.push([+e.value.toFixed(3), Math.round(e.startTime)]); } }).observe({ type: "layout-shift", buffered: true }); new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.interactionId) window.__m.ev.push([e.name, Math.round(e.duration)]); }).observe({ type: "event", durationThreshold: 16, buffered: true }); });
    try { await p.goto(L.BASE + u, { waitUntil: "commit", timeout: 60000 }); await p.waitForLoadState("load", { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(2500); const m0 = await p.evaluate(() => ({ lcp: Math.round(window.__m.lcp), cls: +window.__m.cls.toFixed(3), sh: window.__m.sh }));
      const tap = async loc => { try { pr.w < 800 ? await loc.tap({ timeout: 4000 }) : await loc.click({ timeout: 4000 }); await p.waitForTimeout(500); } catch {} };
      // interactions that stay on the page
      if (u === "/" || u === "/products") { for (const n of ["الداشبورد الفوري", "الربح الحقيقي للمتجر"]) await tap(p.locator("label:visible").filter({ hasText: n }).first()); await tap(p.locator("button:visible").filter({ hasText: "التجارة وأصحاب المشاريع" }).first()); }
      else if (u === "/services") await tap(p.locator("a[href='#order']:visible, button:visible").last());
      else if (u.startsWith("/products/")) { await tap(p.locator("summary:visible, details:visible, [role=group] > *").filter({ hasText: "الأقسام" }).first()); await tap(p.locator("a[href='#lead']:visible").first()); }
      else { const inp = p.locator("input[type=text]:visible").first(); await tap(inp); await inp.press("End", { timeout: 1500 }).catch(() => {}); for (const k of ["5", "0", "Backspace"]) { await inp.press(k, { timeout: 1500 }).catch(() => {}); await p.waitForTimeout(200); } }
      const ev = await p.evaluate(() => window.__m.ev); rows.push({ pn, u, r, ...m0, inp: ev.length ? Math.max(...ev.map(x => x[1])) : null, n: ev.length }); console.log(JSON.stringify(rows.at(-1))); } catch (e) { rows.push({ pn, u, r, err: e.message.slice(0, 120) }); }
    rows.at(-1).ms = Date.now() - t1; L.save("perf.json", rows); await c.close(); }
  L.save("perf.json", rows); await b.close(); })();
