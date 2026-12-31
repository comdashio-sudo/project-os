// Smart Compare: whether a quote's prices hold VAT, from what quotes really print. A wrong reading moves a supplier by 15%, so what is not said is asked.
// Found on 31 Dec 2026: «المجموع 1,192» then «الإجمالي شامل الضريبة 1,370.80» was read as prices that include VAT, and «incl. 15% VAT» was asked about.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Engine = { parseQuote: (text: string) => { meta: { vatIncluded?: boolean } }; proveQuote: (text: string, opts: object) => object; vatBasis: (proof: object, said?: boolean) => { inc: boolean; src: string | null; clash?: boolean } };
const context: Record<string, unknown> = {}; context.window = context;
const run = (file: string) => runInNewContext(readFileSync(`client/public/tools/smart-compare/${file}`, "utf8"), context, { filename: file });
context.module = { exports: {} }; run("kit.js"); context.DK = (context.module as { exports: unknown }).exports; delete context.module; run("engine.js");
const E = context.SmartCompareEngine as Engine;
// the rows add to 1,192 on the quote's own basis
const ROWS = "Item | Qty | Price | Total\nWater carton | 20 | 17 | 340\nCoffee 1kg | 6 | 92 | 552\nCups box | 40 | 7.5 | 300\n";
const basis = (words: string) => { const text = ROWS + words, b = E.vatBasis(E.proveQuote(text, { style: "dot" }), E.parseQuote(text).meta.vatIncluded); return b.src === null ? "ask" : b.inc ? "inc" : "exc"; };

describe("the words a quote uses for VAT", () => {
  it.each([
  ["Grand total incl. 15% VAT | 1,192", "inc"],
  ["Grand Total (incl. VAT 15%) | 1,192", "inc"],
  ["Total including VAT 15% | 1,192.00", "inc"],
  ["Total inclusive of 15% VAT | SAR 1,192", "inc"],
  ["Total with 15% VAT 1,192", "inc"],
  ["TOTAL (VAT INCLUDED) 1,192", "inc"],
  ["Total (15% VAT included) | 1,192", "inc"],
  ["Total after VAT | 1,192", "inc"],
  ["Amount due incl. VAT: 1,192 SAR", "inc"],
  ["Net payable including 15% VAT | 1,192", "inc"],
  ["Total\t\t\t1,192\nPrices include 15% VAT", "inc"],
  ["Total | 1,192\nAll prices are inclusive of VAT at 15%", "inc"],
  ["Total | 1,192\nVAT inclusive prices", "inc"],
  ["Total | 1,192\nVAT is included in the above prices", "inc"],
  ["Total | 1,192\nAbove rates include 15% value added tax", "inc"],
  ["الإجمالي شامل ضريبة 15% | 1,192", "inc"],
  ["المجموع شامل الضريبة 15% | 1,192", "inc"],
  ["الإجمالي شامل 15% ضريبة القيمة المضافة | 1,192", "inc"],
  ["الإجمالي مع الضريبة ١٥٪ | ١٬١٩٢", "inc"],
  ["المجموع بعد إضافة ضريبة 15% | 1,192", "inc"],
  ["الإجمالي (شامل القيمة المضافة) | 1,192", "inc"],
  ["الإجمالي شامل VAT | 1,192", "inc"],
  ["المبلغ الإجمالي متضمناً ضريبة القيمة المضافة 15% | 1,192", "inc"],
  ["المجموع | 1,192\nالأسعار شاملة ضريبة القيمة المضافة 15%", "inc"],
  ["المجموع | 1,192\nالأسعار تشمل ١٥٪ ضريبة", "inc"],
  ["المجموع | 1,192\nجميع الأسعار أعلاه شاملة للضريبة", "inc"],
  ["المجموع | 1,192\nالسعر شامل القيمة المضافة", "inc"],
  ["المجموع | 1,192\nالضريبة مشمولة في الأسعار", "inc"],
  ["المجموع | 1,192\nالأسعار متضمنة الضريبة", "inc"],
  ["الصافي شامل الضريبة 1,192 ريال", "inc"],
  ["المجموع الكلي شامل ١٥٪ | 1,192", "inc"],
  ["کل رقم 15% VAT سمیت | 1,192", "inc"],
  ["Total excl. 15% VAT | 1,192", "exc"],
  ["Total before VAT (15%) | 1,192", "exc"],
  ["Subtotal (excluding 15% VAT) | 1,192", "exc"],
  ["Total | 1,192\nPrices exclude 15% VAT", "exc"],
  ["Total | 1,192\nVAT 15% extra", "exc"],
  ["Total | 1,192\n+ 15% VAT", "exc"],
  ["Total | 1,192\nVAT will be added at 15%", "exc"],
  ["Total | 1,192\nVAT not included", "exc"],
  ["Total | 1,192\nVAT 15% | 178.80\nGrand total | 1,370.80", "exc"],
  ["Total | 1,192\nGrand total incl. 15% VAT | 1,370.80", "exc"],
  ["Total 1,192\nPrices are net of VAT", "exc"],
  ["Total | 1,192\nVAT as applicable will be charged extra", "exc"],
  ["المجموع قبل الضريبة 15% | 1,192", "exc"],
  ["الإجمالي غير شامل ضريبة 15% | 1,192", "exc"],
  ["المجموع | 1,192\nيضاف 15% ضريبة", "exc"],
  ["المجموع | 1,192\n+ ضريبة القيمة المضافة 15%", "exc"],
  ["المجموع | 1,192\nالأسعار لا تشمل ضريبة القيمة المضافة", "exc"],
  ["المجموع | 1,192\nالأسعار غير خاضعة للضريبة بعد، وتضاف 15%", "ask"],
  ["المجموع | 1,192\nالضريبة 15% | 178.80\nالإجمالي | 1,370.80", "exc"],
  ["المجموع | 1,192\nالإجمالي شامل ضريبة 15% | 1,370.80", "exc"],
  ["المجموع | 1,192\nبدون ضريبة", "exc"],
  ["المجموع | 1,192\nالضريبة على المشتري", "exc"],
  ["المجموع | 1,192\nتحتسب الضريبة عند الفاتورة", "exc"],
  ["المجموع | 1,192\nالأسعار بدون القيمة المضافة", "exc"],
  ["المجموع | 1,192\nالضريبة غير مشمولة", "exc"],
  ["Total | 1,192", "ask"],
  ["المجموع | 1,192", "ask"],
  ["المجموع | 1,192\nالرقم الضريبي: 300000000000003", "ask"],
  ["Total | 1,192\nVAT No. 300000000000003", "ask"],
  ["Total | 1,192\nVAT reg. certificate attached", "ask"],
  ["المجموع | 1,192\nفاتورة ضريبية عند التسليم", "ask"],
  ["Subtotal | 1,192\nVAT 15% | 178.80\nGrand total incl. VAT | 1,370.80", "exc"],
  ["المجموع | 1,192\nضريبة القيمة المضافة 15% | 178.80\nالإجمالي شامل الضريبة | 1,370.80", "exc"],
  ["المجموع قبل الضريبة | 1,192\nالإجمالي بعد الضريبة | 1,370.80", "exc"],
  ["الإجمالي شامل ضريبة 15% | 1,370.80", "exc"],
  ["Total 1,192\nTotal with VAT 1,370.80", "exc"],
  ["Total amount incl. VAT | 1,370.80\nTotal amount excl. VAT | 1,192", "exc"],
  ["Total | 1,192\nDelivery | 50\nGrand total incl. 15% VAT | 1,428.30", "exc"],
  ["Total incl. VAT | 1,192\nVAT amount included | 155.48", "inc"],
  ["الإجمالي شامل الضريبة | 1,192\nمنها ضريبة 15% | 155.48", "inc"],
  ["المجموع قبل الضريبة | 1,036.52\nالضريبة 15% | 155.48\nالإجمالي شامل الضريبة | 1,192", "inc"],
  ])("%j", (words, want) => { expect(basis(words)).toBe(want); });
});
describe("an answer the buyer gives is taken at once", () => {
  it("the answer is stored before the page is worked out again, so nothing waits for it", () => { const app = readFileSync("client/public/tools/smart-compare/app.js", "utf8"), at = app.indexOf("function setVat("); const body = app.slice(at, app.indexOf("\n", at)); expect(body.indexOf("s.vatSrc = 'buyer'")).toBeGreaterThan(0); expect(body.indexOf("s.vatSrc = 'buyer'")).toBeLessThan(body.indexOf(" draw();")); });
});

// quality's notes on 2026-12-31n: safe, but asked where the quote had said it
describe("ways of saying it that were asked about without need", () => {
  it.each([
    ["المجموع 1,192 ريال\nض.ق.م 15% 178.80\nالإجمالي 1,370.80", "exc"], ["المجموع شامل ض.ق.م 1,192", "inc"], ["المجموع 1,192\nالأسعار شاملة ض.ق.م", "inc"], ["المجموع 1,192\nالأسعار غير شاملة ض.ق.م", "exc"],
    ["المجموع 1,192 ريال شامل الضريبة", "inc"], ["Total 1,192 (VAT included)", "inc"], ["المجموع 1,192\nالأسعار مع الضريبة", "inc"], ["التوصيل 50\nالإجمالي شامل التوصيل والضريبة 1,242", "inc"], ["التوصيل 50\nالإجمالي شامل التوصيل والضريبة 1,428.30", "exc"],
    ["الإجمالي 1,370.80 شامل ضريبة 15%", "exc"], ["الإجمالي 1,192 شامل ضريبة 15%", "inc"], ["Total 1,370.80 incl. 15% VAT", "exc"],
    ["المجموع 1,192\nالمؤسسة غير مسجلة في الضريبة", "ask"], ["Not VAT registered\nTotal 1,192", "ask"], ["المجموع 1,192\nإجمالي التوصيل 50", "ask"],
  ])("%s", (words, want) => { expect(basis(words)).toBe(want); });
  it("«ض.ق.م» is never an item", () => { expect((E.parseQuote(ROWS + "ض.ق.م 15% 178.80") as unknown as { items: unknown[] }).items).toHaveLength(3); });
  it("prices said to include VAT under a total that adds it: the arithmetic is taken, and the contradiction is said", () => {
    const text = ROWS + "الأسعار شاملة الضريبة\nالإجمالي 1,370.80", b = E.vatBasis(E.proveQuote(text, { style: "dot" }), E.parseQuote(text).meta.vatIncluded); expect(b).toMatchObject({ inc: false, src: "total", clash: true });
    const plain = ROWS + "الأسعار قبل الضريبة\nالإجمالي 1,370.80"; expect(E.vatBasis(E.proveQuote(plain, { style: "dot" }), E.parseQuote(plain).meta.vatIncluded).clash).toBe(false);
  });
});
