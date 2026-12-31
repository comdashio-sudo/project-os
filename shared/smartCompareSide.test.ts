// Smart Compare: what a line says beside its price (31 Dec 2026, quality's rental, chat and buyer's-limit sets): a price for a day, a price in
// words, the least quantity sold, the date an article expires, sizes, and delivery written as a row of its own. Every example here is ours.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

function load(): any {
  const dir = "client/public/tools/smart-compare/";
  const ctx: any = { module: { exports: {} } };
  ctx.window = ctx;
  runInNewContext(readFileSync(dir + "kit.js", "utf8"), ctx);
  ctx.DK = ctx.module.exports;
  delete ctx.module;
  runInNewContext(readFileSync(dir + "engine.js", "utf8"), ctx);
  return ctx.SmartCompareEngine;
}
const E = load();
const TODAY = new Date("2026-12-31T09:00:00Z");
const quote = (t: string) => E.proveQuote(t, { today: TODAY });
const rows = (t: string) => quote(t).lines.filter((l: any) => l.read && l.proof).map((l: any) => [l.read.qty, l.read.price, l.read.total]);
const plain = (v: any) => JSON.parse(JSON.stringify(v));

describe("smart compare: a price for a day", () => {
  it("knows the day beside the price, however it is written, and keeps the days a line counts", () => {
    const cases: [string, number[] | null, string, number | undefined][] = [
      ["كراسي 40 كرسي الكرسي بـ 6 ريال باليوم", [40, 6, 240], "day", undefined],
      ["مصور عدد 1 لمدة 3 أيام 800 ريال باليوم", [1, 2400, 2400], "day", 3],
      ["مصور فيديو 3 أيام بـ 800 لليوم", [1, 2400, 2400], "day", 3],
      ["50 طاولة × 30 ريال × يومين = 3,000", [50, 60, 3000], "day", 2],
      ["Projector 2 units x 150 SAR/day x 4 days = 1,200", [2, 600, 1200], "day", 4],
      ["رافعة شوكية 1 حبة ب 4500 بالشهر", [1, 4500, 4500], "month", undefined],
    ];
    for (const [t, r, per, d] of cases) {
      const l = quote(t).lines[0];
      expect([t, l.proof ? [l.read.qty, l.read.price, l.read.total] : null, l.per, l.d]).toEqual([t, r, per, d]);
    }
  });
  it("a table with a column for the days gives the price of all of them", () => {
    const p = quote("البند,الكمية,سعر اليوم,عدد الأيام,الإجمالي\nكراسي,100,6,3,1800\nطاولات,10,25,3,750");
    expect(p.lines.filter((l: any) => l.read).map((l: any) => [l.read.qty, l.read.price, l.read.total, l.per, l.d])).toEqual([[100, 18, 1800, "day", 3], [10, 75, 750, "day", 3]]);
  });
  it("leaves alone what only looks like a day", () => {
    for (const t of ["التوصيل خلال 3 أيام", "الدفع بعد 30 يوم", "جريدة يومية 30 نسخة بـ 2 للنسخة", "منظف يومي 5 لتر 10 عبوات العبوة بـ 25", "ضمان سنة", "سعر اليوم للحديد 4 طن ب 2,850", "Monthly planner 40 pcs 12 each"]) expect([t, quote(t).lines[0].per]).toEqual([t, undefined]);
  });
  it("asks for the days when quotes count different ones, and multiplies by the answer", () => {
    const a = quote("خيمة عدد 1 بـ 700 باليوم"), b = quote("خيمة عدد 1 بـ 1900"), c = quote("Item,Qty,Rate/day,Days,Total\nTent,1,650,2,1300");
    expect(plain(E.periodsAsked([a, b], {}))).toEqual(["day"]);
    expect(plain(E.periodsAsked([b, c], {}))).toEqual([]);
    expect(plain(E.periodsAsked([a, c], {}))).toEqual(["day"]);
    expect(plain(E.periodsAsked([a, c], { day: 3 }))).toEqual([]);
    expect(a.lines[0].read.price * E.periodBy(a.lines[0], { day: 3 })).toBe(2100);
    const lc = c.lines.find((l: any) => l.read);
    expect(lc.read.price * E.periodBy(lc, { day: 3 })).toBe(1950);
    expect(plain(E.periodsAsked([quote("نظافة عدد 1 بـ 900 بالشهر"), quote("نظافة عدد 1 بـ 950 بالشهر")], {}))).toEqual([]);
  });
});

describe("smart compare: prices said in words", () => {
  it("reads them where they are money or a count", () => {
    const cases: [string, number[]][] = [
      ["الكراسي عدد 40 الواحد بستة وثلاثين ونص", [40, 36.5, 1460]],
      ["المفارش ستين حبة، الحبة ثمانية وربع", [60, 8.25, 495]],
      ["كشافات عشرين حبة سعر الحبة اثنين وثلاثين ريال وخمسين هللة", [20, 32.5, 650]],
      ["سلك 2.5 ملم خمس لفات اللفة بمية وثمانطعش", [5, 118, 590]],
      ["عشرين كرتون مويه، الكرتون بطنعش ونص", [20, 12.5, 250]],
      ["حبر طابعة 6 حبات الحبة بثلاثمية وخمسين", [6, 350, 2100]],
      ["ورق A4 عشر كراتين الكرتون بتسعين ريال إلا خمسة", [10, 85, 850]],
      ["أكواب 1000 حبة الحبة بثمانية واربعين هللة", [1000, 0.48, 480]],
      ["Folding chairs 40 pcs at thirty six and a half each", [40, 36.5, 1460]],
      ["Paint, 15 buckets, two hundred and ten each", [15, 210, 3150]],
    ];
    for (const [t, r] of cases) expect([t, rows(t)[0]]).toEqual([t, r]);
  });
  it("leaves a number that is part of a name", () => {
    for (const t of ["كمامة ثلاث طبقات", "سلم خمس درجات", "كرسي بثلاث أرجل", "three-ply masks", "One Touch strips"]) expect(E.priceWords(t)).toBe(t);
  });
});

describe("smart compare: the buyer's own limits", () => {
  it("reads them in the list, for one item or for all", () => {
    expect(E.parseNeeds("200 كرتون حليب\nالصلاحية لا تقل عن 6/2027", TODAY).lim.exp).toBe("2027-06-01");
    const n = E.parseNeeds("200 cartons milk, expiry no earlier than June 2027\n30 bags rice", TODAY);
    expect([n[0].exp, n[1].exp, n.lim.exp, n.length]).toEqual(["2027-06-01", undefined, undefined, 2]);
    expect(plain(E.parseNeeds("Delivery within 5 days\nWarranty at least 2 years\n4 laptops", TODAY).lim)).toEqual({ days: 5, war: 24 });
  });
  it("reads the date a line gives, and never the validity of the offer", () => {
    const f = (t: string) => quote(t).lines[0].exp;
    expect([f("لبن 300 حبة، الحبة بـ 1.5، تنتهي 20/2/2027"), f("Tuna 48 cans x 5.5 = 264, best before June 2028"), f("تمر 60 علبة × 35 = 2,100 (صلاحية 12 شهر)")]).toEqual(["2027-02-20", "2028-06-30", "2027-12-31"]);
    expect([f("صلاحية العرض 7 أيام"), f("عرض السعر ساري 15 يوم")]).toEqual([undefined, undefined]);
  });
  const sup = (name: string, t: string) => { const p = quote(t); return { name, meta: { vatIncluded: false, minSum: p.minSum }, items: p.lines.filter((l: any) => l.read && l.proof).map((l: any) => ({ name: l.read.name, unit: l.read.unit, qty: l.read.qty, price: l.read.price, total: l.read.total, exp: l.exp, moq: l.moq })) }; };
  const buy = (needs: string, list: any[]) => { const n = E.parseNeeds(needs, TODAY), g = E.align(list, undefined, n); return E.compare(list, g, { needs: n }); };
  it("never buys what expires too soon, and says so", () => {
    const r = buy("200 كرتون حليب\nالصلاحية لا تقل عن 6/2027", [sup("أ", "حليب 200 كرتون × 46 = 9,200 انتهاء 03/2027"), sup("ب", "حليب 200 كرتون × 49 = 9,800 انتهاء 09/2027"), sup("ج", "حليب 200 كرتون × 50 = 10,000")]);
    expect([r.single.name, r.single.totalEx, r.lines[0].bySup[0].bar.k, r.lines[0].bySup[2].noExp]).toEqual(["ب", 9800, "exp", "2027-06-01"]);
    for (const lang of ["ar", "en", "ur"]) expect(E.insights(r, lang).insights.map((x: any) => x.body).join(" ")).toContain("31/3/2027");
  });
  it("pays for the least quantity a supplier sells", () => {
    const r = buy("60 كرتون ماء", [sup("أ", "ماء 60 كرتون × 9 = 540"), sup("ب", "ماء 60 كرتون × 8 = 480 (أقل كمية 100 كرتون)")]);
    expect([r.single.name, r.sup[1].totalEx, r.lines[0].cheapest]).toEqual(["أ", 800, 0]);
  });
  it("does not advise an order smaller than the supplier takes", () => {
    const r = buy("20 كيس بن", [sup("أ", "بن 20 كيس × 60 = 1,200\nأقل طلب 1,500 ريال"), sup("ب", "بن 20 كيس × 63 = 1,260")]);
    expect([r.single.name, r.sup[0].tooSmall, plain(r.practical.used)]).toEqual(["ب", true, [1]]);
  });
});

describe("smart compare: sizes and delivery rows", () => {
  it("a size is no quantity and no price", () => {
    expect(rows("مرتبة 200 × 180 سم عدد 3 الواحدة بـ 750")).toEqual([[3, 750, 2250]]);
    expect(rows("مكتب | 160 سم | 4 | 890 | 3560")).toEqual([[4, 890, 3560]]);
    expect(rows("خيمة 6×12 عدد 1 بـ 700")).toEqual([[1, 700, 700]]);
    expect(E.figures("طاولة 180 سم بـ 1450").filter((f: any) => !f.size).map((f: any) => f.n)).toEqual([1450]);
  });
  it("«توصيل 1 350 350» is a fee of 350", () => {
    for (const t of ["توصيل 1 350 350", "توصيل وتركيب | 1 | 350", "Delivery 1 350 350"]) {
      const p = quote("كرسي 12 320 3840\n" + t);
      expect([t, ...E.extrasOf(p, 3840).map((x: any) => [x.kind, x.amt])]).toEqual([t, ["ship", 350]]);
    }
  });
});
