// Profit Lens (client/public/tools/profit-lens/list.js), 31 Dec 2026: the whole product list at once. The figures are worked out a second time here with a
// formula of their own; the reading is tried on the tables sellers really have (stock beside orders, a discounted price, a missing cost, a total line).
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
type Item = { row: number; name: string; price: number; list?: number | null; cost: number | null; orders: number | null; [k: string]: unknown };
type Read = { items: Item[]; asks: { key: string }[]; out: { row: number; why: string }[]; need?: string[]; map: Record<string, number> };
type Row = { name: string; perOrder: number; margin: number; month: number | null; state: string; maxAds: number; breakEven: number | null; targetPrice: number | null; price: number };
type Sum = { rows: Row[]; month: number; loss: number; losers: number; reach: number; fix: number; noCost: string[]; noOrders: string[]; vat: string | null; yearSales: number; regMonth: number };
type List = { read: (r: unknown[][], p: object) => Read; cells: (t: string) => string[][]; run: (i: Item[], b: object, m: number, per?: number) => Sum; platforms: (i: Item[], b: object, m: number, l: object[]) => { p: { id: string }; month: number }[] };
const ctx: Record<string, unknown> = {}; ctx.window = ctx; const dir = "client/public/tools/profit-lens/", load = (f: string) => runInNewContext(readFileSync(dir + f, "utf8"), ctx, { filename: f });
ctx.module = { exports: {} }; load("kit.js"); ctx.DK = (ctx.module as { exports: unknown }).exports; delete ctx.module; for (const f of ["engine.js", "platforms.js", "lens.js", "list.js"]) load(f);
const L = ctx.ProfitList as List, PF = (ctx.DashioPlatforms as { list: { id: string; comm: number; pay: number; payFixed: number; minFee?: number; tier?: object }[] }).list;
const base = { comm: 0, pay: 2.2, payFixed: 1, ship: 20, pack: 3, ads: 17, ret: 5, retLoss: 10, target: 20, reg: false, preset: null, custom: false };
const read = (t: string, p = {}) => JSON.parse(JSON.stringify(L.read(L.cells(t), p))) as Read;
const profit = (P: number, c: number, b: typeof base) => { const v = b.reg ? 1 : 1.15, u = b.reg ? 1.15 : 1, lost = (b.ship + b.pack + b.ads) / u + b.payFixed * v, r = b.ret / 100; return (1 - r) * (P / u - c / u - lost - P * (b.comm + b.pay) / 100 * v) - r * (lost + b.retLoss / u); };
describe("figures", () => {
  it("agree with a second formula on 2,000 made-up products, registered and not", () => {
    let s = 7; const rnd = (a: number, z: number) => { s = (s * 1103515245 + 12345) % 2147483648; return a + (z - a) * s / 2147483648; };
    for (let k = 0; k < 200; k++) {
      const b = { ...base, comm: Math.round(rnd(0, 20)), pay: rnd(0, 3), payFixed: rnd(0, 2), ship: rnd(0, 30), pack: rnd(0, 6), ads: rnd(0, 40), ret: rnd(0, 25), retLoss: rnd(0, 15), reg: rnd(0, 1) > 0.5 }, months = [1, 3, 12][k % 3];
      const items = Array.from({ length: 10 }, (_, i) => ({ row: i + 1, name: "p" + i, price: Math.round(rnd(20, 500) * 100) / 100, cost: Math.round(rnd(5, 300) * 100) / 100, orders: Math.round(rnd(0, 400)) }));
      const r = L.run(items, b, months); let month = 0, loss = 0;
      for (const i of items) { const x = r.rows.find(o => o.name === i.name)!, p = profit(i.price, i.cost, b); expect(x.perOrder).toBeCloseTo(p, 8); expect(x.month).toBeCloseTo(p * i.orders / months, 6); month += p * i.orders / months; if (p < -0.005) loss += p * i.orders / months; if (x.breakEven !== null) expect(profit(x.breakEven, i.cost, b)).toBeCloseTo(0, 6); if (x.targetPrice !== null) expect(profit(x.targetPrice, i.cost, b) / x.targetPrice).toBeCloseTo(0.2, 8); }
      expect(r.month).toBeCloseTo(month, 5); expect(r.loss).toBeCloseTo(loss, 5); expect(r.rows.map(x => x.month)).toEqual([...r.rows.map(x => x.month)].sort((a, z) => a! - z!));
      if (!b.reg) expect(r.regMonth).toBeCloseTo(items.reduce((a, i) => a + profit(i.price, i.cost, { ...b, reg: true }) * i.orders / months, 0), 5);
    }
  });
  it("VAT registration is judged on the whole list, not on one product", () => {
    const one = (n: number) => Array.from({ length: n }, (_, i) => ({ row: i, name: "p" + i, price: 100, cost: 40, orders: 100 })); // 120,000 a year each
    expect(L.run(one(1), base, 1).vat).toBeNull(); expect(L.run(one(2), base, 1).vat).toBe("may"); expect(L.run(one(4), base, 1).vat).toBe("must"); expect(L.run(one(4), { ...base, reg: true }, 1).vat).toBeNull(); expect(L.run(one(4), base, 12).vat).toBeNull();
  });
  it("a missing cost is never taken as free, a missing count never as none sold", () => {
    const r = L.run([{ row: 1, name: "a", price: 100, cost: null, orders: 50 }, { row: 2, name: "b", price: 100, cost: 40, orders: null }, { row: 3, name: "c", price: 100, cost: 40, orders: 10 }], base, 1);
    expect(r.noCost).toEqual(["a"]); expect(r.noOrders).toEqual(["b"]); expect(r.rows).toHaveLength(2); expect(r.month).toBeCloseTo(profit(100, 40, base) * 10, 8);
  });
  it("two pieces an order share its shipping, packaging, ads and fixed fee", () => {
    const i = [{ row: 1, name: "a", price: 45, cost: 11, orders: 100 }], half = { ...base, ship: 10, pack: 1.5, ads: 8.5, payFixed: 0.5, retLoss: 5 }, r = L.run(i, base, 1, 2);
    expect(r.month).toBeCloseTo(profit(45, 11, half) * 100, 8); expect(r.month).toBeGreaterThan(L.run(i, base, 1).month); expect(profit(45, 11, { ...half, ads: r.rows[0].maxAds / 2 })).toBeCloseTo(0, 8);
  });
  it("each platform's rate, minimum fee and tier are used", () => {
    const items = [{ row: 1, name: "a", price: 90, cost: 30, orders: 10 }], r = L.platforms(items, base, 1, PF); expect(r).toHaveLength(PF.length - 1); expect(r[0].month).toBeGreaterThanOrEqual(r[r.length - 1].month);
    for (const p of PF.filter(x => x.id !== "own" && !x.tier && !x.minFee)) expect(r.find(x => x.p.id === p.id)!.month).toBeCloseTo(profit(90, 30, { ...base, comm: p.comm * 100, pay: p.pay * 100, payFixed: p.payFixed }) * 10, 6);
  });
});
describe("reading the seller's table", () => {
  it("a store export: the discounted price is what the customer pays, the total line and a broken row are named", () => {
    const r = read("تقرير المنتجات\nاسم المنتج\tالسعر\tالسعر المخفض\tسعر التكلفة\tعدد الطلبات\nماج\t59\t\t22\t140\nشاحن\t49\t45\t14\t120\nساعة\t239\t\t\t22\nخطأ\tabc\t\t5\t3\nالمجموع\t\t\t\t285");
    expect(r.items.map(i => [i.name, i.price, i.list, i.cost, i.orders])).toEqual([["ماج", 59, null, 22, 140], ["شاحن", 45, 49, 14, 120], ["ساعة", 239, null, null, 22]]); expect(r.out.map(o => [o.row, o.why])).toEqual([[7, "total"], [6, "text"]]);
  });
  it("«quantity» may be stock: asked, and stock never counts as orders", () => {
    const t = "Product Name,Price,Quantity,Cost\nMug,59,10,22"; expect(read(t).asks.map(a => a.key)).toEqual(["qty?"]); expect(read(t, { "qty?": "stock" }).items[0].orders).toBeNull(); expect(read(t, { "qty?": "orders" }).items[0].orders).toBe(10);
    expect(read("المنتج,السعر,التكلفة,المخزون,الطلبات\nماج,59,22,900,14").items[0].orders).toBe(14);
  });
  it("«sales» may be riyals: asked, and turned into pieces", () => { const t = "المنتج,سعر البيع,التكلفة,المبيعات\nماج,59,22,\"8,260\""; expect(read(t).asks.map(a => a.key)).toContain("sales?"); expect(read(t, { "sales?": "money", style: "dot" }).items[0].orders).toBeCloseTo(140, 9); });
  it("two ways of writing numbers and a percent under 1 are asked about", () => {
    expect(read("المنتج\tالسعر\tالتكلفة\nماج\t1.250\t700").asks.map(a => a.key)).toEqual(["style"]); expect(read("المنتج\tالسعر\tالتكلفة\nماج\t1.250\t700", { style: "comma" }).items[0].price).toBe(1250);
    const t = "Item;Price;Cost;Return rate\nMug;59,50;22,10;0,05"; expect(read(t).asks.map(a => a.key)).toEqual(["ret:pct"]); expect(read(t, { "ret:pct": "frac" }).items[0]).toMatchObject({ price: 59.5, cost: 22.1, ret: 5 });
    expect(read("المنتج\tالسعر\tالتكلفة\tالمرتجع\nماج\t٥٩\t٢٢٫٥\t٨٪").items[0]).toMatchObject({ price: 59, cost: 22.5, ret: 8 });
  });
  it("«1,250» beside whole prices is twelve hundred and fifty", () => { const r = read('Item,Price,Cost\nMug,59,22\nOud,"SAR 1,250",300'); expect(r.asks).toEqual([]); expect(r.items.map(i => i.price)).toEqual([59, 1250]); expect(read("Item;Price;Cost\nMug;59,5;22\nOud;1.250;300").items.map(i => i.price)).toEqual([59.5, 1250]); });
  it("no heading: name, price, cost, orders; a heading without a cost says so", () => { expect(read("ماج\t59\t22\t140").items[0]).toMatchObject({ name: "ماج", price: 59, cost: 22, orders: 140 }); expect(read("المنتج\tالسعر\nماج\t59").need).toEqual(["cost"]); });
  it.each([["سعر الشراء", "cost"], ["Cost price", "cost"], ["سعر الجملة", "cost"], ["سعر البيع", "price"], ["Selling price", "price"], ["السعر بعد الخصم", "sale"], ["الكمية المباعة", "orders"], ["Units sold", "orders"], ["عدد الطلبات", "orders"], ["الكمية المتوفرة", "skip"], ["تكلفة الشحن", "ship"], ["مصاريف التغليف", "pack"], ["تكلفة الإعلان", "ads"], ["نسبة المرتجعات", "ret"], ["عمولة المنصة", "comm"], ["رمز المنتج", "sku"]])("the heading «%s»", (h, f) => expect((L as unknown as { fieldOf: (h: string) => string }).fieldOf(h)).toBe(f));
});

// quality's table of 31 Dec 2026: every fault was a figure or a column passed over in silence
describe("what the table says that the list does not take as it stands", () => {
  type More = Read & { unused: string[]; zero: string[]; odd: { name: string; sale: number }[] };
  const more = (t: string, p = {}) => read(t, p) as More;
  it.each(["سعر التخفيض", "السعر بعد التخفيض", "سعر الخصم", "السعر المخفض", "سعر العرض", "Sale price", "Discounted price", "Promo price"])("«%s» is what the customer pays", h => {
    const r = more(`المنتج,السعر,${h},التكلفة,عدد الطلبات\nعطر,220,199,120,55\nدهن,95,110,48,80\nبخور,180,,70,30`);
    expect(r.items.map(i => i.price)).toEqual([199, 95, 180]); expect(r.items[0]!.list).toBe(220); expect(r.odd).toEqual([{ name: "دهن", price: 95, sale: 110 }]);
  });
  it.each(["السعر قبل الخصم", "السعر الأصلي", "Compare at price", "Regular price"])("«%s» beside a price is not the price; alone with a sale price it is", h => {
    expect(more(`المنتج,${h},السعر,التكلفة\nعطر,220,199,120`).items[0]!.price).toBe(199); expect(more(`المنتج,${h},التكلفة\nعطر,220,120`).items[0]!.price).toBe(220); expect(more(`المنتج,${h},سعر التخفيض,التكلفة\nعطر,220,199,120`).items[0]!.price).toBe(199);
  });
  it("a percent of discount: asked whether the price is before it or after it", () => {
    const t = "المنتج,السعر,نسبة الخصم,التكلفة\nعطر,200,10%,120\nبخور,100,0%,40"; expect(more(t).asks).toMatchObject([{ key: "disc" }]);
    expect(more(t, { disc: "before" }).items.map(i => i.price)).toEqual([180, 100]); expect(more(t, { disc: "after" }).items.map(i => i.price)).toEqual([200, 100]);
  });
  it("a cost written as 0 is asked about; free on the seller's word only", () => {
    const t = "المنتج,السعر,التكلفة,عدد الطلبات\nمعطر,45,0,120\nعطر,200,,10"; expect(more(t).zero).toEqual(["معطر"]); expect(more(t).items.map(i => i.cost)).toEqual([null, null]); expect(more(t, { zero: "free" }).items.map(i => i.cost)).toEqual([0, null]); expect(more(t, { zero: "missing" }).items[0]!.cost).toBeNull();
    const r = L.run(more(t, { zero: "free" }).items, base, 1); expect(r.month).toBeCloseTo(profit(45, 0, base) * 120, 8); expect(r.noCost).toEqual(["عطر"]);
  });
  it("a product without a name takes its code, and every column left out is named", () => {
    const r = more("المنتج,SKU,السعر,التكلفة,المخزون,ملاحظات\nعطر,A1,200,120,5,\n,A2,240,135,7,علبة"); expect(r.items.map(i => i.name)).toEqual(["عطر", "A2"]); expect(r.unused).toEqual(["المخزون"]);
    expect(more("المنتج,SKU,السعر,التكلفة\nعطر,A1,200,120").unused).toEqual(["SKU"]);
  });
  it("VAT registration: what comes back when the suppliers give a tax invoice, and when they don't", () => {
    const i = [{ row: 1, name: "a", price: 200, cost: 115, orders: 10 }], r = L.run(i, base, 1) as Sum & { regNoInv: number }, q = L.run(i, { ...base, reg: true }, 1) as Sum & { noInv: number };
    expect(r.regNoInv).toBeCloseTo(profit(200, 115 * 1.15, { ...base, reg: true }) * 10, 8); expect(q.noInv).toBeCloseTo(r.regNoInv, 8); expect(q.month).toBeCloseTo(r.regMonth, 8); expect(q.noInv).toBeLessThan(q.month);
  });
  it("sizes under one name carry it, and a product that is not on sale is left out by name", () => {
    const t = "Product Name,Variant,SKU,Price (SAR),Cost per item,Qty sold last 30 days,Status\nAbaya,S,A-S,320,165,14,active\n,M,A-M,320,165,22,active\nNiqab,,N1,55,20,40,active\nPrayer set,,P1,120,97,8,draft", r = more(t) as More & { off: string[] };
    expect(r.items.map(i => i.name)).toEqual(["Abaya · S", "Abaya · M", "Niqab"]); expect(r.off).toEqual(["Prayer set"]); expect(r.unused).toEqual(["SKU"]); expect(more(t, { off: "count" }).items).toHaveLength(4);
  });
  it.each(["مسودة", "مخفي", "غير نشط", "Draft", "archived", "غير معروض"])("status «%s» is not on sale", w => { expect(more(`المنتج,السعر,التكلفة,الحالة\nعطر,200,120,نشط\nدهن,95,48,${w}`).items.map(i => i.name)).toEqual(["عطر"]); });
  it.each(["نشط", "متاح", "معروض", "active", "Published", "نفدت الكمية", ""])("status «%s» stays in", w => { expect(more(`المنتج,السعر,التكلفة,الحالة\nدهن,95,48,${w}`).items).toHaveLength(1); });
});

describe("returns in pieces, a cost before VAT, fees kept on a return, the price of one in a pack", () => {
  const T = "اسم المنتج,السعر,التكلفة,الكمية المباعة 30 يوم,المرتجعات\nعود,1250,610,9,1\nمبخرة,89,71,15,4\nفحم كرتون 24 قرص,18,0.40 للقرص,120,0";
  type Out = { items: (Item & { cost: number; ret: number })[]; asks: { key: string }[]; out: { why: string }[]; units: object[]; exVat: boolean };
  const rows = () => L.cells(T), again = (r: string[][], p: object) => JSON.parse(JSON.stringify(L.read(r, p))) as Out;
  const mine = { comm: 0, pay: 2.2, payFixed: 1, ship: 22, pack: 4, ads: 0, ret: 0, retLoss: 22, target: 25, reg: true, preset: null, custom: true };
  it("whole numbers under «المرتجعات» are asked about, never taken as a percent", () => {
    const r = again(rows(), {}); expect(r.asks.map(a => a.key)).toEqual(["ret?"]); expect(r.items.length).toBe(0);
    expect(again(rows(), { "ret?": "count" }).items.map(i => Math.round(i.ret * 100) / 100)).toEqual([11.11, 26.67, 0]);
    expect(again(rows(), { "ret?": "pct" }).items.map(i => i.ret)).toEqual([1, 4, 0]);
    expect(again(L.cells(T.replace("المرتجعات", "نسبة المرتجعات")), {}).asks).toEqual([]);
  });
  it("more returned than sold is left out and said", () => { const r = again(L.cells("المنتج,السعر,التكلفة,المباع,المرتجع\nا,10,5,3,4\nب,10,5,4,1"), { "ret?": "count" }); expect(r.items.length).toBe(1); expect(r.out.map(o => o.why)).toEqual(["pct"]); });
  it("the price of one is offered as the pack's cost and used only on a yes", () => {
    const p = { "ret?": "count" }; const r = again(rows(), p); expect(r.units).toEqual([{ key: "unit:4", name: "فحم كرتون 24 قرص", raw: "0.40 للقرص", one: 0.4, n: 24, pack: 9.6, on: true }]); expect(r.items.length).toBe(3); expect(r.items[2].cost).toBe(9.6);
    expect(again(rows(), { ...p, "unit:4": "pack" }).items[2].cost).toBe(9.6); expect(again(rows(), { ...p, "unit:4": "whole" }).items[2].cost).toBe(0.4);
    expect(again(L.cells("المنتج,السعر,التكلفة\nفحم 24 حبة,18,0.40 للقرص"), {}).units).toEqual([]);
  });
  it("the month matches a hand reckoning: refund in full, fee and shipping lost, piece back on the shelf", () => {
    const it0 = again(rows(), { "ret?": "count", "unit:4": "pack" }).items, S = L.run(it0, { ...mine, costVat: 1.15, payLost: true }, 1);
    const hand = (p: number, c: number, q: number, x: number) => { const costs = p * 0.022 + 1 + 22 / 1.15 + 4 / 1.15; return (q - x) * (p / 1.15 - c - costs) - x * (costs + 22 / 1.15); };
    const want = hand(1250, 610, 9, 1) + hand(89, 71, 15, 4) + hand(18, 9.6, 120, 0); expect(S.month).toBeCloseTo(want, 6);
    for (const x of S.rows) if (x.breakEven) expect(L.run([{ ...it0.find(i => i.name === x.name)!, price: x.breakEven }], { ...mine, costVat: 1.15, payLost: true }, 1).rows[0].perOrder).toBeCloseTo(0, 6);
  });
  it("a heading that says the cost is before VAT is seen", () => { const f = (h: string) => again(L.cells(`المنتج,السعر,${h}\nا,10,5`), {}).exVat; expect(["التكلفة قبل الضريبة", "التكلفة (غير شاملة الضريبة)", "cost excl. VAT", "التكلفة", "التكلفة شاملة الضريبة", "cost incl. VAT"].map(f)).toEqual([true, true, true, false, false, false]); });
});

describe("money in another currency, and the time a count covers", () => {
  const noon = "Title,SKU,Selling Price (SAR),Cost (USD),Units sold (last 90 days),Live\nCharger,C1,49,2.10,540,Yes\nCase,C2,35,1.20,—,Yes\nHolder,C3,45,8.20,96,Yes\nEarbuds,C4,149,21.00,45,No";
  type Fx = Read & { fx: { cur: string; rate: number | null }[]; span: number | null; off: string[] };
  it("a cost in dollars is turned into riyals, and freight and customs are added to each piece", () => {
    const r = read(noon, { land: 1.5 }) as Fx; expect(r.fx.map(x => [x.cur, x.rate])).toEqual([["USD", 3.75]]); expect(r.span).toBe(3); expect(r.off).toEqual(["Earbuds"]);
    expect(r.items.map(i => i.cost)).toEqual([9.375, 6, 32.25]); expect(r.items.map(i => i.price)).toEqual([49, 35, 45]); expect(r.items[1].orders).toBeNull();
    const s = L.run(r.items, { ...base, pay: 0, payFixed: 0, ship: 9, pack: 0, ads: 0, ret: 0, retLoss: 0, comm: 10, feeInc: true, custom: true }, r.span!); expect(s.month).toBeCloseTo(25.725 * 180 - 0.75 * 32, 8);
  });
  it("a currency with no fixed rate is asked about, never guessed", () => {
    const t = "المنتج\tالسعر\tالتكلفة (يوان)\nأ\t50\t20"; expect(read(t).asks.map(a => a.key)).toEqual(["fx:CNY"]); expect(read(t, { "fx:CNY": 0.52 }).items[0].cost).toBeCloseTo(10.4, 8);
    expect(read("المنتج\tالسعر\tالتكلفة\nأ\t50\t$4\nب\t50\t15 ريال").items.map(i => i.cost)).toEqual([15, 15]); expect((read("المنتج\tالسعر (ر.س)\tالتكلفة\nأ\t50\t4") as Fx).fx).toEqual([]);
  });
  it("reads the time from the heading", () => {
    const f = (L as unknown as { spanOf: (h: string) => number | null }).spanOf;
    expect(["last 30 days", "آخر 90 يوم", "طلبات الشهر", "مبيعات آخر 3 أشهر", "Orders per year", "المباع في السنة", "Units sold", "عدد الطلبات", "Quarterly orders"].map(f)).toEqual([1, 3, 1, 3, 12, 12, null, null, 3]); expect(f("طلبات الأسبوع")).toBeCloseTo(84 / 365, 8);
  });
});
describe("two sellers' sheets the page had never seen (31 Dec, quality's set 5)", () => {
  const A = `item-name,seller-sku,price,your-cost-inc-vat,units-ordered-30d,return-rate\nKettle,KT,"SAR 129.00","SAR 69.00",88,4%\nAir Fryer,AF,"SAR 399.00","SAR 287.50",41,9%\nSpatula,SP,"SAR 29.00","SAR 6.90",310,1%`;
  it("a returned piece that is thrown away, a fifth of the commission kept, fees and delivery before VAT", () => {
    const r = read(A), T = [[129, 69, 88, 0.04], [399, 287.5, 41, 0.09], [29, 6.9, 310, 0.01]]; expect((r as { span?: number }).span).toBe(1);
    const want = T.reduce((s, [p, c, n, q]) => s + n * ((1 - q) * (p / 1.15 - c / 1.15 - 0.15 * p - 12) - q * (c / 1.15 + 12 + 0.2 * 0.15 * p)), 0);
    const got = L.run(r.items, { ...base, reg: true, comm: 15, pay: 0, payFixed: 0, ship: 12, pack: 0, ads: 0, ret: 0, retLoss: 0, custom: true, shipEx: true, gone: true, commLost: 0.2 }, 1); expect(got.month).toBeCloseTo(want, 6);
    for (const x of got.rows) { const at = L.run([{ ...r.items.find(i => i.name === x.name)!, price: x.breakEven! }], { ...base, reg: true, comm: 15, pay: 0, payFixed: 0, ship: 12, pack: 0, ads: 0, ret: 0, retLoss: 0, custom: true, shipEx: true, gone: true, commLost: 0.2 }, 1); expect(at.rows[0].perOrder).toBeCloseTo(0, 6); }
  });
  const C = "مبيعات متجري - ديسمبر,,,,,\nالمنتج,السعر,الخصم,التكلفة,عدد الطلبات,ملاحظات\nصندل,85,خصم 10%,22,70,\nفانيلا,45,,14,150,\nطقم,180,خصم 20 ريال,61,32,\nمخصصة,120,,48,18,تكلفة الشحن عليّ مضاعفة لأنها هشة\nالإجمالي,,,,270,";
  it("a discount in words, and a note that doubles one product's shipping", () => {
    expect(read(C).asks.map(a => a.key)).toEqual(["disc"]); const r = read(C, { disc: "before" }) as Read & { notes: { rule: object; on: boolean }[]; span: number }; expect(r.span).toBe(1); expect(r.items.map(i => i.price)).toEqual([76.5, 45, 160, 120]); expect(r.notes).toMatchObject([{ rule: { f: "ship", x: 2 }, on: true }]);
    const b = { ...base, comm: 0, pay: 2.5, payFixed: 0, ship: 18, pack: 5, ads: 0, ret: 0, retLoss: 0, feeInc: true }, sum = (sh: number) => 70 * (76.5 * 0.975 - 45) + 150 * (45 * 0.975 - 37) + 32 * (160 * 0.975 - 84) + 18 * (120 * 0.975 - 53 - sh);
    expect(L.run(r.items, b, 1).month).toBeCloseTo(sum(36), 6); expect(L.run(read(C, { disc: "before", "note:6": "off" }).items, b, 1).month).toBeCloseTo(sum(18), 6);
  });
  const X = L as unknown as { cutOf: (t: string) => object | null; noteOf: (t: string) => object | null; titleSpan: (t: string) => number | null };
  it.each([["خصم ١٠٪", { pct: 10 }], ["12.5%", { pct: 12.5 }], ["20 ر.س", { sar: 20 }], ["20", { bare: 20 }], ["0.1", { bare: 0.1 }], ["-", { none: true }], ["بدون", { none: true }], ["اشتر 2 خذ 1", null], ["20$", null]] as [string, object | null][])("discount «%s»", (t, want) => { expect(JSON.parse(JSON.stringify(X.cutOf(t)))).toEqual(want); });
  it.each([["الشحن 36", { f: "ship", v: 36 }], ["التوصيل + 7.5 ريال", { f: "ship", add: 7.5 }], ["double shipping", { f: "ship", x: 2 }], ["الشحن غير مضاعف", null], ["شحن مجاني فوق 200", null], ["الأكثر مبيعاً", null], ["تغليف هدية 12 ريال", { f: "pack", v: 12 }]] as [string, object | null][])("note «%s»", (t, want) => { expect(JSON.parse(JSON.stringify(X.noteOf(t)))).toEqual(want); });
  it("the month named over the table", () => { expect(["مبيعات متجري - ديسمبر", "Sales Oct - Dec 2026", "مبيعات 2026", "آخر 90 يوم"].map(t => X.titleSpan(t))).toEqual([1, 3, null, 3]); });
  it("a bare number in a discount column is asked about", () => { expect(read("المنتج,السعر,الخصم,التكلفة\nأ,100,20,40").asks.map(a => a.key)).toEqual(["cut?", "disc"]); expect(read("المنتج,السعر,الخصم,التكلفة\nأ,100,20,40", { "cut?": "sar", disc: "before" }).items[0].price).toBe(80); });
  type More = Read & { span?: number; priceEx?: boolean; unused: string[]; box?: { n: number } }; const m = (t: string, p = {}) => read(t, p) as More, asks = (t: string) => m(t).asks.map(a => a.key);
  it("a price before VAT is grossed up for a registered seller", () => { const r = m("Product,Price (excl. VAT),Cost,Orders\nA,100,46,10"); expect(r.priceEx).toBe(true); const x = L.run(r.items, { ...base, reg: true, priceVat: 1.15 }, 1).rows[0]; expect(x.price).toBeCloseTo(115, 9); expect(x.perOrder).toBeCloseTo(profit(115, 46, { ...base, reg: true }), 9); });
  it("the cost of all the pieces, of a dozen, of a carton", () => {
    const t = "Product,Price,Units sold,Total cost\nA,100,10,400"; expect(asks(t)).toEqual(["cost?"]); expect(m(t, { "cost?": "all" }).items[0].cost).toBe(40); expect(m(t, { "cost?": "one" }).items[0].cost).toBe(400);
    expect(m("المنتج,السعر,تكلفة الدرزن,الطلبات\nأ,10,48,10").items[0].cost).toBe(4); const c = "Product,Price,Carton cost,Orders\nA,10,48,10"; expect(asks(c)).toEqual(["box"]); expect(m(c, { box: 24 }).items[0].cost).toBe(2);
  });
  it("a column for each month is added up", () => { const t = "المنتج,السعر,التكلفة,أكتوبر,نوفمبر,ديسمبر\nأ,100,40,5,6,7\nب,50,20,1,,3"; expect(asks(t)).toEqual(["sales?"]); const r = m(t, { "sales?": "units" }); expect(r.items.map(i => i.orders)).toEqual([18, 4]); expect(r.span).toBe(3); });
  it("shipping the customer pays is no cost, and a second table's headings are no product", () => { const r = m("Product,Price,Cost,Shipping paid by customer,Orders\nA,100,40,25,10\nProduct,Price,Cost,Shipping paid by customer,Orders\nB,60,20,25,7"); expect(r.items.map(i => [i.name, i.ship])).toEqual([["A", undefined], ["B", undefined]]); expect(r.out).toEqual([]); expect(r.unused).toEqual(["Shipping paid by customer"]); });
  it("dirhams, Qatari riyals and dinars by their short signs", () => { const r = read("المنتج,السعر,التكلفة,الطلبات\nأ,100,20 د.إ,5\nب,100,20 ر.ق,5") as Read & { fx: { cur: string }[] }; expect(r.fx.map(x => x.cur)).toEqual(["AED", "QAR"]); expect(r.items.map(i => i.cost)).toEqual([20.422, 20.604]); expect(read("المنتج,السعر,التكلفة\nأ,100,2 دينار").asks.map(a => a.key)).toEqual(["fx:DIN"]); for (const [m, c] of [["درهم مغربي", "MAD"], ["ريال يمني", "YER"], ["دولار كندي", "CAD"], ["روبية هندية", "INR"], ["KD", "KWD"], ["د.ع", "DIN"], ["Rs", "RUP"]]) expect(read(`المنتج,السعر,التكلفة\nأ,100,20 ${m}`).asks.map(a => a.key), m).toEqual(["fx:" + c]); });
});

describe("profit lens list: a free gift, a dozen at the price of one, and more returns than sales", () => {
  type It = { name: string; price: number; cost: number | null; orders: number | null; free?: boolean; back?: number };
  type Rd = { items: It[]; offItems: It[]; off: string[]; out: { name: string }[]; span: number | null; units: { on: boolean }[] };
  type Rn = { month: number; losers: number; back: It[]; noCostMax: { name: string; max: number }[]; rows: { name: string; perOrder: number; month: number | null; state: string }[] };
  const rd = (t: string, p: Record<string, string> = {}) => L.read(L.cells(t), p) as unknown as Rd, rn = (r: Rd, I: object, m = 1) => L.run(r.items as never, I as never, m) as unknown as Rn;
  const own = { comm: 0, pay: 0, payFixed: 0, ship: 0, pack: 0, ads: 0, ret: 0, retLoss: 0, target: 20, reg: false, preset: null };
  it("«1.60 للحبة» beside a dozen is twelve of them, and can be undone", () => {
    const t = "المنتج,السعر,التكلفة,الطلبات هذا الأسبوع\nدزينة كوكيز,48,1.60 للحبة,35", r = rd(t); expect(r.items[0].cost).toBe(19.2); expect(r.span).toBeCloseTo(84 / 365, 9); expect(rd(t, { "unit:2": "whole" }).items[0].cost).toBe(1.6);
    expect(rd("product,price,cost\nHalf a dozen cookies,30,1.5 per piece").items[0].cost).toBe(9); expect(rd("المنتج,السعر,التكلفة\nكرواسون,9,1.60 للحبة").items).toHaveLength(0);
  });
  it.each(["مجاناً", "هدية", "free", "مفت"])("«%s» is a price of nothing: all its costs are a loss", w => {
    const r = rd(`المنتج,السعر,التكلفة,طلبات الشهر\nشمعة,${w},1.50,30\nكيك,50,20,10`), S = rn(r, { ...own, pack: 1.5 }); expect(r.items[0].free).toBe(true); expect(S.rows[0].name).toBe("شمعة"); expect(S.rows[0].month).toBeCloseTo(-90, 9); expect(S.losers).toBe(1); expect(S.month).toBeCloseTo(285 - 90, 9);
  });
  it("an empty price is still left out", () => { expect(rd("المنتج,السعر,التكلفة,طلبات الشهر\nشمعة,,1.50,30\nكيك,50,20,10").items).toHaveLength(1); });
  it("more returned than sold: the piece is worked out, the month is not", () => {
    const S = rn(rd("المنتج,السعر,التكلفة,الكمية المباعة (شهر)\nعباءة,245,132.5,38\nنقاب,29,26,-5"), { ...own, pack: 6 }); expect(S.rows[0].name).toBe("نقاب"); expect(S.rows[0].perOrder).toBeCloseTo(-3, 9); expect(S.rows[0].month).toBe(null); expect(S.losers).toBe(1); expect(S.back).toHaveLength(1); expect(S.month).toBeCloseTo(38 * 106.5, 9);
  });
  it("a paused product that sold is kept beside the total", () => {
    const t = "المنتج,السعر,التكلفة,المباع,الحالة\nأ,100,40,3,نشط\nب,320,190,7,موقوف", r = rd(t); expect(r.items).toHaveLength(1); expect(r.offItems.map(i => i.orders)).toEqual([7]); expect(rd(t, { off: "count" }).items).toHaveLength(2);
  });
  it("without a cost, the most it may cost before a loss is said", () => { const S = rn(rd("المنتج,السعر,التكلفة,طلبات الشهر\nقهوة,14,,160\nكيك,50,20,10"), { ...own, pack: 1.5 }); expect(S.noCostMax).toEqual([{ name: "قهوة", max: 12.5 }]); });
  it("cost as a share of the price, a day's orders, rough counts and words", () => {
    expect(rd("الصنف,السعر,نسبة التكلفة,الطلبات/يوم\nبرجر,28,35%,40\nبيتزا,45,40%,20").items.map(i => i.cost)).toEqual([9.8, 18]);
    const r = rd("Item,Retail,COGS,Units/week\nCandle set (4 pcs),120,18 each,14\nMug,45 SAR,17 SAR,~30\nLamp,199,95,6-8\nPen,5,1,none\nBook,40,20,sold out"); expect(r.items.map(i => [i.cost, i.orders])).toEqual([[72, 14], [17, 30], [95, 7], [1, 0], [20, null]]); expect(r.span).toBeCloseTo(84 / 365, 9);
    expect(rd("الصنف,السعر,التكلفة,الطلبات/يوم\nبرجر,28,9,40").span).toBeCloseTo(12 / 365, 9);
  });
  it("what the sales brought in gives the price; the weeks of a month are added", () => {
    const r = rd("المنتج;الإيراد;عدد القطع;التكلفة الإجمالية\nعود;12500;10;6000\nمسك;4500;50;2000", { "cost?": "all" }); expect(r.items.map(i => [i.price, i.cost, i.orders])).toEqual([[1250, 600, 10], [90, 40, 50]]);
    const w = rd("المنتج,السعر,التكلفة,أسبوع 1,أسبوع 2,أسبوع 3,أسبوع 4\nأ,100,40,5,6,7,4\nب,50,20,1,2,3,0"); expect(w.items.map(i => i.orders)).toEqual([22, 6]); expect(w.span).toBeCloseTo(336 / 365, 9);
  });
  it("a product to a line, in words", () => {
    const r = rd("عسل سدر: السعر 90، التكلفة 45، نبيع 20 بالشهر\nتمر سكري: السعر 60، التكلفة 30، نبيع 15 بالشهر"); expect(r.items.map(i => [i.name, i.price, i.cost, i.orders])).toEqual([["عسل سدر", 90, 45, 20], ["تمر سكري", 60, 30, 15]]); expect(r.span).toBe(1);
    expect(rd("المنتج,السعر,التكلفة\nأ,10,4\nب,20,9").items).toHaveLength(2);
  });
  it("sentences with a title over them, and in English", () => {
    const r = rd("عندي 3 منتجات:\n١- كيكة تمر سعرها ٨٥ ريال وتكلفني ٣٠ وأبيع منها ٢٥ في الشهر\n٢- معمول سعره ٧٠ تكلفته ٢٨ أبيع ٤٠ في الشهر\n٣- بسكويت، أبيعه بـ 25 ويكلفني 9، نبيع 60 في الشهر"); expect(r.items.map(i => [i.name, i.price, i.cost, i.orders])).toEqual([["كيكة تمر", 85, 30, 25], ["معمول", 70, 28, 40], ["بسكويت", 25, 9, 60]]);
    expect(rd("Honey: I sell for 90, costs me 45, about 20 a week\nDates: price 60, cost 30, sold 15 a week").items.map(i => [i.name, i.price, i.cost, i.orders])).toEqual([["Honey", 90, 45, 20], ["Dates", 60, 30, 15]]);
  });
  it("two selling prices are asked about; an average line is no product; a year is twelve months", () => {
    const t = "المنتج,السعر في الفرع,السعر في التطبيق,التكلفة,طلبات الشهر\nلاتيه,16,19,5,300"; expect((rd(t) as unknown as { asks: { key: string }[] }).asks.map(a => a.key)).toEqual(["price?"]); expect(rd(t, { "price?": "2" }).items[0].price).toBe(19);
    expect(rd("المنتج,السعر,التكلفة,المباع\nأ,100,60,10\nالمتوسط,75,40,15").items).toHaveLength(1); expect(rd("Product,Unit price,Unit cost,Units sold 2025\nDesk,850,520,140").span).toBe(12);
  });
});
