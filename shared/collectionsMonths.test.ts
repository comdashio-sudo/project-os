// The second month: five pairs of made-up files, each with a payment, a new invoice, a promise, a dispute and a customer written another way. Every «what
// changed» line and every figure afterwards is held to the answer worked out by hand in collectionsMonths.json.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "../client/public/tools/collections/plan.js";
import "../client/public/tools/collections/reader.js";

const R = (globalThis as any).CollectReader, P = (globalThis as any).CollectPlan;
const pairs = JSON.parse(readFileSync(new URL("./collectionsMonths.json", import.meta.url), "utf8")) as any[];
const FIRST = "2026-11-30", SECOND = "2026-12-30";
const place1 = (r: any) => P.place({ items: [], events: [], imports: [] }, r.items, r.settled, R.close, {}, r.split, r.flat);
const read = (rows: string[], answers: any, day: string) => {
  const r = R.read(R.delimited(rows.join("\n")), { rows: {}, same: {}, order: {}, swap: {}, ...answers }, day);
  expect({ questions: r.questions, problems: r.problems }).toEqual({ questions: [], problems: [] }); return r;
};
const sorted = (l: any[]) => l.map(x => JSON.stringify(x)).sort();

describe("the second month", () => {
  for (const index of [0, 1, 2, 3, 4]) it(pairs[index].name, () => {
    const c = pairs[index], first = place1(read(c.first, c.answers, FIRST)), items = first.items;
    let led: any = { items, events: [], imports: [], people: first.people, split: first.split, flat: first.flat };
    const find = (e: any) => items.find((i: any) => (e.num ? i.num === e.num : i.who === e.who));
    led.events = c.between.map((e: any) => (e.type === "reminded" ? { type: e.type, group: `${find(e).key}|${find(e).cur}`, stage: e.stage, date: "2026-12-01" } : { type: e.type, id: find(e).id, on: e.on, amount: e.amount, date: "2026-12-01" }));

    const r = read(c.second, c.answers, SECOND), alias: any = {};
    const next = () => P.place(led, r.items, r.settled, R.close, { alias, no: {} }, r.split, r.flat);
    expect(next().asks.map((q: any) => [q.now.who, q.was.map((o: any) => o.who).join()])).toEqual(c.same); // asked, and only this
    next().asks.forEach((q: any) => { alias[q.id] = q.was[0].key; });
    const { items: now, settled, asks, people, split, flat } = next(); expect(asks).toEqual([]);

    const d = P.compare(led, now, SECOND, settled), want = { gone: [], kept: [], settled: [], less: [], more: [], moved: [], added: [], ...c.changes };
    expect(sorted(d.gone.map((o: any) => (want.gone[0]?.length === 3 ? [o.num, o.open, o.due] : [o.num, o.open])))).toEqual(sorted(want.gone));
    expect(sorted(d.kept.map((k: any) => [k.item.num, k.paid, k.file]))).toEqual(sorted(want.kept));
    expect(sorted(d.settled.map((o: any) => [o.num, o.open]))).toEqual(sorted(want.settled));
    expect(sorted(d.less.map((x: any) => [x.item.num, x.was, x.now]))).toEqual(sorted(want.less));
    expect(d.more).toEqual([]); expect(d.moved).toEqual([]);
    expect(sorted(d.added.map((i: any) => [i.num, i.v]))).toEqual(sorted(want.added));

    led = P.take(led, now, SECOND, { settled, alias, people, split, flat, gone: Object.fromEntries(d.gone.map((o: any) => [o.id, c.gone[o.num]])), kept: Object.fromEntries(d.kept.map((k: any) => [k.item.id, c.kept])) });
    const T = P.today(led, SECOND);
    expect(Object.fromEntries(T.totals.map((t: any) => [t.cur, { open: t.open, overdue: t.overdue }]))).toEqual(c.after);
    expect(sorted(T.customers.filter((x: any) => x.open > 0).map((x: any) => [x.who, x.open, x.overdue]))).toEqual(sorted(c.customers));
    const states = P.state(led, SECOND); for (const [num, state] of Object.entries(c.states ?? {})) expect([num, states.filter((i: any) => i.num === num).every((i: any) => i.state === state)]).toEqual([num, true]);
    if (c.reminded) expect(T.customers.find((x: any) => x.who === c.reminded[0]).sent).toBe(c.reminded[1]);
    expect(T.disputed).toHaveLength(1); // a disputed line stays out of every message
    // a third file, the same as the second: nothing changed, and the other spelling is not asked about again
    const third = P.place(led, r.items, r.settled, R.close, { alias: led.alias }, r.split, r.flat), again = P.compare(led, third.items, SECOND, third.settled);
    expect(third.asks).toEqual([]);
    expect([again.added, again.less, again.more, again.moved, again.gone.filter((o: any) => o.state !== "paid")].map(l => l.length)).toEqual([0, 0, 0, 0, 0]);
  });
});

// Customers who share one name: who is who comes from the record, not from whoever happens to be in this month's file.
describe("customers of one name, month after month", () => {
  const HEAD = "Cust Code,Customer,Invoice No,Due Date,Balance,Status";
  const base = { who: 1, num: 2, date: { col: 3, kind: "due" }, owe: { col: 4, minus: -1 }, status: 5, words: ["open", "paid"], closed: ["paid"], cur: "SAR", order: { 3: "ymd" }, rest: [] };
  const line = (code: string, inv: string, due: string, v: number, st = "Open", who = "Sample Noor") => [code, who, inv, due, v, st].join();
  /** Plays the months one after the other; `tell` answers a question with the code of the customer it is, or null for a new one. */
  const play = (months: string[][], tell: (q: any) => string | null = () => { throw new Error("nothing to ask"); }, head = HEAD, split = true) => {
    let led: any = { items: [], events: [], imports: [] }; const seen: any[] = [], asked: any[] = [];
    months.forEach((rows, m) => {
      const day = P.addDays("2026-10-31", m * 30), grid = R.delimited([head, ...rows].join("\n")), answers: any = { rows: {}, same: {}, swap: {}, ...base, apart: split ? { 0: "split" } : {} };
      let r = R.read(grid, answers, day); if (r.questions[0]?.id === "rest") { answers.rest = r.questions[0].cols.map((c: any) => c.i); r = R.read(grid, answers, day); }
      while (r.problems[0]?.code === "whose") { const p = r.problems[0]; answers.rows[p.row] = { whose: { [p.col]: p.values[0].key } }; r = R.read(grid, answers, day); }
      expect({ m, questions: r.questions, problems: r.problems }).toEqual({ m, questions: [], problems: [] });
      const alias: any = { ...led.alias }, no: any = {}; let p: any;
      for (let i = 0; i < 9; i++) {
        p = P.place(led, r.items, r.settled, R.close, { alias, no }, r.split, r.flat); const q = p.asks[0]; if (!q) break;
        const label = (o: any) => `${o.who} ${o.mark}`; expect(q.was.map(label)).not.toContain(label(q.now)); asked.push([m, label(q.now), q.was.map((o: any) => o.mark)]);
        const code = tell(q), to = q.was.find((o: any) => o.mark === code); if (to) alias[q.id] = to.key; else q.was.forEach((o: any) => { no[`${q.id}|${o.key}`] = 1; });
      }
      expect(p.asks).toEqual([]);
      const d = P.compare(led, p.items, day, p.settled);
      led = P.take(led, p.items, day, { settled: p.settled, alias, people: p.people, split: p.split, flat: p.flat, gone: Object.fromEntries(d.gone.map((o: any) => [o.id, "paid"])) });
      seen.push({ open: Object.fromEntries(P.today(led, day).customers.filter((c: any) => c.open > 0).map((c: any) => [`${c.who} ${c.mark}`.trim(), c.open])), gone: d.gone.map((o: any) => o.num), settled: d.settled.map((o: any) => o.num), keys: Object.fromEntries(P.today(led, day).customers.map((c: any) => [c.mark, c.key])) });
    });
    return { seen, asked, led };
  };
  const C1 = line("C1", "INV-1", "2026-10-10", 100), C2 = line("C2", "INV-2", "2026-10-12", 200), C3 = line("C3", "INV-3", "2026-10-15", 300), paid = (l: string) => l.replace("Open", "Paid");

  it("the one who pays in full, shown paid in the file: no question, nothing missing, and the other keeps the code beside the name", () => {
    const { seen, asked } = play([[C1, C3], [C1, paid(C3)]]);
    expect(asked).toEqual([]); expect(seen[1]).toMatchObject({ open: { "Sample Noor C1": 100 }, gone: [], settled: ["INV-3"] });
  });
  it("three of one name, and any one of them leaves without a line", () => {
    for (const [out, open] of [[C1, { "Sample Noor C2": 200, "Sample Noor C3": 300 }], [C2, { "Sample Noor C1": 100, "Sample Noor C3": 300 }], [C3, { "Sample Noor C1": 100, "Sample Noor C2": 200 }]] as const) {
      const { seen, asked } = play([[C1, C2, C3], [C1, C2, C3].filter(l => l !== out)]); expect(asked).toEqual([]); expect(seen[1].open).toEqual(open); expect(seen[1].gone).toEqual([out.split(",")[2]]);
    }
  });
  it("both leave, and one comes back in month three with a new invoice: their own key and label, not the other's", () => {
    const { seen, asked } = play([[C1, C3], [paid(C1), paid(C3), line("C9", "INV-9", "2026-11-20", 50, "Open", "Example Bay")], [line("C3", "INV-7", "2026-12-20", 70)]]);
    expect(asked).toEqual([]); expect(seen[1].open).toEqual({ "Example Bay": 50 }); expect(seen[2].open).toEqual({ "Sample Noor C3": 70 }); expect(seen[2].keys.C3).toBe(seen[0].keys.C3);
  });
  it("one is left and pays, then a third of the same name turns up: a new customer, never merged with the ones on record", () => {
    const { seen, asked } = play([[C1, C3], [C1, paid(C3)], [C1, line("C5", "INV-8", "2026-12-20", 80)]]);
    expect(asked).toEqual([]); expect(seen[2].open).toEqual({ "Sample Noor C1": 100, "Sample Noor C5": 80 });
  });
  it("one customer on record and a new code under the same name: asked once, and each answer holds", () => {
    const rows = [[C1], [line("C2", "INV-5", "2026-11-20", 40)]];
    const two = play(rows, () => null, HEAD, false); expect(two.asked).toEqual([[1, "Sample Noor C2", ["C1"]]]); expect(two.seen[1].open).toEqual({ "Sample Noor C2": 40 });
    const one = play(rows, () => "C1", HEAD, false); expect(Object.keys(one.seen[1].keys)).toHaveLength(1);
  });
  it("a line whose code is missing: placed by its invoice when the record has it, asked about when it doesn't", () => {
    const { seen, asked } = play([[C1, C3], [C1.replace("C1,", ","), line("", "INV-6", "2026-11-20", 60)]], () => "C3");
    expect(asked).toHaveLength(1); expect(asked[0][2].sort()).toEqual(["C1", "C3"]); expect(seen[1].open).toEqual({ "Sample Noor C1": 100, "Sample Noor C3": 60 });
  });
  it("the code column under another heading next month still tells them apart", () => {
    let led: any = { items: [], events: [], imports: [] };
    [HEAD, HEAD.replace("Cust Code", "Account No")].forEach((head, m) => {
      const r = R.read(R.delimited([head, ...(m ? [C3] : [C1, C3])].join("\n")), { rows: {}, same: {}, swap: {}, ...base, apart: { 0: "split" } }, "2026-11-30"), p = P.place(led, r.items, r.settled, R.close, {}, r.split, r.flat);
      expect(p.asks).toEqual([]); if (m) expect(p.items.map((i: any) => [i.key, i.mark])).toEqual([[led.items[1].key, "C3"]]); led = P.take(led, p.items, "2026-11-30", { people: p.people, split: p.split, flat: p.flat });
    });
  });
});

// A generated family: two or three customers of one name who are open, paid in full, or only on record, over four months, with codes left out here and there.
it("no line without a code is ever placed silently while its name has two owners, and every total is the truth", () => {
  let s = 7; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1)), yes = (p: number) => rnd() < p;
  let met = 0, byRecord = 0, asked = 0;
  for (let t = 0; t < 250; t++) {
    let led: any = { items: [], events: [], imports: [] }, seen: any = { apart: { 0: "split" } }, n = 0; const open: any[] = [], key: Record<string, string> = {}, onRecord = new Set<string>(), people = ["C1", "C2", ...(yes(0.5) ? ["C3"] : [])];
    for (let m = 0; m < 4; m++) {
      const day = P.addDays("2026-09-30", m * 30), rows: any[] = [];
      for (let i = open.length; i--;) if (yes(0.5)) { const x = open.splice(i, 1)[0]; if (yes(0.6)) rows.push({ ...x, st: "Paid" }); }
      for (const p of people) { if (yes(m ? 0.4 : 0.6)) open.push({ p, num: `INV-${++n}`, v: int(5000, 90000) / 100, due: P.addDays(day, int(-60, 20)) }); if (yes(0.25)) rows.push({ p, num: `INV-${++n}`, v: int(5000, 90000) / 100, due: P.addDays(day, -20), st: "Paid" }); }
      rows.push(...open.map(x => ({ ...x, st: "Open" }))); if (!open.length) continue;
      const start = !led.imports.length; if (start) for (const p of people) if (!rows.some(r => r.p === p)) rows.push({ p, num: `INV-${++n}`, v: 100, due: day, st: "Paid" });
      rows.forEach(r => { r.bare = (!start || rows.filter(o => o.p === r.p && !o.bare).length > 1) && yes(0.35); });
      const grid = R.delimited(["Cust Code,Customer,Invoice No,Due Date,Balance,Status", ...rows.map(r => [r.bare ? "" : r.p, "Sample Noor", r.num, r.due, r.v, r.st].join())].join("\n"));
      const a: any = { rows: {}, same: {}, order: { 3: "ymd" }, swap: {}, who: 1, num: 2, date: { col: 3, kind: "due" }, owe: { col: 4, minus: -1 }, status: 5, words: ["open", "paid"], closed: ["paid"], cur: "SAR", rest: [], ...seen, record: Object.values(P.people(led)).map((p: any) => ({ who: p.who, tags: p.tags })) };
      const told = new Set<number>(); let r: any;
      for (let k = 0; k < 40; k++) { r = R.read(grid, a, day); if (r.ready) break; expect(r.questions).toEqual([]); const p = r.problems[0]; expect(p.code).toBe("whose"); const v = p.values.find((x: any) => x.text === rows[p.row - 1].p); expect(v, `${rows[p.row - 1].p} is offered`).toBeTruthy(); a.rows[p.row] = { whose: { 0: v.key } }; told.add(p.row); }
      const alias: any = { ...led.alias }, no: any = {}; let p: any;
      for (let k = 0; k < 20; k++) { p = P.place(led, r.items, r.settled, R.close, { alias, no }, r.split, r.flat); const q = p.asks[0]; if (!q) break; const mine = p.items.filter((i: any) => i.key === q.now.key), who = rows[mine[0].row - 1].p, to = q.was.find((o: any) => o.mark === who || o.key === key[who]); expect(to, `${who} is offered`).toBeTruthy(); mine.forEach((i: any) => told.add(i.row)); alias[q.id] = to.key; }
      rows.forEach((x, i) => { if (!x.bare || x.st === "Paid") return; const owners = new Set([...onRecord, ...rows.filter(o => !o.bare).map(o => o.p)]); if (owners.size < 2) return; met++; const known = Object.values(P.people(led)).some((o: any) => `SAR|n:${x.num.toLowerCase()}` in o.nums); if (told.has(i + 1)) asked++; else { expect(known, `month ${m}, ${x.num}: placed without a question`).toBe(true); byRecord++; } });
      rows.forEach(x => { if (!x.bare) onRecord.add(x.p); }); for (const i of p.items) { const who = rows[i.row - 1].p; expect(key[who] ?? i.key).toBe(i.key); key[who] = i.key; }
      const d = P.compare(led, p.items, day, p.settled); led = P.take(led, p.items, day, { settled: p.settled, alias, people: p.people, split: p.split, flat: p.flat, gone: Object.fromEntries(d.gone.map((o: any) => [o.id, o.state === "paid" ? "drop" : "paid"])) });
      const want: Record<string, number> = {}; open.forEach(x => { want[key[x.p]] = Math.round(((want[key[x.p]] ?? 0) + x.v) * 100) / 100; });
      expect(Object.fromEntries(P.today(led, day).customers.filter((c: any) => c.open > 0).map((c: any) => [c.key, c.open]))).toEqual(want);
    }
  }
  expect(met).toBeGreaterThan(150); expect(asked).toBeGreaterThan(100); expect(asked + byRecord).toBe(met);
});
