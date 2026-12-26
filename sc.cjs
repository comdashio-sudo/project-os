const L = require("./lib.cjs"); const fs = require("fs");
const B2 = `Salam, our best prices inc VAT:
cement 50kg 200 bags @ 17.25
12mm rebar 5 tons 2,760/ton
20cm hollow block 3000 pc 2.30
white interior paint 18L x 40 drum 149.50
cable 2.5mm 30 rolls (100 mtr) 109.25
upvc pipe 110mm 6mtr 120 nos 34.5
delivery 7 days, payment cash, offer valid till 30/12/2026`;
const B3 = `Rebar 12 mm - 5,000 kg - 2.38 SR/kg
OPC cement 50kg bags: 10 ton, 320 per ton
Hollow blocks 20 cm: 3000 pcs, SR 1950 per thousand
Paint white interior 18 ltr, 40 pails, 5,000 total
Cable 2.5 mm2, 3000 m, 0.97/m
UPVC pipe 4 inch 6 m, 120 pcs, 29
Excl VAT. Delivery 10 days. Payment 45 days`;
(async () => { const b = await L.chromium.launch(); const log = [];
  const run = async (n, o, lang, f) => { const c = await L.ctx(b, o); await c.addInitScript(l => { try { localStorage.setItem("project-os-language", l); localStorage.setItem("dk-lang", l); } catch {} }, lang); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on("pageerror", e => log.push([n, "pageerror", e.message.slice(0, 200)])); try { await f(p, n); } catch (e) { log.push([n, "ERR", e.message.slice(0, 400)]); await L.shot(p, n + "-ERR", true); } log.push([n, "blocked", c.blocked]); await c.close(); L.save("log.json", log); };
  const load = async (p, u) => { await p.goto(L.BASE + u, { waitUntil: "load" }); await p.waitForTimeout(2500); };
  const see = async (p, n, full = true) => { const o = await L.outline(p); L.save(n + ".txt", o.url + "\n" + (await L.text(p))); L.save(n + ".controls.txt", `h=${o.height} y=${o.scrollY} sw=${o.sw}/${o.cw}\n` + o.controls.join("\n")); await L.shot(p, n); if (full) await L.shot(p, n + "-full", true); };
  const own = async (p, n) => {
    await see(p, n + "-1-example"); await p.locator("#startOwn").click(); await p.waitForTimeout(800); await see(p, n + "-2-own");
    await p.locator("#drop input[type=file]").setInputFiles("messy-quote.csv"); await p.waitForTimeout(1800); await see(p, n + "-3-file");
    log.push([n, "readout-A", await p.locator("#readout").innerText(), await p.locator("#quote").inputValue()]);
    const tabs = p.locator("#stabs [role=tab]"); log.push([n, "tabs", await tabs.allInnerTexts()]);
    await tabs.nth(1).click(); await p.locator("#quote").fill(B2); await p.waitForTimeout(900); log.push([n, "readout-B", await p.locator("#readout").innerText()]); await see(p, n + "-4-two");
    if (await tabs.count() > 2 && !/add/i.test(await tabs.nth(2).innerText())) await tabs.nth(2).click(); else await p.locator("#stabs button, #editor button").filter({ hasText: /add a supplier/i }).first().click();
    await p.waitForTimeout(500); await p.locator("#quote").fill(B3); await p.waitForTimeout(900); log.push([n, "readout-C", await p.locator("#readout").innerText()]); await see(p, n + "-5-three");
    await p.evaluate(() => document.querySelector("#rtabs")?.scrollIntoView()); await L.shot(p, n + "-6-matrix");
    for (const [k, i] of [["links", 1], ["neg", 2]]) { await p.locator("#rtabs [role=tab]").nth(i).click(); await p.waitForTimeout(400); L.save(n + "-" + k + ".txt", await p.locator("#pane-" + k).innerText()); await L.shot(p, n + "-7-" + k); } };
  await run("en390-page", { width: 390, locale: "en-US" }, "en", async (p, n) => { await load(p, "/products/smart-compare"); await see(p, n); const a = p.locator("main").getByRole("button", { name: /try/i }).or(p.locator("main").getByRole("link", { name: /try/i })).first(); log.push([n, "try", await a.innerText()]); await a.tap(); await p.waitForTimeout(3500); log.push([n, "after-try", p.url()]); await own(p, "en390"); });
  await run("en1440", { width: 1440, locale: "en-US" }, "en", async (p, n) => { await load(p, "/tools/smart-compare/index.html"); await own(p, n); });
  for (const [l, u] of [["ur", "/products"], ["ar", "/products"], ["en", "/products"]]) await run("front-" + l, { width: 390 }, l, async (p, n) => { await load(p, u); await see(p, n); const more = p.locator("button:visible, a:visible").filter({ hasText: /تمام ٹولز|كل الأدوات|All tools/ }).first(); if (await more.count()) { await more.tap(); await p.waitForTimeout(1500); await see(p, n + "-all"); } });
  for (const id of ["collections", "zero-data-entry", "smart-compare"]) await run("ur-" + id, { width: 390 }, "ur", async (p, n) => { await load(p, "/products/" + id); await see(p, n, false); });
  await b.close(); L.save("log.json", log); })();
