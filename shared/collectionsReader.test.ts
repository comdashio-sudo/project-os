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
