const L = require("./lib.cjs"); const log = [];
(async () => {
  const b = await L.chromium.launch();
  const step = async (page, id, full) => { await page.waitForTimeout(900); const o = await L.outline(page); log.push({ id, at: Date.now(), ...o }); L.save(id + ".txt", o.url + "\n" + o.title + "\n\n" + await L.text(page)); L.save(id + ".controls.txt", `h=${o.height} screens=${o.screens} sw=${o.sw}/${o.cw} y=${o.scrollY}\n` + o.controls.join("\n")); await L.shot(page, id); if (full) await L.shot(page, id + "-full", true); console.log(id, o.url, o.scrollY, o.screens); };
  const timed = async (page, fn, until) => { const t = Date.now(); await fn(); await until().catch(e => log.push({ timeout: e.message.slice(0, 200) })); const ms = Date.now() - t; return ms; };
  // J1: Instagram post address -> try -> result
  for (const id of ["profit-lens", "menu-profit", "collections", "zero-data-entry", "instant-dashboard"]) {
    const c = await L.ctx(b); const p = await c.newPage(); await L.throttle(c, p, L.NET4G, 2);
    try {
      const t = await timed(p, () => p.goto(L.BASE + "/products/" + id, { waitUntil: "commit" }), () => p.locator("h1:visible").first().waitFor({ timeout: 20000 }));
      log.push({ id: "J1-" + id + "-open-ms", t }); await p.waitForLoadState("networkidle").catch(() => {});
      await step(p, `J1-${id}-1-page`, true);
      const btn = p.locator("main button:visible, main a:visible").filter({ hasText: /^(جرّبه|جرّب|ادخل|افتح|شاهد|ابدأ)/ }).first();
      log.push({ id: "J1-" + id + "-btn", txt: await btn.innerText().catch(() => null) });
      const t2 = Date.now(); await btn.tap(); await p.waitForTimeout(400); await p.waitForLoadState("networkidle").catch(() => {}); log.push({ id: "J1-" + id + "-try-settled-ms", t: Date.now() - t2 });
      await step(p, `J1-${id}-2-try`, true);
      for (const f of p.frames().slice(1)) L.save(`J1-${id}-2-frame.txt`, f.url() + "\n" + L.mask(await f.evaluate(() => document.body.innerText).catch(() => "")) + "\n---\n" + (await f.evaluate(() => [...document.querySelectorAll("input,button,select,a")].map(e => e.tagName + "|" + (e.type || "") + "|" + (e.innerText || e.getAttribute("aria-label") || e.id || "").trim().slice(0, 60) + "|" + (e.value || "").slice(0, 20) + "|y" + Math.round(e.getBoundingClientRect().top + scrollY)).join("\n")).catch(() => "")));
    } catch (e) { log.push({ id, err: e.message.slice(0, 300) }); await L.shot(p, `J1-${id}-ERR`); }
    log.push({ id: id + "-blocked", b: c.blocked }); await c.close();
  }
  // J2: front -> service -> request form filled, not sent
  { const c = await L.ctx(b); const p = await c.newPage(); await L.throttle(c, p, L.NET4G, 2);
    try {
      const t = await timed(p, () => p.goto(L.BASE + "/", { waitUntil: "commit" }), () => p.locator("h1:visible").first().waitFor({ timeout: 20000 })); log.push({ id: "J2-front-ms", t }); await p.waitForLoadState("networkidle").catch(() => {});
      await step(p, "J2-1-front", true);
      await p.locator('a[href="#services"]:visible').first().tap(); await step(p, "J2-2-services-anchor");
      const t2 = Date.now(); await p.locator('a[href="/services/documents-to-excel"]:visible').first().tap(); await p.waitForURL(/documents-to-excel/, { timeout: 20000 }).catch(() => {}); await p.locator("h1:visible").first().waitFor(); log.push({ id: "J2-service-ms", t: Date.now() - t2 }); await p.waitForLoadState("networkidle").catch(() => {});
      await step(p, "J2-3-service", true);
      const o = p.locator("main a:visible, main button:visible").filter({ hasText: /اطلب/ }).first(); log.push({ id: "J2-order-btn", txt: await o.innerText().catch(() => null) }); await o.tap(); await p.waitForLoadState("networkidle").catch(() => {});
      await step(p, "J2-4-order", true);
    } catch (e) { log.push({ id: "J2", err: e.message.slice(0, 300) }); await L.shot(p, "J2-ERR"); }
    log.push({ id: "J2-blocked", b: c.blocked }); await c.close();
  }
  { const c = await L.ctx(b); const p = await c.newPage(); for (const u of ["/services", "/services/invoice-reminders", "/services/website-test", "/policies"]) { await p.goto(L.BASE + u, { waitUntil: "networkidle" }).catch(() => {}); await step(p, "P" + u.replace(/\//g, "-"), true); } await c.close(); }
  L.save("log.json", log); await b.close();
})();
