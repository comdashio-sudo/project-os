const T = require("./tk.cjs"), { L, put } = T;
const MENU = [
"الطبق\tسعر الصالة\tالمبيعات الشهرية\tالتغليف\tالمكوّن\tسعر العبوة\tحجمها\tوحدتها\tالكمية في الطبق\tوحدتها\tالهدر",
"شاورما دجاج صحن\t٢٤\t1,150\t1.5\tصدور دجاج\t210\t10\tكيلو\t180\tجرام\t20%",
"شاورما دجاج صحن\t\t\t\tخبز صاج\t6 ر.س\t20\tحبة\t1\tحبة\t",
"\t\t\t\tثومية\t14\t1\tلتر\t30\tمل\t0",
"\t\t\t\tبطاطس\t38\t2500\tغ\t120\tغ\t5",
"برجر لحم \t28,00\t640\t2\tلحم مفروم\t52\t1\tkg\t0.2\tkg\t3",
"برجر لحم\t28,00\t640\t2\tخبز برجر\t18\t12\tحبه\t1\tحبه\t",
"برجر لحم\t28,00\t640\t2\tجبن شرائح\t40\t1\tكغ\t1\tحبة\t",
"برجر لحم\t28,00\t640\t2\tخبز برجر\t18\t12\tحبه\t1\tحبه\t",
"كبسة لحم\t35\t410\t2.25\tلحم حاشي\t68\t1\tكغ\t400\tغ\t",
"كبسة لحم\t35\t410\t2.25\tأرز بسمتي\t90\t10\tكغ\t250\tغ\t",
"عصير برتقال\t12\t\t0.75\tبرتقال\t95\t15\tكغ\t450\tغ\t0",
"الإجمالي\t\t2200\t\t\t\t\t\t\t\t"].join("\n");
const PL = { A: { price: "١٤٩٫٥٠", product: "62.75 ريال", orders: "1,200", vatReg: true, platform: 1, shipping: "25", packaging: "", ads: "38", returns: "12", retLoss: "15" }, B: { price: "60", product: "44", orders: "90", platform: 0, commission: "10", payment: "2.75", payFixed: "1", shipping: "18", packaging: "2", ads: "25", returns: "8", retLoss: "5" }, C: { price: "-5", product: "abc", orders: "", returns: "130", ads: "1.250" }, D: { price: "3.500", product: "1,200", orders: "10.5", shipping: "0", packaging: "0", ads: "0", returns: "0%", retLoss: "0" } };
(async () => { const b = await L.chromium.launch();
  for (const [k, v] of Object.entries(PL)) await T.run(b, "pl-" + k, {}, "ar", async (p, n) => { await T.load(p, "/tools/profit-lens/index.html"); if (k === "A") await T.see(p, n + "-0");
    if (v.vatReg) await p.locator("#vatReg").check(); if (v.platform !== undefined) { const o = await p.locator("#platform option").allInnerTexts(); put(n, "platforms", o); await p.locator("#platform").selectOption({ index: v.platform }); }
    for (const [i, x] of Object.entries(v)) if (typeof x === "string") { await p.locator("#" + i).fill(x); await p.locator("#" + i).blur(); } await p.waitForTimeout(700);
    put(n, "values", await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#f input")].map(e => [e.id, e.type === "checkbox" ? e.checked : e.value]))));
    put(n, "out", await p.evaluate(() => ["err", "profit", "profitSub", "monthly", "badge", "bars", "say", "warns", "acts", "pNow", "pAfter", "pYear", "kBreak", "kTarget", "kAds", "stickV", "check", "avgNote"].map(i => i + ": " + (document.getElementById(i)?.innerText || "").replace(/\s+/g, " ")).join("\n"))); await T.see(p, n); });
  await T.run(b, "mp-ar", {}, "ar", async (p, n) => { await T.load(p, "/tools/menu-profit/index.html"); await p.locator("#btnImport").click(); await p.locator("#impText").fill(MENU); await p.locator("#impRead").click(); await p.waitForTimeout(900);
    put(n, "prob", await p.locator("#impProb").innerText(), "check", await p.locator("#impCheck").innerText(), "note", await p.locator("#impNote").innerText(), "go enabled", await p.locator("#impGo").isEnabled()); await T.see(p, n + "-1");
    if (await p.locator("#impGo").isEnabled()) { await p.locator("#impGo").click(); await p.waitForTimeout(900); await T.see(p, n + "-2"); for (const t of ["channels", "eng", "price", "book", "sales", "moves"]) { await p.locator("#tab-" + t).click(); await p.waitForTimeout(300); L.save(n + "-tab-" + t + ".txt", await p.locator("#p-" + t).innerText()); } } });
  await b.close(); })();
