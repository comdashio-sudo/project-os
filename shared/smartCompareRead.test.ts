// Smart Compare (client/public/tools/smart-compare): the critic's messy quotes on the live store, 2026-12-26. Each number belongs to its own
// word, every line with a figure the tool did not read is shown, and a line with no price is never an item worth 0.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Item = { name: string; qty: number; unit: string; price: number; total: number };
type Read = { name: string; qty: number; price: number; total: number };
type Proof = { lines: { raw: string; proof?: string; settled?: boolean; read?: Read }[]; unread: number[]; priceless: number[]; asks: number[] };
type Engine = {
  parseQuote: (text: string) => { meta: { deliveryDays?: number; paymentDays?: number; warrantyMonths?: number; vatIncluded?: boolean } };
  parseLine: (line: string) => Item | null; labelLine: (line: string) => Item | null; figures: (line: string) => { n: number; inBrackets: boolean }[]; printedTotal: (line: string, q: number, p: number) => number | null; proveQuote: (text: string, opts?: object) => Proof; sample: (key: string, lang: string) => { name: string; text: string }[];
  SAMPLES: Record<string, { overhead: number }>; align: (sups: { items: Read[] }[]) => object[];
  compare: (sups: { items: Read[] }[], groups: object[], o: { overhead: number }) => { single: { s: number; totalInc: number } | null; practical: { totalInc: number } | null };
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
const terms = (line: string) => E.parseQuote("Cement 50kg 100 bags x 18 = 1,800\n" + line).meta;

describe("smart compare: each term takes its own number", () => {
  it.each([
    ["Delivery in 5 days, payment after 30 days", 5, 30], ["التوريد خلال 5 أيام والدفع بعد 30 يوماً", 5, 30],
    ["Excl VAT. Delivery 10 days. Payment 45 days", 10, 45], ["Prices exclude VAT. Delivery 5 working days. Payment 30 days. Valid 15 days.", 5, 30],
    ["delivery 7 days, payment cash, offer valid till 30/12/2026", 7, 0], ["الدفع نقداً عند الاستلام والتوصيل خلال يومين", 2, 0],
    ["Payment 30 days and delivery 3 days", 3, 30], ["الدفع بعد شهرين والتوريد خلال 3 أيام", 3, 60], ["التسليم خلال أسبوعين، الدفع آجل 60 يوم، ضمان سنة", 14, 60],
    ["ڈیلیوری 7 دن میں، ادائیگی 30 دن ادھار", 7, 30],
  ])("«%s»: delivery %i, payment %i", (line, del, pay) => {
    const m = terms(line);
    expect(m.deliveryDays).toBe(del); expect(m.paymentDays).toBe(pay);
  });
  it("NEGATIVE: the payment never takes the delivery's days", () => {
    for (const line of ["Delivery 5 days, payment 30 days", "التوريد 5 أيام، والدفع 30 يوماً", "delivery 5 days. payment after 30 days"]) expect(terms(line).paymentDays).not.toBe(5);
  });
});

describe("smart compare: a price per unit, per thousand or as a line total is read with its own word", () => {
  it.each([
    ["OPC cement 50kg bags: 10 ton, 320 per ton", 10, 320], ["Rebar 12 mm - 5,000 kg - 2.38 SR/kg", 5000, 2.38], ["12mm rebar 5 tons 2,760/ton", 5, 2760],
    ["Cable 2.5 mm2, 3000 m, 0.97/m", 3000, 0.97], ["Hollow blocks 20 cm: 3000 pcs, SR 1950 per thousand", 3000, 1.95], ["Paint white interior 18 ltr, 40 pails, 5,000 total", 40, 125],
    ["اسمنت 50 كيلو: 100 كيس، 18 ريال للكيس", 100, 18], ["حديد 12 مم 2 طن 2,600 ريال للطن", 2, 2600], ["بلوك 20 سم 3000 حبة 1950 للألف", 3000, 1.95], ["دهان 18 لتر 40 جالون 5,000 اجمالي", 40, 125],
    ["cable 2.5mm 30 rolls (100 mtr) 109.25", 30, 109.25], ["سلك 4 مم (لفة 100 م) 12 لفة 279", 12, 279],
  ])("«%s» = %f × %f", (line, qty, price) => {
    const it = E.parseLine(line);
    expect(it && [it.qty, Math.round(it.price * 1e6) / 1e6]).toEqual([qty, price]);
  });
  it("NEGATIVE: a figure in brackets is never the quantity, and a price per another unit is not guessed", () => {
    expect(E.parseLine("cable 2.5mm 30 rolls (100 mtr) 109.25")!.qty).toBe(30);
    expect(E.parseLine("Rebar 12mm 2 ton 2.6 per kg")).toBeNull();
    expect(E.parseLine("رمل ناعم 15 م3، 95 للمتر")).toBeNull();
  });
});

describe("smart compare: nothing drops out of a quote unseen", () => {
  const GULF = "S.No\tDescription\tUnit\tQty\tUnit Price (SAR)\tAmount\n1\tOPC Cement, 50 kg\tbag\t200\t15.50\t3,100.00\n2a\t - same but 16 mm (optional, not in total)\tton\t\t2,400\t\n4\tInterior emulsion white 18 L\tdrum\t40\tTBC\t\n\tDelivery to site\tls\t1\t350\t350.00\n\tSub total\t\t\t\t3,450.00\n\tVAT 15%\t\t\t\t517.50\n\tGrand Total\t\t\t\t3,967.50\n\tPrices exclude VAT. Delivery 5 working days. Payment 30 days.";
  it("lines with a figure that are not items, totals, VAT, delivery or terms are listed as not read", () => {
    const pv = E.proveQuote(GULF);
    expect(pv.unread.map(i => pv.lines[i].raw.replace(/\t/g, " ").trim())).toEqual(["2a  - same but 16 mm (optional, not in total) ton  2,400"]);
    // an item priced later is listed as having no price, never dropped (quality 2026-12-26)
    expect(pv.priceless.map(i => pv.lines[i].raw.replace(/\t/g, " ").trim())).toEqual(["4 Interior emulsion white 18 L drum 40 TBC"]);
  });
  it("an item line that only says «total» at its end is not taken for the quote's total", () => {
    const pv = E.proveQuote("Rebar 12 mm - 5,000 kg - 2.38 SR/kg\nPaint white interior 18 ltr, 40 pails, 5,000 total\nExcl VAT. Delivery 10 days. Payment 45 days");
    expect(pv.unread.map(i => pv.lines[i].raw)).toEqual(["Paint white interior 18 ltr, 40 pails, 5,000 total"]);
  });
  it.each(["build", "food"])("the ready example %s has no line left unread, in every language", (key) => {
    for (const lang of ["ar", "en", "ur"]) for (const sp of E.sample(key, lang)) expect(E.proveQuote(sp.text).unread).toEqual([]);
  });
  // live store 2026-12-28: a sample supplier with no line totals left the ready example with no result at all, and nothing here noticed
  it.each([["build", [15, 15, 14], 1, 48861.8, 44991.35], ["food", [12, 12, 9], 1, 10249.4, 9832.85]] as const)("the ready example %s is read whole by its own figures and ends in a recommendation, in every language", (key, counts, best, single, split) => {
    for (const lang of ["ar", "en", "ur"]) {
      const sups = E.sample(key, lang).map(sp => {
        const pv = E.proveQuote(sp.text, { style: "dot" }), own = new Set(E.parseQuote(sp.text).items.map(it => it.name)); // what the page reads by itself, and the items it lists
        expect(pv.asks.filter(i => own.has(E.parseLine(pv.lines[i].raw)?.name ?? "")).map(i => pv.lines[i].raw), `${key} ${lang}`).toEqual([]);
        return { ...sp, items: pv.lines.filter(l => l.settled).map(l => l.read!) };
      });
      expect(sups.map(s => s.items.length)).toEqual(counts);
      const groups = E.align(sups.map(s => ({ items: s.items }))).map(g => ({ ...g, ok: true })), r = E.compare(sups, groups, { overhead: E.SAMPLES[key].overhead });
      expect(r.single?.s, `${key} ${lang}`).toBe(best);
      // the two figures the page shows, worked out by hand from the quotes: one supplier for everything, and the split over two
      expect(Math.round(r.single!.totalInc * 100) / 100).toBeCloseTo(single, 1); expect(Math.round(r.practical!.totalInc * 100) / 100).toBeCloseTo(split, 1);
    }
  });
});

describe("smart compare: a line proves itself by its own figures, or the buyer gives them (quality and coordinator 2026-12-26)", () => {
  it.each([
    ["أسمنت مقاوم الكمية 12 كيس سعر الوحدة 210 الإجمالي 2,520", 12, 210, 2520],
    ["حديد الكمية: 4 طن، السعر: 2,950 ريال، المجموع: 11,800", 4, 2950, 11800],
    ["Cement qty 12 @ 210 each = 2,520", 12, 210, 2520],
    ["Rebar 16mm unit price 2,950 qty 4 total 11,800", 4, 2950, 11800],
    ["OPC cement 12 bags, unit price 210 and total 2,520", 12, 210, 2520],
    ["كابل 2.5 مم 30 لفة، سعر الوحدة 109.25 والإجمالي 3,277.50", 30, 109.25, 3277.5],
    ["Tiles 60x60 40 boxes at 2,992.50 each, total 119,700", 40, 2992.5, 119700],
  ])("a line naming quantity, price and total in words, whose arithmetic holds, is read: %s", (line, q, p, t) => {
    const r = E.labelLine(line) as { qty: number; price: number; total: number };
    expect([r.qty, r.price, r.total]).toEqual([q, p, t]);
    const pv = E.proveQuote(line + "\nExcl VAT");
    expect(pv.lines[0].proof).toBe("line"); expect(pv.unread).toEqual([]);
  });
  it.each(["Paint qty 10 @ 50 each = 600", "بلاط الكمية 10 سعر الوحدة 50 الإجمالي 600", "Cement unit price 210 and total 2,520", "Paint 40 pails, total 5,000", "Tiles 40 boxes at 2,992.50 each"])("NEGATIVE: %s is not read: its figures do not prove it", (line) => {
    expect(E.labelLine(line)).toBeNull();
    expect(E.proveQuote(line).lines[0].proof).toBeFalsy();
  });
  it("a thousands comma is one figure, never two", () => {
    expect(E.figures("Rebar 4 ton @ 2,520 = 10,080").map(f => f.n)).toEqual([4, 2520, 10080]);
    expect(E.figures("بلاط (60×60) ٤ ٢٬٥٢٠").map(f => [f.n, f.inBrackets])).toEqual([[60, true], [60, true], [4, false], [2520, false]]);
  });
  it.each<[string, number, number, number | null]>([
    ["Pipe 10 pcs 25 = 250", 10, 25, 250],
    ["Valve 2 inch 3 pcs 50 150", 3, 50, 150],
    ["Pipe 4 inch 10 pcs 25", 10, 25, null],
    ["Cement 50 bags 10,000", 50, 200, null],
    ["أسمنت 50 كيس الإجمالي 10,000", 50, 200, 10000],
    ["Paint white interior 18 ltr, 40 pails, 5,000 total", 40, 5000, 5000],
    ["دهان 40 سطل 5,000 الإجمالي", 40, 125, 5000],
  ])("the total a line prints: %s", (line, q, p, t) => expect(E.printedTotal(line, q, p)).toBe(t));
  it.each(["Valve 2 inch - price on request", "بلاط 60×60 السعر عند الطلب", "Gypsum board 12mm - POA", "دهان خارجي يحدد لاحقاً"])("NEGATIVE: %s is listed with no price, never dropped", (line) => {
    const pv = E.proveQuote("Cement 10 bags 20 200\n" + line + "\nTotal 200");
    expect(pv.priceless).toEqual([1]); expect(pv.asks).not.toContain(1); expect(pv.unread).not.toContain(1);
  });
});
