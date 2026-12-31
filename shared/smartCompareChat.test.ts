// Smart Compare, 31 Dec 2026: quotes written as people write to each other (a chat, a price for one, a price corrected later), and deliveries
// and discounts that depend on how much is bought from the supplier.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Item = { name: string; unit?: string; qty: number; price: number; total: number };
type Said = { name: string; q: number | null; p: number | null; t: number | null; per: boolean; ok: boolean } | null;
type Proof = { settled: boolean; needOrder: boolean; needEach: number[]; corrAsk: number[]; asks: number[]; chat: { name: string; others: string[] } | null; lines: { kind: string; settled?: boolean; read?: Item }[] };
type Extra = { kind: string; pct: number | null; amt: number | null; min?: number | null; whole?: boolean; sure: boolean };
type Meta = { vatIncluded?: boolean; disc?: { pct?: number; amt?: number; min?: number } | null; ship?: number | null; shipMin?: number | null; shipWhole?: boolean };
type Plan = { totalEx: number; discEx: number; shipEx: number; used: number[] };
type Engine = {
  say: (t: string) => Said; proveQuote: (t: string, o?: object) => Proof; extrasOf: (pv: Proof, sum: number) => Extra[]; printedTotal: (l: string, q: number, p: number) => number | null;
  align: (s: { items: Item[] }[]) => object[]; compare: (s: { name: string; items: Item[]; meta: Meta }[], g: object[], o: { overhead: number }) => { practical: Plan; single: { s: number; totalEx: number; shipEx: number } };
};
const load = (): Engine => {
  const context: Record<string, unknown> = {};
  context.window = context;
  const run = (file: string) => runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
  context.module = { exports: {} }; run("client/public/tools/smart-compare/kit.js"); context.DK = (context.module as { exports: unknown }).exports; delete context.module;
  run("client/public/tools/smart-compare/engine.js");
  return context.SmartCompareEngine as Engine;
};
const E = load();
const items = (t: string, o?: object) => E.proveQuote(t, o).lines.filter(l => l.settled && l.read).map(l => [l.read!.name, l.read!.qty, l.read!.price]);

describe("smart compare: a line that says its figures in words", () => {
  it.each([
    ["القفازات 500 حبة الحبة بـ0.48", 500, 0.48], ["قفاز نيتريل 500 حبة ب 48 هللة للحبة", 500, 0.48], ["مناديل 12 لفة ب 9 ونص للفة", 12, 9.5],
    ["4 مماسح ارضيات الواحدة بـ 22", 4, 22], ["سعر الممسحة 22 للحبة والكمية 4", 4, 22], ["القفازات علبة 100 حبة، 5 علب، العلبة بـ 25 ريال", 5, 25],
    ["أبو كاس مناديل 6.90 للعلبة × 150", 150, 6.9], ["Rice 10 kg bag x 20, 45 SAR per bag", 20, 45], ["Paper towels 12 rolls, 9.50 per roll", 12, 9.5], ["سائل جلي 30 لتر اللتر بـ 3", 30, 3],
  ])("reads %s", (t, q, p) => { const s = E.say(t)!; expect([s.ok, s.per, s.q, s.p]).toEqual([true, true, q, p]); expect(items(t).map(x => x.slice(1))).toEqual([[q, p]]); });
  it("NEGATIVE: a pack's contents, two prices, or a price for another unit are not a quantity", () => {
    for (const t of ["علبة 100 حبة ب 25", "شاي 100 كيس العلبة بـ 12", "كرتون ماء 40 حبة 330 مل الكرتون ب 14", "طاولات 1.20 × 60 عدد 3 السعر 450"]) expect(items(t), t).toEqual([]);
  });
  it("a price that may be for one or for all is asked once for the quote", () => {
    const t = "مناديل 12 لفة ب 9\nمماسح 4 حبات ب 24", p = E.proveQuote(t);
    expect(p.needEach).toEqual([0, 1]); expect(items(t)).toEqual([]);
    expect(items(t, { each: "unit" })).toEqual([["مناديل", 12, 9], ["مماسح", 4, 24]]); expect(items(t, { each: "line" })).toEqual([["مناديل", 12, 0.75], ["مماسح", 4, 6]]);
  });
  it("a price written before the quantity is read as the price, in text and in cells", () => {
    expect(items("قفازات فينيل 6.90 للعلبة × 150 = 1,035\nمناديل 12 لفة × 9.00 = 108\nالإجمالي 1,143")).toEqual([["قفازات فينيل", 150, 6.9], ["مناديل", 12, 9]]);
    expect(E.proveQuote("سلك 6.90 × 150 = 1035\nمفتاح 12 حبة × 9.00 = 108\nالإجمالي 1143").needOrder).toBe(true);
  });
  it("only a figure that can be a line's total is taken for one", () => {
    expect(E.printedTotal("قفازات كرتون 5 علب، الحبة بـ 0.48، 100 حبة بالعلبة", 500, 0.48)).toBeNull();
    expect(E.printedTotal("قفازات 500 حبة 0.48 يعني 48 هللة", 500, 0.48)).toBeNull(); expect(E.printedTotal("قفازات 500 0.48 240", 500, 0.5)).toBe(240);
  });
});

describe("smart compare: a quote in a chat", () => {
  const chat = "12/29/26, 10:02 AM - خالد: السلام عليكم ابغى 500 قفاز و 4 مماسح\n12/29/26, 10:04 AM - ابو سعد: القفازات 500 حبة الحبة بـ0.48 والمماسح 4 حبات الواحدة بـ24\n12/29/26, 10:09 AM - ابو سعد: عفواً المماسح 22 بدل 24\n12/29/26, 10:12 AM - ابو سعد: الأسعار شاملة الضريبة";
  it("reads the supplier's messages, two items in one of them, and the corrected price", () => {
    const p = E.proveQuote(chat); expect(p.chat!.name).toBe("ابو سعد"); expect(p.chat!.others).toHaveLength(1);
    expect(items(chat)).toEqual([["القفازات", 500, 0.48], ["المماسح", 4, 22]]);
  });
  it("a total printed before the correction still proves the lines", () => {
    const p = E.proveQuote("أبو فهد: قفازات 500 حبة ب 0.48\nأبو فهد: مماسح 4 حبات ب 24\nأبو فهد: المجموع 336\nأبو فهد: تصحيح المماسح ب 22 مو 24"); expect(p.settled).toBe(true); expect(p.lines[1].read!.price).toBe(22);
  });
  it("NEGATIVE: a second price with no word of correction, or against another figure, waits for the buyer", () => {
    const a = "أبو فهد: مناديل 12 لفة اللفة بـ 9\nأبو فهد: مماسح 4 حبات الحبة بـ 24\nأبو فهد: المناديل 12 لفة اللفة بـ 8.5"; expect(E.proveQuote(a).corrAsk).toEqual([2]); expect(items(a)[0]).toEqual(["مناديل", 12, 9]);
    expect(items(a, { corr: { 2: true } })[0]).toEqual(["مناديل", 12, 8.5]);
    expect(E.proveQuote("أبو فهد: مناديل 12 لفة اللفة بـ 9\nأبو فهد: مماسح 4 حبات الحبة بـ 24\nأبو فهد: عفوا المماسح 22 بدل 26").corrAsk).toEqual([2]);
  });
  it("a price with no quantity takes the one the buyer asked for, from the chat or from their list, in whole packs", () => {
    const t = "10:02 ص 29/12/2026 - خالد: ابغى 500 قفاز و 4 مماسح و30 لتر سائل جلي\n10:04 ص 29/12/2026 - الندى: القفاز ب 0.48 للحبة\n10:05 ص 29/12/2026 - الندى: الممسحة ب 24 ريال للوحدة\n10:06 ص 29/12/2026 - الندى: سائل جلي 5 لتر ب 33 للحبة";
    expect(items(t).map(x => x.slice(1))).toEqual([[500, 0.48], [4, 24], [6, 33]]);
    expect(items("قفازات علبة 100 حبة ب 25 للعلبة", { needs: [{ name: "قفاز", raw: "", n: 500, unit: "", d: "pc", q: 500 }] })).toEqual([]);
  });
  it("NEGATIVE: an offer under a condition is not an item, and it stays in view", () => { const p = E.proveQuote("لو تاخذ اكثر من 100 حبة السعر 0.45\nقفازات 500 حبة 0.48 للحبة"); expect(p.asks).toEqual([0]); expect(p.lines[0].read).toBeUndefined(); });
  it("an English chat with a unit it has no name for, and a last price", () => {
    expect(items("28/12/2026, 4:20 pm - Gulf Safety: Hello, helmets 200 pcs 18.50 each\n28/12/2026, 4:20 pm - Gulf Safety: Harness 50 pcs - 95 SAR/pc\n28/12/2026, 4:21 pm - Gulf Safety: gloves 100 pairs @ 6.25 per pair\n28/12/2026, 4:25 pm - Gulf Safety: OK harness 89, last price")).toEqual([["helmets", 200, 18.5], ["Harness", 50, 89], ["gloves", 100, 6.25]]);
  });
  it("NEGATIVE: a table of labels is not a chat", () => { expect(E.proveQuote("السعر: 20\nالكمية: 5\nقفازات 5 × 20 = 100").chat).toBeNull(); });
});

describe("smart compare: a delivery or a discount that depends on the order", () => {
  const rule = (t: string) => E.extrasOf(E.proveQuote("قفازات 10 علبة × 20 = 200\n" + t), 200).map(x => [x.kind, x.pct, x.amt, x.min || null, !!x.whole, x.sure]);
  it.each([
    ["التوصيل 45 ريال للطلبات أقل من 500 ريال ومجاني فوقها", [["ship", null, 45, 500, false, true]]], ["Free delivery over SAR 1,000, otherwise SAR 60", [["ship", null, 60, 1000, false, true]]],
    ["التوصيل مجاني للطلبات فوق 500 ريال\nوأقل من ذلك رسوم التوصيل 45 ريال", [["ship", null, 45, 500, false, true]]], ["التوصيل 35 ريال ومجاني إذا وصلت الفاتورة 600", [["ship", null, 35, 600, false, true]]],
    ["التوصيل مجاني عند أخذ العرض كاملاً، وإذا أخذتم جزءاً منه فالتوصيل 60 ريال", [["ship", null, 60, null, true, true]]], ["Free delivery for the full order; partial orders SAR 60 delivery", [["ship", null, 60, null, true, true]]],
    ["خصم 5% إذا تجاوز الطلب 1,000 ريال والتوصيل 45 ريال", [["disc", 0.05, null, 1000, false, true], ["ship", null, 45, null, false, true]]], ["خصم 50 ريال للطلبات فوق 1000", [["disc", null, 50, 1000, false, true]]],
  ])("reads %s", (t, x) => { expect(JSON.parse(JSON.stringify(rule(t)))).toEqual(x); });
  it("NEGATIVE: paying in cash, a place, or a count of cartons is not an order's size", () => { for (const t of ["خصم 3% عند الدفع نقداً", "التوصيل 50 ريال خارج الرياض", "التوصيل مجاني فوق 10 كراتين"]) expect(rule(t).map(x => [x[3], x[5]]), t).toEqual([[null, false]]); });
  const it2 = (name: string, qty: number, price: number): Item => ({ name, unit: "حبة", qty, price, total: qty * price });
  const best = (sups: { name: string; items: Item[]; meta: Meta }[]) => E.compare(sups, E.align(sups).map(g => ({ ...g, ok: true })), { overhead: 0 });
  it("a split pays the delivery of the part it takes, and the cheaper split is found", () => {
    // A: 300 + 200, free as a whole, 60 for a part. B: 200 + 190, delivery 20. All from A = 500, all from B = 410, B + A's part = 200 + 200 + 60 + 20
    const r = best([{ name: "A", items: [it2("قفازات", 100, 3), it2("مناديل", 10, 20)], meta: { ship: 60, shipWhole: true } }, { name: "B", items: [it2("قفازات", 100, 2), it2("مناديل", 10, 23)], meta: { ship: 20 } }]);
    expect(r.practical.totalEx).toBeCloseTo(450, 6); expect(r.practical.used).toEqual([1]);
  });
  it("a fee under the free-delivery sum is charged, and a discount is given only to a part that reaches its sum", () => {
    const A = { name: "A", items: [it2("قفازات", 100, 4), it2("مناديل", 10, 20)], meta: { ship: 45, shipMin: 500 } }, B = { name: "B", items: [it2("قفازات", 100, 5), it2("مناديل", 10, 14)], meta: { ship: 0, disc: { pct: 0.05, min: 600 } } };
    const r = best([A, B]); // A whole 600 free; B whole 640 less 5% = 608; A's gloves 400 + 45 and B's towels 140 with no discount = 585
    expect(r.practical.totalEx).toBeCloseTo(585, 6); expect([r.practical.shipEx, r.practical.discEx]).toEqual([45, 0]);
  });
});
