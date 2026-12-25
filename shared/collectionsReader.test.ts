import { describe, expect, it } from "vitest";
import "../client/public/tools/collections/reader.js";
import "../client/public/tools/collections/example.js";

// The collections agent reads a customer's own sheet. The one rule: a figure is either right or asked about, never quietly wrong. Made-up names only.
const R = (globalThis as any).CollectReader, X = (globalThis as any).CollectExample;
const TODAY = "2026-12-25", owe = { owe: { col: 3, minus: -1 } };
const read = (text: string, ans: any = owe) => R.read(R.delimited(text), ans, TODAY);
const ids = (o: any) => [...o.questions.map((q: any) => q.id), ...o.problems.map((p: any) => p.code)];
const H = "Customer\tInvoice\tDue date\tAmount";

describe("collections reader: what it cannot know, it asks", () => {
  it("never picks the owed column by itself", () => {
    const o = read("Customer\tInvoice\tDue date\tBefore VAT\tTotal\nAlpha\t1\t2026-11-01\t1000\t1150", {});
    expect(ids(o)).toEqual(["owe"]); expect(o.items).toHaveLength(0); expect(o.ready).toBe(false);
  });
  it("asks whether 12.500 is twelve and a half or twelve thousand five hundred, unless the column says", () => {
    expect(ids(read(`${H}\nAlpha\t1\t2026-11-01\t12.500`))).toEqual(["style"]);
    const o = read(`${H}\nAlpha\t1\t2026-11-01\t12.500\nBravo Ltd\t2\t2026-11-01\t1.250,50`);
    expect(o.ready).toBe(true); expect(o.items.map((i: any) => i.v)).toEqual([12500, 1250.5]);
  });
  it("goes by what the file proves before an answer kept from an earlier file", () => {
    const o = read(`${H}\nAlpha\t1\t25/11/2026\t1.250,50\nBravo Ltd\t2\t05/11/2026\t12.500`, { ...owe, style: "dot", order: { 2: "mdy" } });
    expect(o.items.map((i: any) => [i.v, i.due])).toEqual([[1250.5, "2026-11-25"], [12500, "2026-11-05"]]);
  });
  it("asks which way round 05/11 is, and settles it from one 25/11 in the column", () => {
    expect(ids(read(`${H}\nAlpha\t1\t05/11/2026\t100`))).toEqual(["order"]);
    expect(read(`${H}\nAlpha\t1\t05/11/2026\t100\nBravo Ltd\t2\t25/11/2026\t100`).items[0].due).toBe("2026-11-05");
  });
  it("asks about dates Excel may have swapped", () => {
    const g = R.delimited(`${H}\nAlpha\t1\t\t100\nBravo Ltd\t2\t20/11/2026\t100`); g[1][2] = { k: "d", v: "2026-05-11", w: "2026-05-11" };
    expect(ids(R.read(g, owe, TODAY))).toEqual(["swap"]); expect(R.read(g, { ...owe, swap: { 2: true } }, TODAY).items[0].due).toBe("2026-11-05");
  });
  it("asks which status closes an invoice, and again when the next file brings a new word", () => {
    const t = `${H}\tStatus\nAlpha\t1\t2026-11-01\t100\tPaid\nBravo Ltd\t2\t2026-11-01\t100\tOpen`;
    expect(ids(read(t))).toEqual(["closed"]);
    const kept = { ...owe, closed: ["paid"], words: ["paid", "open"] }; expect(read(t, kept).items.map((i: any) => i.who)).toEqual(["Bravo Ltd"]);
    expect(ids(read(`${t}\nCharlie\t3\t2026-11-01\t100\tWritten off`, kept))).toEqual(["closed"]);
  });
  it("asks about a line below zero, a repeated line, two spellings of one name and a name left empty", () => {
    expect(ids(read(`${H}\nAlpha\t1\t2026-11-01\t100\nAlpha\t2\t2026-11-01\t-40`))).toEqual(["neg"]);
    expect(ids(read(`${H}\nAlpha\t1\t2026-11-01\t100\nAlpha\t1\t2026-11-01\t100`))).toEqual(["dup"]);
    expect(ids(read(`${H}\nمثال النخبة\t1\t2026-11-01\t100\nشركة مثال النخبة\t2\t2026-11-01\t100`))).toEqual(["same"]);
    expect(ids(read(`${H}\nAlpha\t1\t2026-11-01\t100\n\t2\t2026-11-01\t100`))).toEqual(["fill"]);
  });
});

describe("collections reader: lines that are not invoices", () => {
  it("sets a total aside in both languages and checks the lines against it", () => {
    for (const word of ["Total", "Grand Total", "الإجمالي", "المجموع"]) {
      const o = read(`${H}\nAlpha\t1\t2026-11-01\t1000\nBravo Ltd\t2\t2026-11-01\t2000\n${word}\t\t\t3000`);
      expect(o.sums).toMatchObject([{ cur: "SAR", n: 2, sum: 3000 }]); expect(o.totals).toMatchObject([{ ok: true }]);
    }
    expect(ids(read(`${H}\nAlpha\t1\t2026-11-01\t1000\nTotal\t\t\t3000`))).toEqual(["total"]);
  });
  it("keeps a customer whose name begins with Total", () => {
    expect(read(`${H}\nAlpha\t1\t2026-11-01\t1000\nTotal Trading Example\t2\t2026-11-01\t2000`).items).toHaveLength(2);
    const g = "Customer\tTotal\tPaid\tDue date\nAlpha\t100\t0\t2026-11-01\nSubtotal\t100\t0\t\nTotal Trading Example\t500\t500\t2026-11-01\n\t700\t0\t2026-11-02";
    expect(ids(read(g, { owe: { col: 1, minus: 2 }, fill: true }))).toContain("totalish"); // paid in full right after a subtotal: it still is not a total by itself
  });
  it("never adds two currencies, and takes the one named in the heading", () => {
    const o = read(`${H}\tCurrency\nAlpha\t1\t2026-11-01\t100\tSAR\nBravo Ltd\t2\t2026-11-01\t200\tUSD`);
    expect(o.sums.map((s: any) => [s.cur, s.sum])).toEqual([["SAR", 100], ["USD", 200]]);
    expect(read("Customer\tInvoice\tDue date\tAmount (USD)\nAlpha\t1\t2026-11-01\t100").sums[0].cur).toBe("USD");
    expect(read(`${H}\nAlpha\t1\t2026-11-01\t100`).guess).toBe(1); // no currency anywhere: the screen says so
  });
  it("points at the line it cannot read instead of dropping it", () => {
    const o = read(`${H}\nAlpha\t1\t2026-11-01\t100\nBravo Ltd\t2\tsoon\t100\nCharlie\t3\t2026-11-01\tsee note`);
    expect(o.ready).toBe(false); expect(o.problems.map((p: any) => [p.row, p.code])).toEqual([[2, "baddate"], [3, "nofigure"]]);
  });
});

// Headings taken from published receivables templates and reports; every field that can differ from line to line does. The names are made up.
describe("collections reader: whatever the sheet holds is used, proven or named first", () => {
  const due = (o: any) => o.items.map((i: any) => [i.v, i.due]), col = (n: string, ...l: string[]) => [n, ...l];
  const sheet = (...cols: string[][]) => cols[0].map((_, r) => cols.map(c => c[r] ?? "").join("\t")).join("\n");
  const who = col("Customer", "Alpha", "Bravo Ltd", "Crown Steel"), num = col("Invoice", "1", "2", "3"), day = col("Invoice date", "2026-11-04", "2026-11-04", "2026-11-04"), amt = col("Amount", "1000", "2000", "3000");
  const from = { owe: { col: 3, minus: -1 }, date: { col: 2, kind: "issued" } };
  it("takes payment days line by line from their own column, in days or in words", () => {
    for (const head of ["Payment terms", "Credit (days)", "Credit terms", "مدة السداد", "فترة الائتمان الممنوحة"]) {
      const o = read(sheet(who, num, day, amt, col(head, "30", "Net 60", "فوري")), from); expect(o.ready).toBe(true);
      expect(due(o)).toEqual([[1000, "2026-12-04"], [2000, "2027-01-03"], [3000, "2026-11-04"]]);
    }
    expect(ids(read(sheet(who, num, day, amt, col("Terms", "30", "End of month", "")), from))).toEqual(["termword", "terms"]);
  });
  it("one number of days for the whole sheet still leaves the column named, and customers can differ", () => {
    const g = sheet(who, num, day, amt, col("Payment terms", "30", "60", "90"));
    expect(read(g, { ...from, date: { ...from.date, terms: 30 } }).questions.map((q: any) => [q.id, q.cols?.map((c: any) => c.name)])).toEqual([["rest", ["Payment terms"]]]);
    const plain = sheet(who, num, day, amt), by = { ...from, date: { ...from.date, terms: "who" } }; expect(ids(read(plain, by))).toEqual(["termsby"]);
    expect(due(read(plain, { ...by, termsBy: { alpha: 30, bravoltd: 60, crownsteel: 0 } }))).toEqual([[1000, "2026-12-04"], [2000, "2027-01-03"], [3000, "2026-11-04"]]);
    expect(ids(read(plain, { ...from, date: { ...from.date, terms: "each" } }))).toEqual(["terms", "terms", "terms"]);
  });
  it("names a column it knows nothing about before any figure, whatever it is called", () => {
    const o = read(sheet(who, num, col("Due date", "2026-11-04", "2026-11-04", "2026-11-04"), amt, col("Zone", "N", "S", "N"), col("Factor", "0.5", "1", "2")));
    expect(o.ready).toBe(false); expect(o.questions[0]).toMatchObject({ id: "rest", cols: [{ name: "Zone" }, { name: "Factor" }] });
  });
  it("is satisfied by the sheet's own sums: left = invoice − paid − credits, before VAT + VAT, ages", () => {
    const d = col("Due date", "2026-11-04", "2026-11-04", "2026-11-04");
    const o = read(sheet(who, num, d, col("Balance", "700", "2000", "2500"), col("Invoice amount", "1000", "2000", "3000"), col("Paid", "200", "0", "500"), col("Credit note", "100", "", "0"), col("0-30", "", "", ""), col("31-60", "700", "2000", "2500")), owe);
    expect(ids(o)).toEqual([]); expect(o.spare.map((c: any) => c.why)).toEqual(["sum", "sum", "sum", "same"]);
    expect(R.columns(R.delimited("Customer\tUnpaid\nAlpha\t5"), 0).money).toEqual([1]);
    expect(ids(read(sheet(who, num, d, col("Total", "115", "230", "345"), col("Net", "100", "200", "300"), col("VAT", "15", "30", "45"))))).toEqual([]);
    expect(read(sheet(who, num, d, col("Total", "1000", "2000", "3000"), col("Paid", "200", "0", "500"), col("Balance", "800", "2000", "2500"))).questions[0].cols.map((c: any) => c.name)).toContain("Paid"); // the total was picked although something was paid
  });
  it("asks what each kind of line means and takes a credit off, however it is signed", () => {
    const g = sheet(who, num, col("Due date", "2026-11-04", "2026-11-04", "2026-11-04"), amt, col("Transaction type", "Invoice", "Credit memo", "Payment")); expect(ids(read(g))).toEqual(["types"]);
    const o = read(g, { ...owe, types: { invoice: "owe", "credit memo": "credit", payment: "skip" } }); expect(o.items.map((i: any) => i.v)).toEqual([1000, -2000]); expect(o.aside).toMatchObject([{ row: 3, why: "type" }]);
  });
  it("never takes a statement's running balance for one invoice", () => {
    const g = "Date\tCustomer\tDebit\tCredit\tBalance\n2026-10-01\tAlpha\t1000\t\t1000\n2026-10-05\tAlpha\t\t400\t600\n2026-10-09\tAlpha\t500\t\t1100";
    const o = read(g, { owe: { col: 4, minus: -1 }, date: { col: 0, kind: "issued", terms: 30 } }); expect(o.questions[0]).toMatchObject({ id: "owe", running: [4], cols: [2, 3] }); expect(o.ready).toBe(false);
  });
  it("stops at a due date the payment days contradict, a due date before its invoice, a payment date, «partly paid» and a telling note", () => {
    const d = col("Due date", "2026-12-04", "2026-12-04", "2026-10-04");
    expect(ids(read(sheet(who, num, d, amt, day, col("Terms", "30", "60", ""))))).toEqual(expect.arrayContaining(["duevs", "before"]));
    expect(ids(read(sheet(who, num, d, amt, col("Date paid", "", "2026-12-05", ""))))).toEqual(["paidon"]);
    expect(ids(read(sheet(who, num, d, amt, col("Status", "Open", "Partially paid", "Open")), { ...owe, closed: [], words: ["open", "partially paid"] }))).toEqual(["partly"]);
    expect(ids(read(sheet(who, num, d, amt, col("Notes", "", "customer disputes 200", "called")), { ...owe, rest: [4] }))).toEqual(["notes"]);
  });
  it("counts back from the days late when the sheet has no date, and tells lines whose days late don't fit", () => {
    const o = read(sheet(who, amt, col("أيام التأخير", "45 يوماً", "لم يحل", "75")), { owe: { col: 1, minus: -1 }, date: { col: 2, kind: "late", asof: "2026-12-24" }, rows: { 2: { due: "2027-01-10" } } });
    expect(due(o)).toEqual([[1000, "2026-11-09"], [2000, "2027-01-10"], [3000, "2026-10-10"]]);
    expect(read(sheet(who, num, col("Due date", "2026-12-04", "2026-12-04", "2026-12-04"), amt, col("Days overdue", "21", "21", "3"))).questions[0].cols[0].late).toEqual([3]);
  });
  it("lets every answer about several lines be «it differs», and then asks each line", () => {
    const ask = (text: string, id: string, ans: any = {}) => { const o = read(text, { ...owe, ...ans, [id]: "each" }); expect(o.ready).toBe(false); return o.problems.map((p: any) => [p.row, p.code]); };
    expect(ask(`${H}\nAlpha\t1\t2026-11-01\t100\nAlpha\t2\t2026-11-01\t-40\nAlpha\t3\t2026-11-01\t-50`, "neg")).toEqual([[2, "neg"], [3, "neg"]]);
    expect(ask(`${H}\nAlpha\t1\t2026-11-01\t100\nAlpha\t1\t2026-11-01\t100\nAlpha\t1\t2026-11-01\t100`, "dup")).toEqual([[2, "dup"], [3, "dup"]]);
    expect(ask(`${H}\nAlpha\t1\t2026-11-01\t100\n\t2\t2026-11-01\t100\n\t3\t2026-11-01\t100`, "fill")).toEqual([[2, "fill"], [3, "fill"]]);
    expect(ask(`${H}\nAlpha\t1\t2026-11-01\t1.250\nBravo Ltd\t2\t2026-11-01\t2.500`, "style")).toEqual([[1, "mixed"], [2, "mixed"]]);
    expect(ask(`${H}\nAlpha\t1\t05/11/2026\t100\nBravo Ltd\t2\t06/11/2026\t100`, "none", { order: { 2: "each" } })).toEqual([[1, "twodates"], [2, "twodates"]]);
    const done = read(`${H}\nAlpha\t1\t2026-11-01\t100\nAlpha\t2\t2026-11-01\t-40\nAlpha\t3\t2026-11-01\t-50`, { ...owe, neg: "each", rows: { 2: { pick: { neg: "credit" } }, 3: { skip: true } } }); expect(done.items.map((i: any) => i.v)).toEqual([100, -40]);
  });
  it("asks about one customer written joined, with a branch, in the other alphabet or under two numbers", () => {
    for (const [a, b] of [["Al Waha Trading", "Alwaha Trading Co."], ["الواحة للتجارة", "مؤسسة الواحه"], ["مؤسسة الواحة", "Al Waha Trading"], ["Horizon Contracting", "Horizon Contracting Jeddah"], ["Falcon Printing", "Falcon Prinitng"]]) expect(R.close(a, b)).toBe(true);
    for (const [a, b] of [["Alpha", "Bravo Ltd"], ["شركة النور", "مؤسسة الأفق"], ["Crown Steel", "Delta Works"], ["Phase 1", "Phase 2"]]) expect(R.close(a, b)).toBe(false);
    const g = sheet(col("Customer", "Alpha", "Alpha"), num.slice(0, 3), col("Due date", "2026-11-04", "2026-11-04"), amt.slice(0, 3), col("Customer ID", "C-1", "C-2")); expect(ids(read(g))).toEqual(["same"]);
    const id = read(g).questions[0].pairs[0].id; expect(new Set(read(g, { ...owe, same: { [id]: false } }).items.map((i: any) => i.key)).size).toBe(2);
  });
});

describe("collections reader: many random sheets", () => {
  const seeded = (n: number) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
  it("400 sheets in changing styles end exactly right, or with a question", () => {
    const rnd = seeded(7), int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1)); let done = 0;
    for (let t = 0; t < 400; t++) {
      const comma = rnd() < 0.4, mdy = rnd() < 0.3, names = ["Alpha", "Bravo Ltd", "Total Example Foods", "مثال الواحة"], truth: any[] = [];
      for (let i = 0, n = int(2, 9); i < n; i++) truth.push({ who: names[int(0, 3)], num: `N${i}`, v: int(1, 9_000_000) / 100, due: R.addDays(TODAY, int(-150, 60)) });
      const money = (v: number) => { const s = new Intl.NumberFormat("en-US", { minimumFractionDigits: v % 1 ? 2 : 0 }).format(v); return comma ? s.replace(/[.,]/g, c => (c === "." ? "," : ".")) : s; };
      const day = (d: string) => { const [y, m, x] = d.split("-"); return mdy ? `${m}/${x}/${y}` : `${x}/${m}/${y}`; };
      const text = [H, ...truth.map(x => [x.who, x.num, day(x.due), money(x.v)].join("\t")), ["Total", "", "", money(Math.round(truth.reduce((a, x) => a + x.v, 0) * 100) / 100)].join("\t")].join("\n");
      const ans: any = { ...owe, order: {}, same: {}, rows: {} }; let o = read(text, ans);
      for (let k = 0; k < 20 && !o.ready; k++) {
        const q = o.questions[0], p = o.problems[0]; if (q?.id === "style") ans.style = comma ? "comma" : "dot"; else if (q?.id === "order") ans.order[2] = mdy ? "mdy" : "dmy"; else if (q?.id === "same") q.pairs.forEach((x: any) => (ans.same[x.id] = false));
        else if (p?.code === "three") ans.rows[p.row] = { amount: truth[p.row - 1].v }; else if (p) ans.rows[p.row] = { ...ans.rows[p.row], ok: [...(ans.rows[p.row]?.ok ?? []), p.code] }; else break; o = read(text, ans);
      }
      expect(o.ready).toBe(true); expect(o.items.map((i: any) => [i.who, i.num, i.v, i.due])).toEqual(truth.map(x => [x.who, x.num, x.v, x.due])); done++;
    }
    expect(done).toBe(400);
  });
  it("the ready example reads to its own total in both languages", () => {
    for (const lang of ["ar", "en"]) { const o = R.read(X.grid(lang, false), X.answers(R, lang), X.day); expect(o.ready).toBe(true); expect(o.sums).toMatchObject([{ cur: "SAR", n: 9, sum: 156912.5, credits: -1150, who: 5 }]); expect(o.totals[0].ok).toBe(true); }
  });
});
