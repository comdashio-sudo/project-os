const T = require("./tk.cjs"), { L, put } = T; const one = s => s.replace(/\s+/g, " ").trim();
(async () => { const b = await L.chromium.launch();
  await T.run(b, "col-own", {}, "ar", async (p, n) => { await T.load(p, "/tools/collections/index.html"); await p.locator("button:visible").filter({ hasText: "ابدأ بملفي" }).first().click(); await p.waitForTimeout(1500); await T.see(p, n + "-0"); const f = p.locator("input[type=file]"); put(n, "files", await f.count(), one(await p.locator("main").innerText()).slice(0, 500)); if (await f.count()) { await f.first().setInputFiles("messy-receivables.csv"); await p.waitForTimeout(3500); await T.see(p, n + "-1"); put(n, "after", one(await p.locator("main").innerText()).slice(0, 1800)); } });
  await b.close(); })();
