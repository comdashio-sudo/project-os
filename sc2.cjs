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
  const ro = async (p, k) => log.push([k, await p.locator("#readout").innerText()]);
  const pick = async (p, k) => { for (let g = 0; g < 12; g++) { const x = p.locator("#readout [data-rpick]").first(); if (!(await x.count())) break; await x.click(); await p.waitForTimeout(150); } await ro(p, k + "-picked"); };
  const two = async (p, n) => {
    await p.locator("#startOwn").click(); await p.waitForTimeout(500); const tabs = p.locator("#stabs [role=tab]");
    await tabs.nth(0).click(); await p.locator("#quote").fill(B2); await p.waitForTimeout(900); await pick(p, "B");
    if (await p.locator("[data-rvat='1']").count()) { log.push(["B", "asked VAT"]); await p.locator("[data-rvat='1']").click(); }
    log.push(["B-meta", await p.locator("#mDel").inputValue(), await p.locator("#mPay").inputValue(), await p.locator("#mVat").isChecked()]); await see(p, n + "-B");
    await tabs.nth(1).click(); await p.locator("#quote").fill(B3); await p.waitForTimeout(900); await pick(p, "C");
    if (await p.locator("[data-rvat='0']").count()) { log.push(["C", "asked VAT"]); await p.locator("[data-rvat='0']").click(); }
    log.push(["C-meta", await p.locator("#mDel").inputValue(), await p.locator("#mPay").inputValue(), await p.locator("#mVat").isChecked()]); await ro(p, "C-end"); await see(p, n + "-C");
    await p.locator("#rtabs [role=tab]").nth(1).click(); L.save(n + "-links0.txt", await p.locator("#pane-links").innerText());
    let c = 0; for (let g = 0; g < 14; g++) { const x = p.locator("#links [data-ok]").nth(0); if (!(await x.count())) break; await x.click(); c++; await p.waitForTimeout(250); }
    log.push(["confirm clicks", c]); await p.waitForTimeout(500); await see(p, n + "-end"); await p.locator("#rtabs [role=tab]").nth(0).click(); await see(p, n + "-end-matrix"); };
  await run("two", { width: 1440, locale: "en-US" }, "en", async (p, n) => { await load(p, "/tools/smart-compare/index.html"); await two(p, n); });
  await b.close(); L.save("log.json", log); })();
