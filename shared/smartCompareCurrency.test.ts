// A quote in another currency (31 Dec 2026): it was compared as if its figures were riyals, in silence. The currency is seen, a fixed rate is used only where
// there is one, anything else is asked, and the signs never break a figure.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
type Cur = { cur: string; rate: number | null; mixed: boolean } | null;
type Proof = { total: { n: number } | null; lines: { settled?: boolean; read?: { price: number; qty: number } }[] };
type Engine = { currencyOf: (t: string) => Cur; noSign: (t: string) => string; proveQuote: (t: string, o: object) => Proof };
const ctx: Record<string, unknown> = {}; ctx.window = ctx; const load = (f: string) => runInNewContext(readFileSync("client/public/tools/smart-compare/" + f, "utf8"), ctx, { filename: f });
ctx.module = { exports: {} }; load("kit.js"); ctx.DK = (ctx.module as { exports: unknown }).exports; delete ctx.module; load("engine.js");
const E = ctx.SmartCompareEngine as Engine, app = readFileSync("client/public/tools/smart-compare/app.js", "utf8"), of = (t: string) => JSON.parse(JSON.stringify(E.currencyOf(t))) as Cur;
describe("the currency of a quote", () => {
  it("is seen in words, codes and signs", () => {
    expect(of("Prices in USD\nChair | 10 | 92 | 920")).toEqual({ cur: "USD", rate: 3.75, mixed: false }); expect(of("كرسي | 10 | $92 | $920")).toMatchObject({ cur: "USD", mixed: false }); expect(of("الأسعار بالدولار الأمريكي")).toMatchObject({ cur: "USD", mixed: false });
    expect(of("الأسعار باليوان")).toMatchObject({ cur: "CNY", rate: null }); expect(of("Total EUR 1,200")).toMatchObject({ cur: "EUR", rate: null }); expect(of("السعر 40 درهم")).toMatchObject({ cur: "AED", rate: 1.0211 });
  });
  it("is not made up", () => { for (const t of ["كرسي | 10 | 320 | 3200\nالإجمالي 3,200 ريال", "USB cable 1 m | 5 | 20 | 100 SAR", "Contact us for details\nChair | 1 | 2 | 2", "دهان درجة أولى 18 لتر", ""]) expect(of(t), t).toBeNull(); });
  it("beside riyals it is asked about", () => { expect(of("Total USD 1,420 (SAR 5,325)")).toMatchObject({ cur: "USD", mixed: true }); expect(of("الإجمالي 1,420 دولار أي 5,325 ريال")).toMatchObject({ mixed: true }); });
  it("a sign before a figure never eats its first digits", () => {
    expect(E.noSign("Total | $1,420.00")).toBe("Total | 1,420.00"); expect(E.noSign("USD 92 each, 250 دولار")).toBe("92 each, 250");
    const p = E.proveQuote(E.noSign("Item | Qty | Price | Total\nChair | 10 | $92.00 | $920.00\nPrinter | 2 | $250.00 | $500.00\nTotal | $1,420.00"), {}); expect(p.total!.n).toBe(1420); expect(p.lines.filter(l => l.settled).map(l => l.read!.price)).toEqual([92, 250]);
  });
  it("the short signs of the Gulf, and a dinar or pound that does not say whose", () => {
    const code = (t: string) => { const c = E.currencyOf(t); return c && [c.cur, c.rate !== null]; };
    expect(["الإجمالي 920 د.إ", "3,200 ر.ق", "500 ر.ع", "12 د. ب", "75 د.ك.", "40 د.أ", "15 ج.م", "200 دينار", "90 جنيه"].map(code)).toEqual([["AED", true], ["QAR", true], ["OMR", true], ["BHD", true], ["KWD", false], ["JOD", false], ["EGP", false], ["DIN", false], ["PND", false]]);
    expect(["السعر 100 ر.س", "د. كمال 05", "إعداد د.بدر", "مكتب ر.عمر"].map(code)).toEqual([null, null, null, null]); expect(E.noSign("كرسي 4 حبة × 230 د.إ = 920 د.إ").replace(/\s+/g, " ").trim()).toBe("كرسي 4 حبة × 230 = 920");
  });
  it("another country's money of the same name is asked about, never taken at a neighbour's rate or as riyals", () => {
    const code = (t: string) => { const c = E.currencyOf(t); return c && [c.cur, c.rate]; };
    expect(["المبلغ 920 درهم مغربي", "الأسعار بالدرهم المغربي", "500 Moroccan dirhams", "920 د.م.", "الأسعار بالريال اليمني", "50 دولار كندي", "A$ 20", "500 روبية هندية", "20 د.ت"].map(code)).toEqual([["MAD", null], ["MAD", null], ["MAD", null], ["MAD", null], ["YER", null], ["CAD", null], ["AUD", null], ["INR", null], ["DIN", null]]);
    expect(["الأسعار بالريال القطري", "200 ريالاً عمانياً", "500 dirhams", "920 درهماً إماراتياً", "الأسعار بالدينار البحريني"].map(code)).toEqual([["QAR", 1.0302], ["OMR", 9.7529], ["AED", 1.0211], ["AED", 1.0211], ["BHD", 9.9734]]);
    expect(["د.م. سامي", "CAD drawings 2 sets", "RS485 cable", "DIN 912 bolt M8", "الأسعار بالريال السعودي"].map(code)).toEqual([null, null, null, null, null]); expect(code("USB type C $40")).toEqual(["USD", 3.75]);
    expect(["920 درهم مغربي", "90 ريال يمني", "C$40", "40 US dollars"].map(t => E.noSign(t).trim())).toEqual(["920", "90", "40", "40"]);
    for (const c of ["MAD", "YER", "IRR", "CAD", "AUD", "SGD", "HKD", "INR", "PKR", "RUP", "CHF", "JPY"]) expect(app.split(` ${c}: '`), c).toHaveLength(4);
  });
  it("short signs in Latin letters, and a sign that may be somebody's initials", () => {
    const code = (t: string) => { const c = E.currencyOf(t); return c && [c.cur, c.rate, c.mixed]; };
    expect(["Price: 45 KD", "50 BD", "Total QR 1,200", "Item 10 92 920 Rs", "Unit Price (RO)", "12.500 RO", "السعر (د.إ)", "سعر الوحدة د.إ"].map(code)).toEqual([["KWD", null, false], ["BHD", 9.9734, false], ["QAR", 1.0302, false], ["RUP", null, false], ["OMR", 9.7529, false], ["OMR", 9.7529, false], ["AED", 1.0211, false], ["AED", 1.0211, false]]);
    expect(["مندوب المبيعات: ر.ع. عبدالله\nكرسي 10 92 920", "إعداد: د.أ محمد", "RO 7 stage filter 5 200 1000", "QR code scanner 5 200 1000", "D.K-200 lamp 5 20 100", "جامعة ج.م.ع 2026"].map(code)).toEqual([null, null, null, null, null, null]);
    expect(code("ك. ر.ع 5 حبات")).toEqual(["OMR", 9.7529, true]); expect(["45 KD", "Rs. 500", "BD 50", "12.500 RO"].map(t => E.noSign(t).trim())).toEqual(["45", "500", "50", "12.500"]);
  });
  it("a sign after the figure stays in its own cell", () => { for (const c of ["د.إ", "$", "AED", "ر.ق"]) { const p = E.proveQuote(E.noSign(`الصنف \t الكمية \t السعر \t الإجمالي\nكرسي \t 10 \t 300 ${c} \t 3,000 ${c}\nالمجموع \t 3,000.00 ${c}`), {}); expect(p.lines.filter(l => l.settled).map(l => l.read!.price), c).toEqual([300]); } });
  it("everything compared goes through the conversion, and a quote with no answer holds the recommendation", () => {
    expect(app).toContain("st.sups.map(inRiyals)"); expect(app).not.toMatch(/E\.compare\(st\.sups/); expect(app).toContain("if (!fxOf(s) && s.items.length) out.push(F('holdFx', nm))");
  });
});
