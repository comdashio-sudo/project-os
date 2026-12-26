// Smart Compare (client/public/tools/smart-compare): the critic's messy quotes on the live store, 2026-12-26. Each number belongs to its own
// word, every line with a figure the tool did not read is shown, and a line with no price is never an item worth 0.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Item = { name: string; qty: number; unit: string; price: number; total: number };
type Proof = { lines: { raw: string }[]; unread: number[] };
type Engine = {
  parseQuote: (text: string) => { meta: { deliveryDays?: number; paymentDays?: number; warrantyMonths?: number; vatIncluded?: boolean } };
  parseLine: (line: string) => Item | null; proveQuote: (text: string, opts?: object) => Proof; sample: (key: string, lang: string) => { text: string }[];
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
    expect(pv.unread.map(i => pv.lines[i].raw.replace(/\t/g, " ").trim())).toEqual(["2a  - same but 16 mm (optional, not in total) ton  2,400", "4 Interior emulsion white 18 L drum 40 TBC"]);
  });
  it("an item line that only says «total» at its end is not taken for the quote's total", () => {
    const pv = E.proveQuote("Rebar 12 mm - 5,000 kg - 2.38 SR/kg\nPaint white interior 18 ltr, 40 pails, 5,000 total\nExcl VAT. Delivery 10 days. Payment 45 days");
    expect(pv.unread.map(i => pv.lines[i].raw)).toEqual(["Paint white interior 18 ltr, 40 pails, 5,000 total"]);
  });
  it.each(["build", "food"])("the ready example %s has no line left unread, in every language", (key) => {
    for (const lang of ["ar", "en", "ur"]) for (const sp of E.sample(key, lang)) expect(E.proveQuote(sp.text).unread).toEqual([]);
  });
});
