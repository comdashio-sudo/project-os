// Smart Compare (client/public/tools/smart-compare): the buyer's own list, whole packs, and the layouts that quality's fifth set and our own
// trials brought in (31 Dec 2026). Every figure here was worked out by hand.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Read = { name: string; qty: number; unit: string; price: number; total: number };
type Proof = { settled: boolean; needOrder: boolean; sum: number; unread: number[]; asks: number[]; shipInc: boolean; total: { n: number; basis: string } | null; lines: { raw: string; kind: string; proof?: string; settled?: boolean; read?: Read }[] };
type Need = { name: string; n: number | null; unit: string; d: string | null; q: number | null; box?: string | null };
type Group = { members: Record<string, number>; conf: Record<string, number>; nk?: number; ok?: boolean; out?: boolean; q?: number };
type Meta = { vatIncluded?: boolean; ship?: number | null; shipInc?: boolean; shipMin?: number | null };
type Offer = { s: number; item: Read; packs: number; over: number; cost: number; status: string };
type Res = { lines: { label: string; refQty: number; wantBy: string | null; pending?: boolean; offers: Offer[] }[]; sup: { totalInc: number; covered: number; shipLow: number | null }[]; single: { s: number; totalInc: number; complete: boolean } | null; practical: { used: number[]; totalInc: number; savingInc: number } | null };
type Engine = {
  proveQuote: (t: string, o?: object) => Proof; vatBasis: (p: Proof, said?: boolean) => { inc: boolean; src: string | null }; parseQuote: (t: string) => { meta: { vatIncluded?: boolean } };
  extrasOf: (p: Proof, sum: number) => { kind: string; amt: number; sure: boolean; min?: number }[]; currencyOf: (t: string) => { cur: string; rate: number | null } | null; noSign: (t: string) => string;
  parseNeeds: (t: string) => Need[]; align: (s: { items: Read[] }[], t?: number, n?: Need[]) => Group[]; matchScore: (a: string, b: string) => number; hardKinds: (o: Offer[]) => boolean; twinFor: (l: object, lines: object[]) => object | null;
  compare: (s: { name: string; items: Read[]; meta: Meta }[], g: Group[], o: object) => Res; insights: (r: Res, l: string) => { summary: string };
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
const items = (t: string) => E.proveQuote(t).lines.filter(l => l.settled && l.read).map(l => [l.read!.name, l.read!.qty, l.read!.price, l.read!.total]);
const supplier = (name: string, text: string) => {
  const cur = E.currencyOf(text), pv = E.proveQuote(cur ? E.noSign(text) : text), fx = cur?.rate || 1, ship = E.extrasOf(pv, pv.sum).find(x => x.kind === "ship");
  return { name, items: pv.lines.filter(l => l.settled && l.read).map(l => ({ ...l.read!, price: l.read!.price * fx, total: l.read!.total * fx })),
    meta: { vatIncluded: E.vatBasis(pv, E.parseQuote(text).meta.vatIncluded).inc, ship: ship ? ship.amt * fx : null, shipMin: ship?.min ?? null, shipInc: pv.shipInc } };
};
const buy = (need: string, ...texts: string[]) => {
  const needs = E.parseNeeds(need), sups = texts.map((t, i) => supplier("ABC"[i], t)), groups = E.align(sups, undefined, needs.length ? needs : undefined);
  groups.forEach(g => { g.ok = true; g.out = needs.length > 0 && g.nk === undefined; });
  return { res: E.compare(sups, groups, { needs: needs.length ? needs : null, overhead: 0, confirmedOnly: true }), groups, needs };
};

const P = "مؤسسة المثال للمنظفات - جدة\nعرض سعر رقم 4471\nالصنف | الكمية | سعر الوحدة | الإجمالي\nسائل جلي جالون 5 لتر | 6 | 32 | 192\nمناديل مطبخ (رزمة 6 لفات) | 2 | 27 | 54\nقفازات نايلون (علبة 100) | 5 | 14 | 70\nممسحة أرضيات | 4 | 22 | 88\nمسحوق غسيل كيس 5 كجم | 4 | 41 | 164\nالمجموع 568\nضريبة القيمة المضافة 15% 85.20\nالتوصيل 35\nالإجمالي شامل الضريبة 688.20";
const Q = "CleanCo Trading (online store)\nQuote Q-2290 — prices in USD\nDish soap 20 L jerrycan | 2 | $24.00 | $48.00\nKitchen paper roll | 12 | $1.10 | $13.20\nNitrile gloves box of 50 | 10 | $3.00 | $30.00\nDetergent powder 10 kg | 2 | $15.50 | $31.00\nShipping to Jeddah | | | $20.00\nTotal | | | $142.20";
const R = "شركة المثال التجارية\nعرض أسعار (الأسعار شاملة ضريبة القيمة المضافة)\n- سائل جلي 5 لتر × 6 = 207 ريال\n- مناديل مطبخ لفة × 12 = 69 ريال\n- قفازات علبة 100 × 5 = 92 ريال\n- مسحوق غسيل 20 كجم × 1 = 172.50 ريال\nالإجمالي: 540.50 ريال شامل الضريبة، التوصيل مجاني فوق 500 ريال";
const NEED = "30 لتر سائل جلي\n12 لفة مناديل مطبخ\n500 قفاز استعمال مرة واحدة\n4 مماسح أرضيات\n20 كجم مسحوق غسيل", NEED_EN = "30 litres of dish soap, 12 rolls of kitchen paper, 500 disposable gloves, 4 floor mops, 20 kg of detergent powder";

describe("smart compare: a restaurant's three quotes, in riyals, dollars and with the tax in", () => {
  it("delivery added after the tax is what is paid for it: 568 x 1.15 + 35 = 688.20", () => {
    const p = E.proveQuote(P); expect(p.settled).toBe(true); expect(p.shipInc).toBe(true); expect(E.vatBasis(p)).toMatchObject({ inc: false, src: "total" });
  });
  it("money written to the cent tells the count from the price, and a quote's number is not an item", () => {
    const p = E.proveQuote(E.noSign(Q)); expect(p.settled).toBe(true); expect(p.asks).toEqual([]); expect(p.unread).toEqual([]);
  });
  it("a count and a line total give the price: 207 for 6 is 34.50", () => {
    expect(items(R)).toEqual([["سائل جلي 5 لتر", 6, 34.5, 207], ["مناديل مطبخ لفة", 12, 5.75, 69], ["قفازات علبة 100", 5, 18.4, 92], ["مسحوق غسيل 20 كجم", 1, 172.5, 172.5]]);
    const p = E.proveQuote(R); expect(p.total?.n).toBe(540.5); expect(E.extrasOf(p, p.sum)).toMatchObject([{ kind: "ship", amt: 0, min: 500, sure: true }]);
  });
  it.each([["the list in Arabic", NEED], ["the list in English, on one line", NEED_EN]])("%s: every offer finds its line, packs are whole, and the totals are the hand-worked ones", (_, need) => {
    const { res } = buy(need, P, Q, R); expect(res.lines).toHaveLength(5);
    expect(res.sup.map(x => Math.round(x.totalInc * 100) / 100)).toEqual([688.2, 613.24, 540.5]); expect(res.sup.map(x => x.covered)).toEqual([5, 4, 4]);
    const soap = res.lines[0].offers; expect(soap.map(o => o.packs)).toEqual([6, 2, 6]); expect(soap[1].cost).toBeCloseTo(180, 6); expect(soap[1].over * 5).toBeCloseTo(10, 6);
    expect(res.single).toMatchObject({ s: 0, complete: true }); expect(res.practical?.used.slice().sort()).toEqual([0, 2]); expect(res.practical?.totalInc).toBeCloseTo(676.7, 2); expect(res.practical?.savingInc).toBeCloseTo(11.5, 2);
  });
  it("with no list the two materials wait for the buyer, and everything else is paired", () => {
    const { res } = buy("", P, Q, R); expect(res.lines).toHaveLength(6); const lone = res.lines.find(l => /Nitrile/.test(l.offers[0].item.name))!;
    expect(lone.offers).toHaveLength(1); expect(E.twinFor(lone, res.lines.filter(l => l !== lone))).not.toBeNull();
  });
  it("nylon and nitrile gloves are two materials, for the buyer to say", () => {
    const { res } = buy(NEED, P, Q, R); expect(E.hardKinds(res.lines[2].offers)).toBe(true);
  });
  it("the lowest amount is said beside the advice", () => { expect(E.insights(buy(NEED, P, Q, R).res, "ar").summary).toContain("676.70"); });
});

describe("smart compare: free delivery from a sum up", () => {
  const free = "شركة أ\nالصنف | الكمية | السعر | الإجمالي\nقلم أزرق | 10 | 2 | 20\nدفتر كبير | 10 | 60 | 600\nالمجموع 620\nالأسعار شاملة الضريبة\nتوصيل مجاني للطلبات فوق 500 ريال", other = "شركة ب\nالصنف | الكمية | السعر | الإجمالي\nقلم أزرق | 10 | 5 | 50\nدفتر كبير | 10 | 50 | 500\nالمجموع 550\nالأسعار شاملة الضريبة\nتوصيل مجاني";
  it("a part order under that sum is never advised as if its delivery were free", () => {
    const { res } = buy("", free, other); expect(res.practical?.used).toEqual([1]); expect(res.practical?.totalInc).toBeCloseTo(550, 6);
  });
  it("a small need says the delivery is not counted", () => { expect(buy("10 أقلام\n2 دفتر كبير", free, other).res.sup[0].shipLow).toBe(500); });
});

describe("smart compare: what the buyer needs", () => {
  it.each([["30 لتر سائل جلي", "سائل جلي", "l", 30], ["dish soap: 30 litres", "dish soap", "l", 30], ["500 disposable gloves", "disposable gloves", "pc", 500], ["2,000 paper cups 8 oz", "paper cups 8 oz", "pc", 2000], ["30 متر مكعب رمل", "رمل", "m3", 30], ["30 m3 sand", "sand", "m3", 30], ["5 م2 رخام", "رخام", "m2", 5], ["٢ درزن أكواب", "أكواب", "pc", 24], ["10 ton steel 12 mm", "steel 12 mm", "kg", 10000], ["30 reams of A4 80 gsm", "A4 80 gsm", "pc", 30], ["12 سطل ممسحة بعصارة", "سطل ممسحة بعصارة", "pc", 12]] as [string, string, string, number][])("%s", (t, name, d, q) => {
    expect(E.parseNeeds(t)).toMatchObject([{ name, d, q }]);
  });
  it("boxes stay boxes until the quotes say what one holds", () => expect(E.parseNeeds("10 علب شاي")).toMatchObject([{ n: 10, d: null, box: "علبه" }]));
  it("30 litres is not 40 because one supplier sells 20-litre cans; a loose 12.5 m3 is not 13", () => {
    const { res } = buy("12.5 m3 sand", "A\nItem | Qty | Price | Total\nSand | 12.5 | 40 | 500\nTotal 500\nPrices exclude VAT"); expect(res.lines[0].refQty).toBe(12.5); expect(res.lines[0].offers[0].cost).toBeCloseTo(500, 6);
  });
  it("what is not on the list is left out of the totals", () => {
    const { res, groups } = buy("10 أقلام", "شركة أ\nالصنف | الكمية | السعر | الإجمالي\nقلم أزرق | 10 | 2 | 20\nمكتب خشبي | 1 | 900 | 900\nالمجموع 920\nالأسعار شاملة الضريبة"); expect(groups.filter(g => g.out)).toHaveLength(1); expect(res.sup[0].totalInc).toBeCloseTo(20, 6);
  });
});

describe("smart compare: layouts", () => {
  it.each([
    ["Item: Yoga mat 6mm | Qty: 10 | Rate: 40 | Amount: 400\nItem: Treadmill | Qty: 2 | Rate: 3,700 | Amount: 7,400\nSubtotal 7,800", [["Yoga mat 6mm", 10, 40, 400], ["Treadmill", 2, 3700, 7400]]],
    ["500 كيس أسمنت مقاوم 50 كجم 17.25 8,625\n10 طن حديد 12 مم 2,650 26,500\nالإجمالي 35,125", [["أسمنت مقاوم 50 كجم", 500, 17.25, 8625], ["حديد 12 مم", 10, 2650, 26500]]],
    ["4  All purpose flour 25 kg  52.00  208.00\n1  Sugar 20 kg  70.00  70.00\nTotal 278.00", [["All purpose flour 25 kg", 4, 52, 208], ["Sugar 20 kg", 1, 70, 70]]],
    ["10 سجادة يوغا بسعر 42 = 420\n4 زوج دمبل 10 كيلو بسعر 165 = 660\nالاجمالي 1080", [["سجادة يوغا", 10, 42, 420], ["زوج دمبل 10 كيلو", 4, 165, 660]]],
    ["طحين 45 كجم | 3 | 88 | 264\nسكر 5 كيلو | 4 | 19.5 | 78\nالمجموع 342", [["طحين 45 كجم", 3, 88, 264], ["سكر 5 كيلو", 4, 19.5, 78]]],
  ] as [string, unknown[]][])("%s", (t, want) => { expect(items(t)).toEqual(want); expect(E.proveQuote(t).settled).toBe(true); });
  it("a size that doesn't multiply out before the × stays a question", () => expect(items("برغي 24 × 3 = 75\nالمجموع 75")).toEqual([]));
  it("counts and totals that divide evenly are asked which is which", () => expect(E.proveQuote("كرسي مكتب × 12 = 4200\nطاولة × 6 = 5400\nالمجموع 9600").needOrder).toBe(true));
  it.each([["Total SAR 1,000 + 15% VAT", false], ["المجموع 1,000\nضريبة القيمة المضافة 150", false], ["المجموع 1,000\nضريبة القيمة المضافة 130.43", true]])("%s says what the prices hold", (tail, inc) => {
    expect(E.vatBasis(E.proveQuote("Desk | 2 | 250.00 | 500.00\nChair | 5 | 100.00 | 500.00\n" + tail))).toMatchObject({ inc }); expect(E.vatBasis(E.proveQuote("Desk | 2 | 250.00 | 500.00\nChair | 5 | 100.00 | 500.00\n" + tail)).src).not.toBeNull();
  });
  it("«المبلغ المطلوب» is a total, not a line left unread", () => { const p = E.proveQuote("قلم | 2 | 5.50 | 11.00\nالمجموع 11.00\nالضريبة 1.65\nالشحن 20\nالمبلغ المطلوب 32.65"); expect(p.unread).toEqual([]); expect(p.asks).toEqual([]); expect(p.shipInc).toBe(true); });
});
