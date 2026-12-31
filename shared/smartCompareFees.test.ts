// Smart Compare (client/public/tools/smart-compare), 31 Dec 2026: a delivery fee that hangs on the size of the order is read from its
// meaning, whatever its wording, and charged by what each plan buys. Every sentence here is made up for the test.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Extra = { kind: string; amt: number; fee: number | null; min: number | null; whole?: boolean; sure: boolean; vat?: string | null };
type Item = { name: string; unit: string; qty: number; price: number; total: number };
type Engine = {
  proveQuote: (t: string) => { lines: { read?: Item }[] }; extrasOf: (pv: unknown, sum: number) => Extra[]; parseQuote: (t: string) => { meta: { vatIncluded?: boolean } }; figures: (t: string) => { n: number }[];
  shipOf: (m: object, net: number) => number | null; align: (s: object[]) => object[]; compare: (s: object[], g: object[], o: object) => { practical: { used: number[]; totalInc: number }; single: { name: string } };
  insights: (r: unknown, lang: string) => { summary: string; insights: { title: string }[] };
};
const load = (): Engine => {
  const context: Record<string, unknown> = {}; context.window = context;
  const run = (file: string) => runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
  context.module = { exports: {} }; run("client/public/tools/smart-compare/kit.js"); context.DK = (context.module as { exports: unknown }).exports; delete context.module;
  run("client/public/tools/smart-compare/engine.js"); return context.SmartCompareEngine as Engine;
};
const E = load(), ITEMS = "قفازات 10 علبة × 20 = 200\nكمامات 5 علبة × 30 = 150\n";
const plain = (x: unknown) => JSON.parse(JSON.stringify(x));
const ship = (t: string) => E.extrasOf(E.proveQuote(ITEMS + t), 350).filter(x => x.kind === "ship").map(x => [x.sure, x.fee ?? x.amt, x.min ?? null, x.vat ?? null]);

const A = [
  "التوصيل 120 ريال + الضريبة للطلبات أقل من 1500 ريال",
  "رسوم توصيل 120 ريال غير شامل الضريبة إذا كان الطلب أقل من 1500",
  "توصيل مجاني للطلبات فوق 1500 وغير كذا 120+ضريبة",
  "التوصيل: 120 ر.س + 15% ضريبة لما دون 1,500 ر.س",
  "الطلبات اللي تحت 1500 عليها توصيل 120",
  "يضاف 120 ريال توصيل على أي طلب أقل من 1500 ريال",
  "الطلب اللي ما يوصل 1500 عليه 120 توصيل",
  "لو ما وصل الطلب 1500 نحسب توصيل 120",
  "توصيلنا مجاني إذا طلبك 1500 أو أعلى، غيره 120 ريال",
  "الحد الأدنى للتوصيل المجاني 1500 ريال، ودونه 120 ريال",
  "أقل من 1500 ريال: رسوم توصيل 120 ريال",
  "التوصيل على حسابنا فوق 1500 وعلى حسابكم 120 ريال تحتها",
  "Delivery: free above SAR 1,500 (else SAR 120 + VAT)",
  "SAR 120 + VAT delivery charge applies to orders under SAR 1,500",
  "A delivery fee of 120 SAR (excl. VAT) is charged on orders below 1,500 SAR",
  "Orders of SAR 1,500 or more ship free. Smaller orders: SAR 120.",
  "Minimum order for free delivery SAR 1,500; below that SAR 120 applies",
  "Free shipping on orders 1500+, 120 otherwise",
  "الشحن 120 ويصير مجاني لو تعدى الطلب 1500",
  "التوصيل ب 120 الا اذا الطلب فوق 1500 يكون مجاني",
  "التوصيل 120 ريال ويسقط إذا تجاوز الطلب 1500 ريال",
  "رسوم النقل 120 ريال تلغى للطلبات من 1500 ريال",
  "التوصيل 120 ريال للطلبات التي تقل قيمتها عن 1500 ريال قبل الضريبة",
  "والتوصيل علينا إن شاء الله اذا الفاتورة فوق ال1500، تحتها ناخذ 120",
  "التوصيل ١٢٠ ريال لأي فاتورة ما توصل ١٥٠٠ ريال",
  "توصيل 120 ريال للطلبات الصغيرة (أقل من 1500)",
];
const B: [string, string?][] = [
  ["والتوصيل علينا اذا الطلب 1200 وفوق، واللي أقل ناخذ عليه 85 ريال + الضريبة", "ex"],
  ["التوصيل: 85 ريال (للطلب دون 1200 ريال)"],
  ["التوصيل مجاني من 1200 ريال فأكثر، وما دون ذلك بـ 85 ريال"],
  ["توصيل مجاني بشرط الطلب ما يقل عن 1200، وإذا قل نضيف 85"],
  ["نوصلها لكم ببلاش لو تعديتوا 1200 وإلا 85 ريال"],
  ["التوصيل بـ85 لو الفاتورة ما تعدت 1200"],
  ["اذا طلبتوا بـ 1200 او اكثر التوصيل علينا. اقل من كذا 85 ريال"],
  ["أجور النقل 85 ر.س، وتُعفى منها الطلبات التي تبلغ 1,200 ر.س"],
  ["رسوم الشحن 85.00 ر.س على الطلبات الأقل من 1,200.00 ر.س"],
  ["الشحن: 85 ر.س. مجاناً عند الشراء بقيمة 1,200 ر.س أو أكثر"],
  ["قيمة التوصيل ٨٥ ريال زائد الضريبة لو كان المجموع تحت ١٢٠٠", "ex"],
  ["سعر التوصيل 85 + 15% ضريبة ومن 1200 وطالع مجاني", "ex"],
  ["التوصيل على الطلبات التي لا تتجاوز 1200 ريال: 85 ريال غير شامل ضريبة القيمة المضافة", "ex"],
  ["خدمة التوصيل 85 ريال شامل الضريبة لأي طلب أقل من 1200 ريال", "inc"],
  ["لا رسوم توصيل على الطلبات فوق 1200 ريال، وتضاف 85 ريال لغيرها"],
  ["التوصيل مجاني فوق ال1200 ريال ودونها 85 ريال"],
  ["Shipping: SAR 85 for orders less than SAR 1,200, free otherwise"],
  ["Delivery free over 1200 SAR; under that, 85 SAR + 15% VAT", "ex"],
  ["SAR 85 delivery fee (plus VAT) if the order is below SAR 1,200", "ex"],
  ["Delivery charges: 85 SAR. Waived for orders exceeding 1,200 SAR"],
  ["Delivery charge of SAR 85 applies unless the order reaches SAR 1,200"],
  ["We ship free when your order is at least SAR 1,200, else SAR 85"],
  ["Free delivery for orders of 1,200 SAR and above. Orders below: 85 SAR delivery."],
  ["Orders under SAR 1,200 incur a SAR 85 delivery fee, excluding VAT", "ex"],
  ["Delivery 85 SAR | free above 1200 SAR"],
  ["التوصيل | 85 ر.س | للطلبات أقل من 1200 ر.س"],
  ["* يضاف مبلغ 85 ريال رسوم توصيل + الضريبة إذا قل إجمالي الطلب عن 1200 ريال", "ex"],
  ["ملاحظة: الطلبات الأقل من 1200 ريال يضاف عليها 85 ريال للتوصيل"],
  ["التوصيل 85 ريال+ضريبة، يُلغى إن بلغت مشترياتكم 1200 ريال", "ex"],
  ["إن كان الطلب 1200 ريال فأكثر فالتوصيل مجاني وإن كان أقل فالرسوم 85 ريال"],
  ["ڈیلیوری 85 ریال، 1200 سے اوپر مفت"],
  ["التوصيل بـ85+ض للطلب تحت 1200", "ex"],
  ["التوصيل: مجاني للطلبات ≥ 1200 ر.س، و85 ر.س لما دون ذلك"],
  ["Delivery: SAR 85 if order < SAR 1,200"],
  ["رسوم التوصيل (للطلبات الأقل من 1200 ريال): 85 ريال + ضريبة القيمة المضافة 15%", "ex"],
  ["التوصيل خمسة وثمانين ريال اذا الطلب اقل من 1200"],
  ["التوصيل بـ 85 ريال، وفوق الألف ومئتين علينا"],
  ["التوصيل مجاني للي يطلب فوق 1200، والباقي 85 ريال"],
  ["حد التوصيل المجاني 1200 ريال والأقل منه 85 ريال"],
  ["لو طلبك أقل من 1200 فيه 85 توصيل"],
];

describe("smart compare: a delivery fee under a threshold", () => {
  it("is read in every wording: the fee, the threshold, and no question", () => {
    for (const t of A) { const x = ship(t); expect([t, x.length, ...(x[0] ?? []).slice(0, 3)]).toEqual([t, 1, true, 120, 1500]); }
    for (const [t, v] of B) expect([t, ship(t)]).toEqual([t, [[true, 85, 1200, v ?? null]]]);
  });
  it("free for the whole quote, a fee for a part of it", () => {
    for (const t of ["إذا أخذت كل البنود التوصيل علينا، وإذا جزء منها 95 ريال + ضريبة", "لو اخذتوا العرض كامل التوصيل مجاني والا 95 ريال", "Free delivery for complete order. Partial order: SAR 95 + VAT."]) {
      const x = E.extrasOf(E.proveQuote(ITEMS + t), 350).filter(y => y.kind === "ship"); expect([t, x.length, x[0].sure, x[0].fee, x[0].whole]).toEqual([t, 1, true, 95, true]);
    }
  });
  it("NEGATIVE: a smallest order, a range, another service or another place is no threshold", () => {
    expect(ship("الحد الأدنى للطلب 1200 ريال والتوصيل 85")).toEqual([[true, 85, null, null]]);
    expect(ship("التوصيل 85 ريال ولا يوجد توصيل مجاني")).toEqual([[true, 85, null, null]]);
    for (const t of ["التوصيل مجاني داخل الرياض، وخارجها 85 ريال", "التوصيل مجاني للطلبات بين 1200 و 5000", "التوصيل 85، إذا الطلب أقل من 500 ما نوصل", "التوصيل 45 ريال للطلبات فوق 500", "توصيل 85 ريال للرياض و 120 لجدة", "Free delivery over SAR 1200, assembly SAR 85"]) expect([t, ship(t).some(x => x[0])]).toEqual([t, false]);
  });
  it("the VAT beside the fee is the fee's, not the prices'", () => {
    const inc = (t: string) => E.parseQuote(ITEMS + t).meta.vatIncluded;
    expect(inc("الأسعار شاملة الضريبة، والتوصيل 95 + الضريبة تحت 1800")).toBe(true); expect(inc("التوصيل 95 + الضريبة تحت 1800")).not.toBe(false); expect(inc("الأسعار ما فيها ضريبة")).toBe(false); expect(inc("الأسعار فيها الضريبة")).toBe(true);
    expect(E.shipOf({ vatIncluded: true, ship: 120, shipMin: 1500, shipVat: "ex" }, 1000)).toBeCloseTo(138, 6); expect(E.shipOf({ vatIncluded: false, ship: 115, shipMin: 1500, shipVat: "inc" }, 1000)).toBeCloseTo(100, 6); expect(E.shipOf({ vatIncluded: true, ship: 120, shipMin: 1500, shipVat: "ex" }, 1500)).toBe(0);
    expect(ship("توصيل بعض الأغراض 60 ريال")).toEqual([[true, 60, null, null]]); expect(ship("التوصيل 60 ريال + 15%")).toEqual([[true, 60, null, "ex"]]);
  });
});

describe("smart compare: each plan pays the delivery of what it buys, and the advice names that plan", () => {
  const N = ["أكواب ورقية", "أغطية أكواب", "مناديل طاولة", "سكر أبيض"], Q = [3000, 3000, 20, 12], P = [[0.38, 0.21, 46, 5.5], [0.52, 0.11, 41.5, 6.1], [0.5, 0.2, 32, 4.4]];
  const fee = [[95, 1000], [120, 1500], [60, 600]], sups = P.map((p, s) => ({ name: `مورد ${s + 1}`, items: p.map((x, i) => ({ name: N[i], unit: "حبة", qty: Q[i], price: x, total: x * Q[i] })), meta: { vatIncluded: false, ship: fee[s][0], shipMin: fee[s][1], shipVat: "ex" } }));
  let best = Infinity; for (let a = 0; a < 81; a++) { const g = [0, 0, 0]; [a % 3, Math.floor(a / 3) % 3, Math.floor(a / 9) % 3, Math.floor(a / 27)].forEach((s, i) => { g[s] += P[s][i] * Q[i]; }); best = Math.min(best, g.reduce((z, x, s) => z + (x ? x + (x >= fee[s][1] ? 0 : fee[s][0]) : 0), 0)); }
  const groups = E.align(sups.map(s => ({ items: s.items }))) as { ok?: boolean }[]; groups.forEach(g => { g.ok = true; }); const r = E.compare(sups, groups, { overhead: 0 });
  it("the cheapest split of all 81, its fees counted", () => { expect(r.practical.used.length).toBe(3); expect(r.practical.totalInc).toBeCloseTo(best * 1.15, 6); });
  it("the first sentence and the first card are the recommended split, in three languages", () => {
    for (const [l, first] of [["ar", "قسّم الطلب بين"], ["en", "Split the order between"], ["ur", "آرڈر"]]) { const i = E.insights(r, l); expect(i.summary.startsWith(first)).toBe(true); expect(i.insights[1].title).toContain(r.single.name); expect(i.insights[0].title).not.toContain(r.single.name); }
    expect(E.insights(r, "ar").summary).not.toContain("اشترِ الطلب كاملاً");
  });
});

describe("smart compare: halalas and numbers in words", () => {
  const read = (t: string) => { const x = E.proveQuote(t).lines[0].read; return x ? [x.qty, x.price] : null; };
  it("a price in halalas is riyals wherever it is taken", () => {
    for (const t of ["أكواب ورقية 1000 حبة بـ48 هللة الحبة", "الأكواب 1000 حبة بـ 48هللة للحبه الواحده", "الأكواب الورق ٨ اونص الف حبة بـ٤٨ هللة", "ألف كوب بـ48 هللة الحبة", "الأكواب 1000 بثمانية واربعين هللة"]) expect([t, read(t)]).toEqual([t, [1000, 0.48]]);
    expect(E.figures("الأكواب بـ48 هللة الحبة").map(f => f.n)).toEqual([0.48]);
  });
  it("NEGATIVE: a number word in a name stays a name", () => { const x = E.proveQuote("مناديل ثلاث طبقات 20 كرتون الكرتون بـ 30").lines[0].read; expect([x?.name, x?.qty, x?.price]).toEqual(["مناديل ثلاث طبقات", 20, 30]); });
});

describe("smart compare: a discount with a condition", () => {
  const disc = (s: string) => E.extrasOf(E.proveQuote(ITEMS + s), 350).filter(x => x.kind === "disc") as (Extra & { pct: number | null })[];
  it("over a sum, in nineteen wordings of a percent and four of an amount", () => {
    for (const s of ["خصم 4% للطلبات فوق 2000 ريال","خصم 4% إذا تعدى الطلب 2000 ريال","اذا وصل الطلب 2000 نعطيكم خصم 4%","لو طلبتوا بأكثر من 2000 لكم خصم 4%","4% خصم من 2000 وطالع","نخصم لك 4% اذا فوق الـ2000","خصم إضافي 4% على الفواتير التي تتجاوز 2,000 ر.س","للطلبات من 2000 ريال فأكثر: خصم 4%","4% discount on orders over SAR 2,000","Orders above SAR 2,000 get 4% off","4% off if the order total exceeds SAR 2,000","Discount 4% for purchases of SAR 2,000 or more","وعندنا خصم ٤٪ للي ياخذ فوق ٢٠٠٠","خصم 4% بشرط الطلب ما يقل عن 2000","الطلب فوق ألفين عليه خصم 4%","خصم خاص 4% عند الشراء بقيمة 2000 ريال وما فوق","خصم 4% لو الفاتورة 2000 أو أكثر قبل الضريبة","يُمنح خصم 4% متى بلغت قيمة الطلب 2,000 ر.س","Volume discount: 4% (min. order SAR 2,000)"]) { const x = disc(s); expect([s, x.length, x[0]?.pct, x[0]?.min, x[0]?.sure]).toEqual([s, 1, 0.04, 2000, true]); }
    for (const s of ["خصم 100 ريال للطلبات فوق 2000 ريال","اذا الطلب فوق 2000 ننزل لك 100 ريال","SAR 100 off orders over SAR 2,000","نشيل لك 100 ريال لو وصلت الفاتورة 2000"]) { const x = disc(s); expect([s, x.length, x[0]?.amt, x[0]?.min, x[0]?.sure]).toEqual([s, 1, 100, 2000, true]); }
  });
  it("for taking all of it", () => { for (const s of ["خصم 4% إذا أخذت كل البنود","خصم 4% على العرض كامل","4% discount if you take all items","اذا اخذت الكل اخصم لك 4%","خصم 4% بشرط اعتماد العرض كاملاً","لو شلت الطلب كله لك خصم 4%"]) { const x = disc(s); expect([s, x.length, x[0]?.pct, x[0]?.sure]).toEqual([s, 1, 0.04, true]); } });
  it("NEGATIVE: cash, new customers, one item, a date, a count of boxes or two rates are asked, never counted", () => {
    for (const s of ["خصم 4% للدفع النقدي","خصم 4% اذا دفعت خلال 7 ايام","خصم 4% للعملاء الجدد","4% discount for payment in advance","خصم 4% على الكمامات فقط","خصم 4% اذا طلبت 50 علبة قفازات"].concat(["خصم 4% اذا الطلب أقل من 2000", "خصم 4% لو اخذتوا الكل قبل الخميس", "خصم 3% فوق 1000 و5% فوق 2000", "خصم 4% فوق 2000 حبة"])) expect([s, disc(s).some(x => x.sure)]).toEqual([s, false]);
  });
  it("a discount and a delivery in one sentence are two", () => { const x = E.extrasOf(E.proveQuote(ITEMS + "خصم 4% للطلبات فوق 2000 والتوصيل مجاني"), 350); expect(plain(x.map(y => [y.kind, y.amt, y.min ?? null, y.sure]))).toEqual([["disc", null, 2000, true], ["ship", 0, null, true]]); });
});
