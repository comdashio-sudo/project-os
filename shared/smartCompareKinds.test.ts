// Smart Compare (client/public/tools/smart-compare), 31 Dec 2026, after three sets of quotes the maker had not written and some 800 made-up orders: one need is
// counted once. An item left alone on its card was taken as a need of its own in silence, so a laptop with another processor, or a printer named in
// English by one supplier, doubled the order and the tool said that nobody priced it all.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Offer = { s: number; item: { name: string; qty: number }; perRef: number; qtyRef: number; status: string; hint?: number };
type Line = { gi: number; offers: Offer[]; alts: object[]; refQty: number };
type Group = { members: Record<number, number>; alt?: Record<number, number>; conf: object; ask?: object };
type Twin = { line: Line; offer: Offer; other: boolean; even: boolean; cards?: Line[] } | null;
type Engine = {
  hardKinds: (o: Offer[]) => boolean; cardsFor: (l: Line, lines: Line[]) => { line: Line; off: object | null }[];
  otherSpec: (a: string, b: string) => boolean; variants: (names: string[]) => number[][] | null; kinds: (o: Offer[]) => number[][] | null; twinFor: (l: Line, lines: Line[]) => Twin;
  contents: (x: { name: string; unit?: string }) => { c: Record<string, number> }; matchScore: (a: string, b: string) => number;
  proveQuote: (t: string) => { settled: boolean; total: { n: number } | null; lines: { raw: string; kind: string; settled?: boolean }[]; unread: number[] };
  parseQuote: (t: string) => { meta: { upfront?: number; paymentDays?: number } };
  compare: (s: object[], g: Group[], o: object) => { lines: Line[]; sup: { totalInc: number }[] }; insights: (r: object, l: string) => { insights: { title: string; body: string }[] }; memo: (r: object, l: string) => string[];
  relink: (g: Group[], gi: number, s: number, i: number | null) => Group[]; park: (g: Group[], gi: number) => boolean; takeOver: (g: Group[], gi: number, zi: number) => boolean;
};
const context: Record<string, unknown> = {}; context.window = context;
const run = (file: string) => runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
context.module = { exports: {} }; run("client/public/tools/smart-compare/kit.js"); context.DK = (context.module as { exports: unknown }).exports; delete context.module;
run("client/public/tools/smart-compare/engine.js");
const E = context.SmartCompareEngine as Engine, plain = (x: unknown) => JSON.parse(JSON.stringify(x));
/** Each offer alone on a card of its own, one supplier each. */
const alone = (offers: [string, number, number][]) => {
  const sups = offers.map(([name, qty, price], i) => ({ name: "S" + i, meta: {}, items: [{ name, qty, price, unit: "" }] })), groups = offers.map((_, i) => ({ members: { [i]: 0 }, conf: {} }));
  return { sups, groups, lines: E.compare(sups, groups, {}).lines };
};
const twin = (a: [string, number, number], b: [string, number, number]) => { const { lines } = alone([a, b]), t = E.twinFor(lines[0], lines); return t && (t.other ? "other" : "same?"); };

describe("one need is counted once", () => {
  it.each([["لابتوب Core i5 رام 16", "لابتوب Core i7 رام 16"], ["شاشة 24 بوصة", '27" monitor'], ["ورق A4", "ورق A3"], ["كيبل Cat6", "Cat5e cable"], ["برغي M8", "برغي M10"], ["قفازات مقاس L", "Gloves size M"], ["SSD 512 جيجا", "SSD 256GB"], ["حذاء سلامة S3", "Safety shoes S1P"]])(
    "tells %s from %s", (a, b) => { expect(E.otherSpec(a, b)).toBe(true); expect(E.variants([a, b])).toHaveLength(2); });
  it.each([["Laptop i5 16GB 512GB SSD", "لابتوب آي 5 رام 16 جيجا SSD 512"], ["شاشة 24 بوصة", "شاشة 61 سم"], ["طابعة ليزر أبيض وأسود", "Mono laser printer"], ["دقيق 10 كجم", "دقيق 25 كجم"]])("keeps %s with %s", (a, b) => expect(E.otherSpec(a, b)).toBe(false));
  it("matches a mono printer whichever language names it", () => expect(E.matchScore("طابعة ليزر أبيض وأسود", "Mono laser printer")).toBeGreaterThan(0.8));
  it("asks about an item left alone that may be another card's, in another specification or in no word the two share", () => {
    expect(twin(["حذاء سلامة S3", 25, 135], ["Safety shoes S1P", 25, 98])).toBe("other");
    expect(twin(["سلة نفايات بدواسة 30 لتر", 14, 88], ["Pedal waste bin 60L", 14, 118])).toBe("other");
    expect(twin(["كفر 205/55R16", 16, 330], ["اطار 225/45R17", 16, 360])).toBe("other");
    expect(twin(["مصيدة حشرات ضوئية", 11, 64], ["UV insect killer lamp", 11, 70])).toBe("same?");
    expect(twin(["كرسي مكتب", 10, 300], ["طابعة ليزر", 2, 900])).toBeNull();
    expect(E.twinFor(...(l => [l[0], l] as const)(alone([["كوب ورقي", 4, 145], ["غطاء بلاستيك", 4, 95]]).lines))?.cards).toHaveLength(1); // asked, with «no, another item I need» among the answers
  });
  it("two Arabic names told apart are not one because an English name fits both", () => expect(plain(E.variants(["تمر سكري 3 كيلو", "Khalas dates 3kg", "تمر خلاص 3 كيلو", "Sukkari dates 3kg"]))).toEqual([[0, 3], [1, 2]]));
  it("an offer taken off a card is asked about, and goes beside it when it is not needed", () => {
    const g = E.relink([{ members: { 0: 0, 1: 0 }, conf: {} }], 0, 1, null); expect(g).toHaveLength(2); expect(plain(g[1].ask)).toEqual({ s: 0, i: 0 });
    expect(E.park(g, 1)).toBe(true); expect(plain(g.map(x => [x.members, x.alt]))).toEqual([[{ 0: 0 }, { 1: 0 }]]);
    const h: Group[] = [{ members: { 0: 0 }, conf: {} }, { members: { 1: 0, 2: 0 }, conf: {} }]; expect(E.takeOver(h, 0, 1)).toBe(true); expect(plain(h[0].alt)).toEqual({ 1: 0, 2: 0 }); expect(h).toHaveLength(1);
  });
});

describe("what a unit holds", () => {
  it.each([["ورق A4 80 جم كرتون 5 رزم", 5], ["A4 paper 80gsm ream", 1], ["ورق تصوير A4 رزمة", 1], ["ورق A4 كرتون 2500 ورقة", 5], ["A4 copy paper 500 sheets", 1]])("counts printing paper in reams: %s", (name, n) => expect(plain(E.contents({ name }).c)).toEqual({ pc: n }));
  it("still weighs vine leaves", () => expect(E.contents({ name: "ورق عنب 400 جم" }).c.kg).toBe(0.4));
  it.each([["UHT milk 1L x 12", "l", 12], ["حليب 12 × 1 لتر", "l", 12], ["عصير 24 x 200 مل", "l", 4.8]])("multiplies %s", (name, d, n) => expect(E.contents({ name }).c[d as string]).toBeCloseTo(n as number, 6));
  it("60 and 80 litres of the same quantity at a like price are two machines, 5 and 20 litres are a conversion", () => {
    const k = (a: [string, number, number], b: [string, number, number]) => E.kinds(alone([a, b]).lines.map(l => l.offers[0]));
    expect(k(["مكنسة صناعية 60 لتر", 2, 1250], ["مكنسة صناعية 80 لتر", 2, 1180])).toHaveLength(2); expect(k(["منظف أرضيات 5 لتر", 20, 28], ["منظف أرضيات 20 لتر", 5, 118])).toBeNull();
  });
  it("15 × 62 beside 180 × 5.25 is a case beside a bottle, shown for the buyer to confirm", () => {
    const { sups } = alone([["حليب طويل الأجل", 15, 62], ["حليب طويل الأجل", 180, 5.25]]), l = E.compare(sups, [{ members: { 0: 0, 1: 0 }, conf: {} }], {}).lines[0];
    expect(l.refQty).toBe(15); expect(l.offers[1]).toMatchObject({ status: "assumedPack", qtyRef: 15 }); expect(l.offers[1].hint).toBeCloseTo(1 / 12, 9);
  });
});

describe("two names in one language that share no word (quality's third set)", () => {
  const find = (a: [string, number, number], b: [string, number, number]) => { const { lines } = alone([a, b]); return E.twinFor(lines[0], lines); };
  it.each([["دلو تنظيف 10 لتر بعصارة", 12, 24, "سطل بلاستيك 10 لتر مع عصارة", 12, 28], ["شفاط غبار", 4, 400, "مكنسة كهربائية", 4, 380], ["Pail with wringer 10 L", 12, 24, "Mop bucket 10L", 12, 28], ["كماشة حديد", 22, 27, "زرادية", 22, 25]] as [string, number, number, string, number, number][])("«%s» is asked about beside the card it may belong to", (n, q, p, m, r, v) => expect(find([n, q, p], [m, r, v])?.cards).toHaveLength(1));
  it("another amount at another sum is not asked about", () => expect(find(["دلو تنظيف", 12, 24], ["لابتوب i5", 5, 2900])).toBeNull());
  it("the 20-litre pail beside the 10-litre bucket is a choice between two, not one item", () => expect(find(["دلو 20 لتر", 12, 30], ["سطل 10 لتر", 12, 28])).toMatchObject({ other: true }));
  it("the nearest card comes first", () => {
    const { lines } = alone([["دلو تنظيف 10 لتر", 12, 24], ["ممسحة قطن", 12, 60], ["سطل بعصارة 10 لتر", 12, 27]]); expect(E.cardsFor(lines[0], lines).map(x => x.line.offers[0].item.name)[0]).toBe("سطل بعصارة 10 لتر");
  });
  it("wording alone doesn't make two kinds, a stated difference does", () => {
    const h = (a: string, b: string) => E.hardKinds(alone([[a, 12, 20], [b, 12, 21]]).lines.map(l => l.offers[0]));
    expect(h("ممسحة أرضيات قطن مع عصا", "مساحة أرض قطنية بعصا")).toBe(false); expect(h("مناديل ورقية علبة 200 منديل", "مناديل وجه 200 منديل")).toBe(false);
    for (const [a, b] of [["قفازات نيتريل", "قفازات لاتكس"], ["Nitrile gloves", "Latex gloves"], ["سرير فحص ثابت", "سرير فحص كهربائي"], ["لابتوب i5", "لابتوب i7"], ["كرسي أسود", "كرسي أبيض"]]) expect(h(a, b)).toBe(true);
  });
});
describe("reading a quote", () => {
  it("«2,176» under whole prices that add to 2,176 is not asked about", () => expect(E.proveQuote("البند | الكمية | السعر | المجموع\nدلو | 12 | 24 | 288\nكرسي | 8 | 236 | 1888\nالإجمالي شامل الضريبة | 2,176\nرسوم التوصيل 75 ريال")).toMatchObject({ settled: true, total: { n: 2176 } }));
  it("«35.300» under rows that add to 35,300 is thirty-five thousand", () => expect(E.proveQuote("البند | العدد | السعر | المجموع\nلابتوب | 10 | 3,050 | 30,500\nشاشة | 10 | 480 | 4,800\nالمجموع | 35.300")).toMatchObject({ settled: true, total: { n: 35300 } }));
  it.each([["دريل شحن 18 فولت", 5, 410], ["بطاقات خصم مطبوعة", 500, 2], ["Net bag 5kg", 40, 3.5], ["Discount cards printed", 500, 2]])("goods whose name holds a word of charges stay goods: %s", (n, q, p) => {
    const r = E.proveQuote(`Item | Qty | Price | Total\n${n} | ${q} | ${p} | ${(q as number) * (p as number)}\nCup | 3 | 10 | 30\nSubtotal | ${(q as number) * (p as number) + 30}`); expect(r.settled).toBe(true); expect(r.lines.filter(l => l.settled)).toHaveLength(2); });
  it.each(["رسوم الشحن", "توصيل", "Delivery charge", "تكاليف النقل"])("a charge stays a charge: %s", n => { const r = E.proveQuote(`Item | Qty | Price | Total\nCup | 3 | 10 | 30\n${n} | 1 | 50 | 50\nTotal | 80`); expect(r.lines.filter(l => l.settled)).toHaveLength(1); });
  it("«50% advance, balance on delivery» is a payment term, «3% for paying in advance» is a discount", () => {
    expect(E.proveQuote("Item | Qty | Price | Total\nCup | 3 | 10 | 30\nTotal | 30\n50% advance, balance on delivery").unread).toHaveLength(0);
    expect(E.parseQuote("50% advance, balance on delivery").meta).toMatchObject({ upfront: 0.5, paymentDays: 0 }); expect(E.parseQuote("خصم 3% للدفع المقدم").meta.upfront).toBeUndefined();
  });
  it("says who quoted fewer, and gives every total with VAT", () => {
    const sups = [["A", 10, 520], ["B", 8, 480]].map(([name, qty, price]) => ({ name, meta: {}, items: [{ name: "شاشة 24 بوصة", unit: "", qty, price }] })), r = E.compare(sups, [{ members: { 0: 0, 1: 0 }, conf: {} }], {});
    expect(r.sup[1].totalInc).toBeCloseTo(5520, 6); for (const [L, w] of [["ar", "8 بدل 10"], ["en", "8 instead of 10"], ["ur", "10 کی جگہ 8"]]) { expect(E.insights(r, L).insights.map(i => i.body).join(" ")).toContain(w); expect(E.memo(r, L).join(" ")).toContain("5,520"); }
  });
});
