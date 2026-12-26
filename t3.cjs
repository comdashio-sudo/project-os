const T = require("./tk.cjs"), { L, put } = T;
(async () => { const b = await L.chromium.launch();
  await T.run(b, "id2", {}, "ar", async (p, n) => { await T.load(p, "/tools/instant-dashboard/index.html"); await p.locator("input[type=file]").first().setInputFiles("messy-sales.csv"); await p.waitForTimeout(3000);
    for (let i = 0; i < 6; i++) { const dlg = await p.locator("main,body").first().innerText(); const m = p.getByRole("button", { name: /^لا تحسبها$/ }); if (await m.count() && await m.first().isVisible()) { put(n, "q" + i, "لا تحسبها"); await m.first().click(); await p.waitForTimeout(1500); } else break; }
    await T.see(p, n + "-a"); L.save(n + "-a.html", await p.locator("body").innerHTML()); put(n, "btn", await p.locator("button:visible").allInnerTexts()); });
  for (const s of ["life-budget", "booking-agent", "shift-planner"]) await T.run(b, s, {}, "ar", async (p, n) => { await T.load(p, "/tools/" + s + "/index.html"); await T.see(p, n + "-0"); const o = p.locator("#own"); put(n, "own", await o.count(), "data-own", await p.evaluate(() => document.documentElement.outerHTML.slice(0, 200)), await p.locator("button:visible").allInnerTexts());
    if (await o.count()) { p.on("dialog", d => d.accept().catch(() => {})); await o.first().click(); await p.waitForTimeout(1500); await T.see(p, n + "-own"); L.save(n + "-own.html", await p.locator("body").innerHTML()); } });
  await T.run(b, "zde", {}, "ar", async (p, n) => { await T.load(p, "/products/zero-data-entry"); await p.waitForTimeout(2500); await T.see(p, n + "-0"); put(n, "files", await p.locator("input[type=file]").evaluateAll(a => a.map(e => e.id + ":" + e.accept + ":" + e.multiple))); put(n, "btn", await p.locator("button:visible,a:visible").allInnerTexts()); });
  await b.close(); })();
