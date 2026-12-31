// Report Factory (client/public/tools/report-factory): files read by a set-up made once, periods closed and never written again, and what a later file says of an
// old one carried as a correction. Every figure is worked out here a second way, from the made-up sales themselves.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

/* eslint-disable @typescript-eslint/no-explicit-any */
const at = "client/public/tools/", box: any = { console, Intl };
box.globalThis = box;
const load = (file: string) => { const module = { exports: {} as any }; runInNewContext(`(function(module,exports){${readFileSync(at + file, "utf8")}\n})`, box)(module, module.exports); return module.exports; };
load("collections/reader.js"); const T = load("report-factory/table.js"), G = load("report-factory/ledger.js"), W = load("report-factory/words.js");
load("feasibility-builder/office.js"); load("feasibility-builder/study.js"); const F = load("report-factory/files.js"), X = load("report-factory/example.js"), K = T.K;
box.TextEncoder = TextEncoder;

const text = (v: string) => (v ? { k: "s", v, w: v } : { k: "", v: "", w: "" }), num = (v: number) => ({ k: "n", v, w: String(v) });
const settle = (grid: any, set: any, today: string, how: (ask: any) => any, ans: any = {}) => { let o: any; for (let i = 0; i < 20; i++) { o = T.read(grid, set, ans, today, {}); if (!o.asks.length) return { o, ans }; for (const a of o.asks) ans[a.id] = how(a); } throw new Error("still asking"); };
const total = (lines: any[], k = 0) => lines.reduce((t, x) => t + x.s[k], 0);

describe("report factory", () => {
  it("the example: two questions, the late February sale is a correction, and February as sent stays as it was", () => {
    for (const l of ["ar", "en"]) {
      const set = X.set(l); let book: any = { v: 1, set, closed: [] };
      for (const id of ["2026-01", "2026-02"]) book = G.close(book, { id, lines: X.lines(id, l), fixes: [] }, "2026-03-02", {});
      const before = JSON.stringify(book.closed), asked: string[] = [], { o } = settle(X.grid(l), set, X.today, a => { asked.push(a.kind); return a.kind === "col" ? a.from[0].key : "a"; });
      expect(asked).toEqual(["col", "same"]); expect(o.lines.length + o.left.length).toBe(o.rows); expect(o.left.map((x: any) => x.why)).toEqual(["total"]);
      const taught = T.taught(set, o.learn), s = G.sort({ ...book, set: taught }, o.lines, X.today); expect(s.next).toBe("2026-03"); expect(s.old).toHaveLength(1); expect(s.old[0]).toMatchObject({ id: "2026-02", part: true, ask: false });
      const job = { id: "2026-03", lines: s.in["2026-03"], fixes: [G.correction(s.old[0], "late")], print: s.print }, rep = G.report({ ...book, set: taught }, job), march = X.lines("2026-03", l), feb = X.lines("2026-02", l);
      expect(rep.now.s[0]).toBe(total(march)); expect(rep.now.was.s[0]).toBe(total(feb) + 1250 * K); expect(rep.fixes[0]).toMatchObject({ of: "2026-02", was: [total(feb), total(feb, 1)], now: [total(feb) + 1250 * K, total(feb, 1) + 5 * K], sent: [total(feb), total(feb, 1)] });
      for (const g of rep.now.groups) expect(g.reduce((t: number, x: any) => t + x.s[0] - x.was.s[0], 0)).toBe(rep.now.s[0] - rep.now.was.s[0]);
      const shut = G.close({ ...book, set: taught }, job, X.today, {}); expect(JSON.stringify(shut.closed.slice(0, 2))).toBe(before); expect(() => G.close(shut, job, X.today, {})).toThrow("closed"); expect(G.sort(shut, o.lines, X.today).again).toBe("2026-03");
      const words = W.blocks(rep, taught, { lang: l, title: "T", issued: X.today, left: o.left, file: "f.xlsx", cur: "SAR" }), make = () => [F.word(words, { lang: l, foot: "T" }), F.book({ rep, lines: job.lines, prev: rep.prev.lines, set: taught, lang: l, title: "T" })].map(b => Buffer.from(b).toString("base64")); expect(make()).toEqual(make());
      const [key, by] = ["figures", "group"].map(as => words.find((b: any) => b.as === as)), chart = words.find((b: any) => b.t === "chart"); expect(key.rows.map((r: any) => r[0])).toEqual(rep.w.map((c: any) => c.label)); // a count of lines is no figure of the shop's
      expect(by.head.at(-1)).toBe(l === "en" ? "Quantity (March)" : "الكمية (مارس)"); expect(chart.vals).toEqual(rep.series.map((x: any) => x.s[0] / K)); expect(F.bars({ ...chart, ar: l === "ar" })).toContain('<c:showVal val="1"/>');
    }
  });
  it("names: spaces, case and letter forms are one name; a mark that can tell two apart keeps them apart", () => {
    const same = [["فرع  الريـاض", "فرع الرياض"], ["قهوة", "قهوه"], ["Branch-A", "branch a"], ["١٢", "12"]], two = [["Water 1.5L", "Water 15L"], ["C", "C++"], ["C#", "C++"], ["Café", "Cafe"], ["店A", "市A"], ["A&B", "AB"], ["Room 1 2", "Room 12"], ["*", "-"]];
    for (const [a, b] of same) expect(T.key(a), `${a} ${b}`).toBe(T.key(b)); for (const [a, b] of two) expect(T.key(a), `${a} ${b}`).not.toBe(T.key(b));
    for (const [a, b] of [["فرع الرياض", "الرياض"], ["فرع الرياض", "فرع الرياظ"], ["Khobar Branch", "Khobar"]]) expect(T.alike(a, b), `${a} ${b}`).toBe(true); for (const [a, b] of [["Branch A", "Branch B"], ["فرع 1", "فرع 2"], ["Water 1.5L", "Water 15L"], ["جدة", "الدمام"]]) expect(T.alike(a, b), `${a} ${b}`).toBe(false);
  });
  it("150 made-up shops: totals, groups and corrections over a year equal the sales themselves, and no line of a file goes missing", () => {
    let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, between = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1)), B = ["جدة", "Riyadh", "Water 1.5L", "Water 15L", "", "الدمام"];
    for (let shop = 0; shop < 150; shop++) {
      const set: any = { every: "month", weekStart: 0, cur: "", title: "t", cols: [["v", "المبلغ", "sum"], ["g", "الفرع", "group"], ["d", "التاريخ", "date"]].map(([, name, use]) => ({ key: box.CollectReader.fold(name), name, label: name, use, good: 1 })), alias: [], apart: {}, fill: { [box.CollectReader.fold("الفرع")]: "blank" }, targets: [] };
      let book: any = { v: 1, set, closed: [] }; const truth: Record<string, [string, number, string][]> = {}, start = between(1, 12);
      for (let m = 0; m < 4; m++) {
        const id = G.shift(`2025-${String(start).padStart(2, "0")}`, m), end = G.end(id); truth[id] = Array.from({ length: between(4, 25) }, () => [`${id}-${String(between(1, 27)).padStart(2, "0")}`, between(-900, 90000) / 100, B[between(0, 5)]]); truth[id].push([end, 5, "جدة"]);
        const old = m && rnd() < 0.6 ? G.shift(id, -between(1, m)) : null, was = old ? Math.round(truth[old].reduce((t, x) => t + x[1], 0) * 100) : 0; if (old) { if (rnd() < 0.5) truth[old].push([`${old}-09`, 77.25, "Riyadh"]); else truth[old][0][1] += 10; }
        const sales = Object.values(truth).flat(), grid = [[text("التاريخ"), text("الفرع"), text("المبلغ")], ...sales.map(([d, v, b]) => [text(d), text(b), num(v)]), [text("المجموع"), text(""), num(Math.round(sales.reduce((t, x) => t + x[1], 0) * 100) / 100)]];
        const { o } = settle(grid, book.set, "2027-12-31", a => (a.kind === "twice" ? "both" : a.kind === "totals" ? "out" : a.kind === "same" ? "no" : "?")); expect(o.lines.length + o.left.length).toBe(sales.length + 1); book = { ...book, set: T.taught(book.set, o.learn) };
        const s = G.sort(book, o.lines, "2027-12-31"); expect(s.next).toBe(id); expect(s.old.map((x: any) => x.id)).toEqual(old ? [old] : []);
        const job = { id, lines: s.in[id], fixes: s.old.map((x: any) => G.correction(x, "whole")), print: s.print }, rep = G.report(book, job), cents = (list: [string, number, string][]) => Math.round(list.reduce((t, x) => t + x[1], 0) * 100) * K / 100;
        expect(rep.now.s[0]).toBe(cents(truth[id])); if (m) expect(rep.now.was.s[0]).toBe(cents(truth[G.shift(id, -1)])); if (old) { expect(rep.fixes[0].was[0]).toBe(was * K / 100); expect(rep.fixes[0].now[0]).toBe(cents(truth[old])); }
        for (const b of new Set(truth[id].map(x => x[2]))) expect(rep.now.groups[0].find((x: any) => x.name === b)?.s[0], b).toBe(cents(truth[id].filter(x => x[2] === b)));
        const kept = JSON.stringify(book.closed); book = G.close(book, job, id, {}); expect(JSON.stringify(book.closed.slice(0, -1))).toBe(kept);
      }
    }
  });
  it("asks and never guesses: a day that reads two ways, two currencies, a mark that reads two ways", () => {
    const set: any = { every: "month", cols: [["التاريخ", "date"], ["المبلغ", "sum"]].map(([name, use]) => ({ key: box.CollectReader.fold(name), name, label: name, use })), alias: [], apart: {}, fill: {}, targets: [] }, ask = (rows: string[][]) => T.read([["التاريخ", "المبلغ"], ...rows].map(r => r.map(text)), set, {}, "2027-01-01", {});
    expect(ask([["03/04/2026", "10"], ["05/04/2026", "20"]]).asks.map((a: any) => a.kind)).toContain("order"); expect(ask([["13/04/2026", "10 SAR"], ["14/04/2026", "20 USD"]]).asks.map((a: any) => a.kind)).toContain("cur"); expect(ask([["13/04/2026", "1.234"], ["14/04/2026", "5.678"]]).asks.map((a: any) => a.kind)).toContain("mark");
    const own = (rows: string[][], more: any, ans: any = {}) => T.read([["التاريخ", "الفرع", "الوحدة", "الكمية"], ...rows].map(r => r.map(text)), { ...set, ...more, cols: [["التاريخ", "date"], ["الفرع", "group"], ["الوحدة", "skip"], ["الكمية", "sum"]].map(([name, use]) => ({ key: box.CollectReader.fold(name), name, label: name, use, unit: "" })) }, ans, "2027-01-01", {});
    const kg = [["13/04/2026", "جدة", "كجم", "10"], ["14/04/2026", "جدة", "كرتون", "3"], ["15/04/2026", "Riyadh", "كجم", "4"]]; expect(own(kg, {}).asks.map((a: any) => a.kind), "kilos and boxes").toEqual(["unit"]); const only = own(kg, {}, { unit: T.key("كجم") }); expect(total(only.lines)).toBe(14 * K); expect(only.left[0].why).toBe("unit"); expect(own(kg, {}, { unit: "all" }).mixed).toEqual(["كجم", "كرتون"]);
    const usd = [["13/04/2026", "10"], ["14/04/2026", "20 USD"], ["15/04/2026", "5"]], read = (ans: any) => T.read([["التاريخ", "المبلغ"], ...usd].map(r => r.map(text)), { ...set, cur: "SAR" }, ans, "2027-01-01", {}); expect(read({}).asks.map((a: any) => a.kind), "one line in dollars among riyals").toEqual(["cur"]); expect(total(read({ cur: "SAR" }).lines)).toBe(15 * K);
    for (const o of [ask([["03/04/2026", "10"], ["05/04/2026", "20"]])]) expect(o.lines).toEqual([]);
    const weeks = Array.from({ length: 7 }, (_, i) => [{ k: "d", v: `2026-0${i + 1}-11`, w: "" }, num(5 + i)]); expect(T.read([[text("التاريخ"), text("المبلغ")], ...weeks], set, {}, "2027-01-01", {}).asks.map((a: any) => a.kind), "1 to 7 November with day and month changed over").toContain("swap");
  });
  it("cancelled and returned lines are asked about once, remembered, and never taken off twice", () => {
    const set = { title: "t", every: "month", weekStart: 0, cur: "SAR", cols: [{ key: "رقم الطلب", name: "رقم الطلب", use: "skip" }, { key: "التاريخ", name: "التاريخ", use: "date" }, { key: "المبلغ", name: "المبلغ", use: "sum", unit: "cur" }, { key: "الفرع", name: "الفرع", use: "group" }, { key: "الحاله", name: "الحالة", use: "skip" }], alias: [], apart: {}, fill: {}, targets: [null] };
    const day = (d: number) => ({ k: "d", v: `2026-11-${String(d).padStart(2, "0")}`, w: `2026-11-${d}` }), row = (id: number, d: number, v: number, b: string, st: string) => [num(id), day(d), num(v), text(b), text(st)], head = ["رقم الطلب", "التاريخ", "المبلغ", "الفرع", "الحالة"].map(text);
    const grid = [head, row(1001, 1, 100, "العليا", "مكتمل"), row(1002, 2, 200, "العليا", "مسترجع"), row(1003, 3, 300, "النخيل", "ملغي"), row(1004, 4, 400, "النخيل", "غير مسترجع"), row(1005, 5, 500, "العليا", "مسترجع"), row(1005, 6, -500, "العليا", "مسترجع"), row(1006, 7, 50, "النخيل", "")];
    const first = T.read(grid, set, {}, "2026-12-31", {}), ask = first.asks.find((a: any) => a.kind === "state"); expect(ask).toMatchObject({ id: "state:الحاله", pairs: 1 }); expect(ask.words.map((w: any) => [w.name, w.n, w.s / K])).toEqual([["مسترجع", 1, 200], ["ملغي", 1, 300]]); expect(first.lines).toEqual([]);
    const run = (v: string, st: any = set, g: any = grid) => T.read(g, st, { [ask.id]: v, "fill:الفرع": "blank" }, "2026-12-31", {}), sum = (o: any) => total(o.lines) / K;
    expect([run("out"), run("in"), run(ask.words[0].key), run(ask.words[1].key)].map(sum)).toEqual([550, 1050, 850, 750]); const o = run("out"); expect(o.left.map((x: any) => [x.row, x.why])).toEqual([[3, "state"], [4, "state"]]); expect(o.lines.length + o.left.length).toBe(o.rows);
    const taught = T.taught(set, o.learn), again = T.read(grid, taught, {}, "2026-12-31", {}); expect(again.asks).toEqual([]); expect(sum(again)).toBe(550); expect(T.read(grid.concat([row(1007, 8, 70, "العليا", "مرفوض")]), taught, {}, "2026-12-31", {}).asks.map((a: any) => a.words.map((w: any) => w.name))).toEqual([["مرفوض"]]);
    const flag = [head.slice(0, 4).concat([text("ملغي؟")]), ...[["نعم", 100], ["لا", 200], ["", 300]].map(([f, v], i) => row(2000 + i, i + 1, v as number, "العليا", f as string))], fs = { ...set, cols: set.cols.slice(0, 4).concat([{ key: "ملغي", name: "ملغي؟", use: "skip" }]) }; expect(T.read(flag, fs, {}, "2026-12-31", {}).asks.map((a: any) => [a.kind, a.words[0].n])).toEqual([["state", 1]]);
  });
  it("a line not finished yet, a balance brought forward and a year written first are not taken in silence", () => {
    const set = { title: "t", every: "month", weekStart: 0, cur: "SAR", cols: [["التاريخ", "date"], ["المبلغ", "sum"], ["الفرع", "group"], ["حاله الطلب", "skip"]].map(([key, use]) => ({ key, name: key, use, unit: use === "sum" ? "cur" : undefined })), alias: [], apart: {}, fill: {}, targets: [null] }, head = ["التاريخ", "المبلغ", "الفرع", "حالة الطلب"];
    const go = (rows: string[][], ans: any = {}, st: any = set) => T.read([head, ...rows].map(r => r.map(text)), st, ans, "2026-12-31", {}), rows = [["2026-11-01", "100", "أ", "تم التوصيل"], ["2026-11-02", "200", "أ", "لم يتم الاستلام"], ["2026-11-03", "300", "ب", "ملغي من قبل العميل بعد الشحن"], ["2026-11-04", "400", "ب", "قيد التنفيذ"]];
    const asks = go(rows).asks; expect(asks.map((a: any) => [a.id, !!a.late, a.words.map((w: any) => w.name)])).toEqual([["state:حاله الطلب", false, ["ملغي من قبل العميل بعد الشحن"]], ["late:حاله الطلب", true, ["لم يتم الاستلام", "قيد التنفيذ"]]]);
    const run = (a: string, b: string) => go(rows, { [asks[0].id]: a, [asks[1].id]: b }), sum = (o: any) => total(o.lines) / K; expect([run("out", "in"), run("out", "out"), run("in", "in")].map(sum)).toEqual([700, 100, 1000]); expect(run("out", "out").left.map((x: any) => x.why).sort()).toEqual(["late", "late", "state"]);
    const taught = T.taught(set, run("out", "in").learn); expect(go(rows, {}, taught).asks).toEqual([]); expect(sum(go(rows, {}, taught))).toBe(700);
    const carried = [["2026-11-01", "5000", "رصيد سابق", ""], ["2026-11-02", "200", "ب", ""], ["2026-11-03", "50", "أ", ""]]; expect(go(carried).asks.map((a: any) => a.id)).toEqual(["line:2"]); expect(sum(go(carried, { "line:2": "out" }))).toBe(250); expect(go(carried, { "line:2": "out" }).left[0].why).toBe("moved");
    expect(go([["26-11-01", "100", "أ", ""], ["26-11-02", "300", "ب", ""]]).lines.map((x: any) => x.d)).toEqual(["2026-11-01", "2026-11-02"]);
  });
  it("a heading that counts in thousands or millions is said in the figures", () => {
    expect(["المبيعات (بالألف)", "المبيعات بالآلاف", "Sales (SAR '000)", "Sales in thousands", "الإيراد (بالمليون)", "Revenue (SAR mn)", "المبيعات", "ألفا للعطور", "Sales 1000 g"].map(x => W.scale(x))).toEqual(["k", "k", "k", "k", "m", "m", "", "", ""]);
  });
});
