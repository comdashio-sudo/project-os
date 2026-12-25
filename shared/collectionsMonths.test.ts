// The second month: five pairs of made-up files, each with a payment, a new invoice, a promise, a dispute and a customer written another way. Every «what
// changed» line and every figure afterwards is held to the answer worked out by hand in collectionsMonths.json.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "../client/public/tools/collections/plan.js";
import "../client/public/tools/collections/reader.js";

const R = (globalThis as any).CollectReader, P = (globalThis as any).CollectPlan;
const pairs = JSON.parse(readFileSync(new URL("./collectionsMonths.json", import.meta.url), "utf8")) as any[];
const FIRST = "2026-11-30", SECOND = "2026-12-30";
const read = (rows: string[], answers: any, day: string) => {
  const r = R.read(R.delimited(rows.join("\n")), { rows: {}, same: {}, order: {}, swap: {}, ...answers }, day);
  expect({ questions: r.questions, problems: r.problems }).toEqual({ questions: [], problems: [] }); return r;
};
const sorted = (l: any[]) => l.map(x => JSON.stringify(x)).sort();

describe("the second month", () => {
  for (const index of [0, 1, 2, 3, 4]) it(pairs[index].name, () => {
    const c = pairs[index], items = P.identify(read(c.first, c.answers, FIRST).items);
    let led: any = { items, events: [], imports: [] };
    const find = (e: any) => items.find((i: any) => (e.num ? i.num === e.num : i.who === e.who));
    led.events = c.between.map((e: any) => (e.type === "reminded" ? { type: e.type, group: `${find(e).key}|${find(e).cur}`, stage: e.stage, date: "2026-12-01" } : { type: e.type, id: find(e).id, on: e.on, amount: e.amount, date: "2026-12-01" }));

    const r = read(c.second, c.answers, SECOND), alias: any = {};
    const next = () => { const now = P.identify(P.rekey(r.items, alias)), settled = P.rekey(r.settled, alias); return { now, settled, names: P.renamed(led, now, settled, R.close, {}) }; };
    expect(next().names.map((p: any) => [p.now.who, p.was.who])).toEqual(c.same); // asked, and only this
    next().names.forEach((p: any) => { alias[p.from] = { key: p.to, who: p.was.who }; });
    const { now, settled, names } = next(); expect(names).toEqual([]);

    const d = P.compare(led, now, SECOND, settled), want = { gone: [], kept: [], settled: [], less: [], more: [], moved: [], added: [], ...c.changes };
    expect(sorted(d.gone.map((o: any) => (want.gone[0]?.length === 3 ? [o.num, o.open, o.due] : [o.num, o.open])))).toEqual(sorted(want.gone));
    expect(sorted(d.kept.map((k: any) => [k.item.num, k.paid, k.file]))).toEqual(sorted(want.kept));
    expect(sorted(d.settled.map((o: any) => [o.num, o.open]))).toEqual(sorted(want.settled));
    expect(sorted(d.less.map((x: any) => [x.item.num, x.was, x.now]))).toEqual(sorted(want.less));
    expect(d.more).toEqual([]); expect(d.moved).toEqual([]);
    expect(sorted(d.added.map((i: any) => [i.num, i.v]))).toEqual(sorted(want.added));

    led = P.take(led, now, SECOND, { settled, alias, gone: Object.fromEntries(d.gone.map((o: any) => [o.id, c.gone[o.num]])), kept: Object.fromEntries(d.kept.map((k: any) => [k.item.id, c.kept])) });
    const T = P.today(led, SECOND);
    expect(Object.fromEntries(T.totals.map((t: any) => [t.cur, { open: t.open, overdue: t.overdue }]))).toEqual(c.after);
    expect(sorted(T.customers.filter((x: any) => x.open > 0).map((x: any) => [x.who, x.open, x.overdue]))).toEqual(sorted(c.customers));
    const states = P.state(led, SECOND); for (const [num, state] of Object.entries(c.states ?? {})) expect([num, states.filter((i: any) => i.num === num).every((i: any) => i.state === state)]).toEqual([num, true]);
    if (c.reminded) expect(T.customers.find((x: any) => x.who === c.reminded[0]).sent).toBe(c.reminded[1]);
    expect(T.disputed).toHaveLength(1); // a disputed line stays out of every message
    // a third file, the same as the second: nothing changed, and the other spelling is not asked about again
    const third = P.identify(P.rekey(r.items, led.alias)), again = P.compare(led, third, SECOND, P.rekey(r.settled, led.alias));
    expect(P.renamed(led, third, P.rekey(r.settled, led.alias), R.close, led.no)).toEqual([]);
    expect([again.added, again.less, again.more, again.moved, again.gone.filter((o: any) => o.state !== "paid")].map(l => l.length)).toEqual([0, 0, 0, 0, 0]);
  });
});
