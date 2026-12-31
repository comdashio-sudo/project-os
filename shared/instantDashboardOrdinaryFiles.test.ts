// Instant Dashboard (client/public/tools/instant-dashboard): ordinary shop files tried on 2026-12-31. An earlier month's answer is not used on a row
// it was never given for; a returned order is not taken off twice; two years on two sheets stay two years; what is still owed is said.
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";
import { describe, expect, it } from "vitest";

const tools = "client/public/tools", loaded: Record<string, { exports: any }> = {};
const load = (file: string): any => {
  if (loaded[file]) return loaded[file].exports;
  const module = (loaded[file] = { exports: {} });
  runInThisContext(`(function (module, exports, require) {${readFileSync(file, "utf8")}\n})`, { filename: file })(module, module.exports, (path: string) =>
    load(path.includes("vendor") ? `${tools}/kit/vendor/xlsx.full.min.js` : `${tools}/instant-dashboard/${path.replace(/^.*\/|\.js$/g, "")}.js`));
  return module.exports;
};
const X = load(`${tools}/kit/vendor/xlsx.full.min.js`), R = load(`${tools}/instant-dashboard/read.js`), U = load(`${tools}/instant-dashboard/understand.js`), E = load(`${tools}/instant-dashboard/engine.js`);
type Row = (string | number | null)[];
const today = new Date("2026-12-31T12:00:00"), csv = (name: string, rows: Row[]) => R.read(name, new TextEncoder().encode("\ufeff" + rows.map(r => r.map(v => v ?? "").join(",")).join("\n")));
const book = (name: string, sheets: Record<string, Row[]>) => { const w = X.utils.book_new(); for (const [n, rows] of Object.entries(sheets)) X.utils.book_append_sheet(w, X.utils.aoa_to_sheet(rows), n); return R.read(name, new Uint8Array(X.write(w, { type: "array", bookType: "xlsx" }))); };
/** Answers what is asked: names count as sales unless told otherwise; every other question must be named in `ans`. */
const open = (b: any, ans: Record<string, any> = {}, dec: any = {}) => {
  const asked: any[] = [];
  for (let i = 0; i < 9; i++) {
    const u = U.understand([b], dec, { lang: "ar", today }); expect(u.error).toBeFalsy(); const a = u.asks.find((x: any) => !x.soft);
    if (!a) return { u, asked, dec, o: E.analyze(u.model, { lang: "ar" }) };
    asked.push(a); const v = ans[a.id] ?? (a.kind === "labels" ? "in" : undefined); expect(v, `asked ${a.id}`).toBeDefined(); dec = E.decide(dec, a, v);
  }
  throw new Error("still asking");
};
const orders = Array.from({ length: 20 }, (_, i): Row => [100 + i, `2026-12-${String(i + 1).padStart(2, "0")}`, "مكتمل", `عميل ${i % 5}`, 100 + i]), H: Row = ["رقم الطلب", "التاريخ", "الحالة", "العميل", "المبلغ"], back = "status:الحاله:مسترجع";

describe("a returned order", () => {
  it.each([
    ["whose sale is the row itself is left out, not subtracted", [[130, "2026-12-25", "مسترجع", "عميل 3", 500]], true, "out", 2190],
    ["whose sale stands in another row is subtracted", [[103, "2026-12-25", "مسترجع", "عميل 3", 103]], false, "minus", 2087],
    ["of each kind goes row by row", [[103, "2026-12-25", "مسترجع", "عميل 3", 103], [140, "2026-12-26", "مسترجع", "عميل 2", 400]], null, "each", 2087],
  ] as const)("%s", (_, extra, self, first, total) => {
    const r = open(csv("orders.csv", [H, ...orders, ...(extra as unknown as Row[])]), { [back]: first }), a = r.asked.find(x => x.id === back);
    expect(a.self).toBe(self); expect(a.options[0].v).toBe(first); expect(r.u.total).toBe(total);
    for (const L of ["ar", "en", "ur"]) expect(E.askText(a, L).help.length).toBeGreaterThan(30);
  });
  // the sale is marked and its refund stands below it: 20 orders of 2,190 stay 2,190 whichever of the two answers is given
  const pair = (id: string | number, st = "استرداد", amount = -500, sale = "مسترد"): Row[] => [[130, "2026-12-25", sale, "عميل 3", 500], [id, "2026-12-27", st, "عميل 3", amount]], twin = "status:الحاله:مسترد";
  it.each(["130-R", "R-130", "130/1", "130R", 130, "مرتجع 130", "CN-9"])("is not taken off twice when its refund is a row of its own, number %s", id => {
    for (const v of ["in", "out"]) { const r = open(csv("orders.csv", [H, ...orders, ...pair(id)]), { [twin]: v }), a = r.asked.find(x => x.id === twin); expect(a.self).toBe("twin"); expect(a.options.map((o: any) => o.v)).toEqual(["in", "out"]); expect(r.u.total).toBe(2190); expect(r.asked.some(x => x.kind === "blocks")).toBe(false); }
  });
  it("keeps what was not given back, and says in which row the refund is", () => {
    const r = open(csv("orders.csv", [H, ...orders, ...pair("130-R", "استرداد", -200)]), { [twin]: "in" }); expect(r.u.total).toBe(2490);
    expect(["ar", "en", "ur"].map(L => E.askText(r.asked.find(x => x.id === twin), L).help).every(t => t.includes("23"))).toBe(true);
  });
  it("cancelled with a reversing row is left out together with it", () => {
    const r = open(csv("orders.csv", [H, ...orders, ...pair("130-R", "ملغي", -500, "ملغي"), [131, "2026-12-28", "ملغي", "عميل 1", 70]]), { "status:الحاله:ملغي": "out" }); expect(r.u.total).toBe(2190);
  });
  it("NEGATIVE: a returned order and another customer's refund under the same word are both read, and another line of the order is not its sale", () => {
    const r = open(csv("orders.csv", [H, ...orders, [130, "2026-12-25", "مسترجع", "عميل 3", 50], ["104-R", "2026-12-26", "مسترجع", "عميل 4", -104]]), { [back]: "each" }); expect(r.u.total).toBe(2190 - 104);
    const l = open(csv("lines.csv", [["رقم الطلب", "التاريخ", "الحالة", "الصنف", "المبلغ"], ...orders.map((o, i): Row => [o[0], o[1], o[2], i % 2 ? "شاي" : "قهوة", o[4]]), [103, "2026-12-04", "مسترجع", "كيك", 11]]), { [back]: "out" }); expect(l.asked.find(x => x.id === back).self).toBe(true); expect(l.u.total).toBe(2190);
  });
  it("asks again next month when the same word stands for another case", () => {
    const m1 = open(csv("orders.csv", [H, ...orders, [130, "2026-12-25", "مسترد", "عميل 3", 500]]), { [twin]: "out" }), m2 = open(csv("orders.csv", [H, ...orders, ...pair("130-R")]), { [twin]: "in" }, m1.dec); expect(m2.asked.map(x => x.id)).toContain(twin); expect(m2.u.total).toBe(2190);
    expect(E.older({ status: { [twin]: "minus", "status:x:column": "minus" } }).status).toEqual({ "status:x:column": "minus" });
  });
  it("NEGATIVE: a credit note in a «document type» column is still subtracted", () => {
    const a = open(csv("docs.csv", [["رقم المستند", "التاريخ", "نوع المستند", "العميل", "المبلغ"], ...orders.map(r => [r[0], r[1], "فاتورة", r[3], r[4]]), [900, "2026-12-25", "مرتجع", "عميل 3", 103]]), { "status:نوع المستند:مرتجع": "minus" });
    expect(a.asked[0].options[0].v).toBe("minus"); expect(a.u.total).toBe(2087);
  });
});

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const year = (base: number): Row[] => [["الشهر", "المبيعات", "المصروفات"], ...MONTHS.map((m, i): Row => [m, base + i * 100, 500])];
const month = (m: number, n = 15): Row[] => [["التاريخ", "المنتج", "المبلغ"], ...Array.from({ length: n }, (_, i): Row => [`${i + 1}/${m}/2026`, i % 2 ? "عسل سدر" : "تمر سكري", m * 100 + i])];
describe("one sheet a year, or one a month", () => {
  it("keeps 2025 and 2026 apart, each from its own sheet's name, and asks nothing", () => {
    const r = open(book("سنتان.xlsx", { "مبيعات 2025": year(30000), "مبيعات 2026": year(50000) }));
    expect(r.asked).toHaveLength(0); expect(r.o.monthly).toHaveLength(24);
    expect(r.o.monthly.find((m: any) => m.ym === "2025-08").value).toBe(30700); expect(r.o.monthly.find((m: any) => m.ym === "2026-08").value).toBe(50700);
    expect(r.o.insights.find((i: any) => i.key === "years").title).toMatch(/2026 أعلى من 2025/);
  });
  it("adds three month sheets up without asking which of them are sales", () => {
    const r = open(book("ربع.xlsx", { أكتوبر: month(10), نوفمبر: month(11), ديسمبر: month(12) }));
    expect(r.asked.map(a => a.kind)).toEqual(["labels"]); expect(r.u.total).toBe((1000 + 1100 + 1200) * 15 + 105 * 3);
  });
  it("NEGATIVE: still asks when a sheet repeats the months of another, or is named for something else", () => {
    const first = (s: Record<string, Row[]>) => U.understand([book("x.xlsx", s)], {}, { lang: "ar", today }).asks[0]?.kind;
    expect(["blocks", "copy"]).toContain(first({ أكتوبر: month(10), نوفمبر: month(11), "2026": [...month(10), ...month(11).slice(1)] }));
    expect(first({ أكتوبر: month(10), "هدف نوفمبر": month(11) })).toBe("blocks");
  });
});

describe("what the file says is still owed", () => {
  const rows = (left: (a: number, p: number) => number | null): Row[] => [["رقم الفاتورة", "التاريخ", "العميل", "قيمة الفاتورة", "المدفوع", "المتبقي"], ...Array.from({ length: 12 }, (_, i): Row => { const a = 1000 * (i + 1), p = i % 3 ? a : a / 2; return [i + 1, `2026-${String(i + 1).padStart(2, "0")}-10`, `شركة ${i % 3}`, a, p, left(a, p)]; })];
  it("is totalled with who owes the most, and left out when the columns do not agree", () => {
    const r = open(csv("inv.csv", rows((a, p) => a - p))); expect(r.o.owes).toMatchObject({ sum: 11000, rows: 4 }); expect(r.o.owes.share).toBeCloseTo(11000 / 78000, 6);
    expect(r.o.insights.find((i: any) => i.key === "owes").title).toContain("11,000");
    expect(open(csv("inv.csv", rows((a, p) => a - p + 7))).o.owes).toBeUndefined();
  });
});

describe("an answer from an earlier month", () => {
  const shop = (m: string, last: Row): Row[] => [["التاريخ", "البيان", "العميل", "المبلغ"], ...Array.from({ length: 40 }, (_, i): Row => [`2026-${m}-${String(1 + (i % 27)).padStart(2, "0")}`, ["تركيب شاشة", "برمجة جهاز", "بيع كيبل", "نقل بيانات"][i % 4], ["عيادة النخيل", "مكتب الريان", "سارة علي", "عمر حسن"][(i * 3) % 4], 200 + i]), last];
  const first = open(csv("oct.csv", shop("10", ["2026-10-28", "صيانة الأجهزة", "عيادة النخيل", 450]))), kept = E.lasting(first.dec, first.u);
  it("is used again with the same customer, and is named beside the total", () => {
    const u = U.understand([csv("nov.csv", shop("11", ["2026-11-28", "صيانة الأجهزة", "عيادة النخيل", 450]))], kept, { lang: "ar", today });
    expect(u.ready).toBe(true); const z = u.before.find((b: any) => b.v === "صيانة الأجهزة"); expect(z).toMatchObject({ a: "in", sum: 450 }); expect(z.rk).toHaveLength(1);
  });
  it("NEGATIVE: is not used for a company it was never given for: the row is asked about, with the reason", () => {
    const u = U.understand([csv("dec.csv", shop("12", ["2026-12-28", "صيانة الأجهزة", "شركة الصيانة المتقدمة", 1300]))], kept, { lang: "ar", today });
    expect(u.ready).toBe(false); expect(u.asks[0].words[0]).toMatchObject({ v: "صيانة الأجهزة", why: "mate", own: "شركة الصيانة المتقدمة", sum: 1300 });
  });
});
