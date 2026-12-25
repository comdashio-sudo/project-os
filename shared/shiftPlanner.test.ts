// The Shift Planner on a team its owner typed: the engine against weeks whose best answer is proven, the rules checked here by hand and not by the tool's own checker, and
// the team as it is written, kept and read back (client/public/tools/shift-planner/engine.js and team.js).
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Cell = { s: string; r: string } | null;
type Plan = Record<string, Cell[]>;
type Shift = { id: string; start: number; end: number; brk: number };
type Person = { id: string; roles: string[]; off: number[]; leave: number[]; not: string[]; max: number; wish: string | null };
type Tail = Record<string, { day: number; end: number; run: number }>;
type Week = { days: number; shifts: Shift[]; staff: Person[]; need: Record<string, Record<string, number[]>>; rules: { rest: number; run: number }; prev: Tail };
type Check = { clashes: { kind: string; id: string; day: number | null; gap?: number; from?: number; run?: number }[]; missing: number; need: number; met: number };
type Engine = {
  fill: (w: Week, keep?: Plan | null) => Plan; best: (w: Week, keep?: Plan | null) => { plan: Plan; open: number; least: number }; least: (w: Week) => number; check: (w: Week, p: Plan) => Check; empty: (w: Week) => Plan; tail: (w: Week, p: Plan) => Tail; blocks: (w: Week, p: Plan, id: string, d: number, s: string, r: string) => string[];
  limits: (w: Week) => { kind: string; role: string; day?: number; need: number; have: number }[]; absent: (w: Week, p: Plan, id: string, d: number) => { week: Week; plan: Plan; who: { can: { id: string }[] }; swaps: { plan: Plan }[] };
  solver: (w: Week, keep: Plan) => { reset: () => void; fits: (i: number, d: number, s: number, r: number) => boolean };
};
type Mine = { id: string; name: string; roles: string[]; off: number[]; leave: string[]; not: string[]; max: number; wish: string | null };
type Team = { v: number; first: number; shifts: { id: string; name: string; from: number | null; to: number | null; brk: number }[]; roles: { id: string; name: string }[]; staff: Mine[]; need: Record<string, Record<string, number[]>>; rules: { rest: number; run: number }; weeks: Record<string, { plan: Plan; past?: { week: Week; names: Record<string, string> } }> };
type Model = {
  blank: (first: number, role: string) => Team; addShift: (T: Team, name: string, from: number, to: number, need: number) => { id: string }; addRole: (T: Team, name: string) => { id: string }; addStaff: (T: Team, text: string) => { added: Mine[]; twice: string[]; over: number };
  drop: (T: Team, kind: string, id: string) => void; problems: (T: Team) => { code: string }[]; week: (T: Team, start: string) => Week; plan: (T: Team, start: string) => Plan; keep: (T: Team, start: string, p: Plan) => void; close: (T: Team, today: string) => boolean; read: (text: string) => Team | null; weekStart: (T: Team, day: string) => string;
};
const context: Record<string, unknown> = {}; context.window = context;
for (const file of ["engine", "team", "more"]) runInNewContext(readFileSync(`client/public/tools/shift-planner/${file}.js`, "utf8"), context, { filename: `shift-planner/${file}.js` });
const E = context.ShiftEngine as Engine, M = context.ShiftTeam as Model, plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const WEEKS = JSON.parse(readFileSync("tests/fixtures/shift-weeks.json", "utf8")) as { best: number; week: Week }[]; // made-up teams; best: fewest places left open, proven by an exact solver

const SEARCHED = new Map<number, { plan: Plan; open: number; least: number }>(), best = (i: number) => { if (!SEARCHED.has(i)) SEARCHED.set(i, E.best(WEEKS[i].week)); return SEARCHED.get(i)!; }; // each week is searched once

/** Every rule on a finished week, worked out here from the clock alone. */
function broken(w: Week, plan: Plan): string[] {
  const out: string[] = [];
  for (const person of w.staff) {
    const before = w.prev?.[person.id]; let last = before ? before.day * 24 + before.end : -1e9, run = before?.day === -1 ? before.run : 0, hours = 0;
    plan[person.id].forEach((cell, d) => {
      if (!cell) { run = 0; return; }
      const shift = w.shifts.find(s => s.id === cell.s)!, say = `${person.id} ${d}`; hours += shift.end - shift.start - shift.brk / 60; run++;
      if (person.off.includes(d) || person.leave.includes(d)) out.push(`${say} away`); if (!person.roles.includes(cell.r)) out.push(`${say} role`); if (person.not.includes(cell.s)) out.push(`${say} shift`);
      if (d * 24 + shift.start - last < w.rules.rest) out.push(`${say} rest`); if (run > w.rules.run) out.push(`${say} run`); last = d * 24 + shift.end;
    });
    if (hours > person.max + 1e-9) out.push(`${person.id} hours`);
  }
  return out;
}
function open(w: Week, plan: Plan): number {
  let sum = 0; for (const s of w.shifts) for (const [r, days] of Object.entries(w.need[s.id])) days.forEach((n, d) => { const have = Object.values(plan).filter(row => row[d]?.s === s.id && row[d]?.r === r).length; expect(have).toBeLessThanOrEqual(n); sum += n - have; }); return sum;
}

describe("filling a typed week", () => {
  it.each(WEEKS.map((item, i) => [i, item] as const))("made-up team %i: no rule broken, and no more places left open than the best there is", (i, item) => {
    const plan = best(i).plan; expect(broken(item.week, plan)).toEqual([]); expect(open(item.week, plan)).toBe(item.best); expect(E.check(item.week, plan).missing).toBe(item.best); expect(E.check(item.week, plan).clashes).toHaveLength(0);
    if (item.best === 0) expect(E.limits(item.week)).toHaveLength(0); // what it calls impossible is impossible
    if (i < 8) expect(plain(E.fill(item.week))).toEqual(plain(plan)); // the same week, the same answer
  });
  it.each(WEEKS.map((item, i) => [i, item] as const))("made-up team %i: the fewest places that must stay open are worked out, not guessed, and the week found meets them", (i, item) => {
    const found = best(i); expect(E.least(item.week)).toBe(item.best); expect([found.open, found.least]).toEqual([item.best, item.best]); expect(open(item.week, found.plan)).toBe(found.open);
  });
  it("with places written by hand, says the fewest for the rest around them, and never promises less than it reaches", () => {
    for (const [n, { week, best: fewest }] of WEEKS.entries()) {
      const full = best(n).plan, hand = E.empty(week); week.staff.forEach((x, i) => { if (i % 3 === 0) hand[x.id] = full[x.id]; }); // kept from a best week, so the best can still be reached
      const found = E.best(week, hand); expect(broken(week, found.plan)).toEqual([]); expect(found.least).toBe(fewest); expect(found.open).toBeGreaterThanOrEqual(found.least); week.staff.forEach((x, i) => { if (i % 3 === 0) hand[x.id].forEach((cell, d) => { if (cell) expect(found.plan[x.id][d]).toEqual(cell); }); });
    }
  });
  it("asks the same question fast and slow: the filler's own test of a place agrees with the reasons shown on the page", () => {
    for (const { week } of WEEKS.slice(0, 6)) {
      const plan = best(WEEKS.findIndex(item => item.week === week)).plan, roles: string[] = []; week.shifts.forEach(s => Object.keys(week.need[s.id]).forEach(r => { if (!roles.includes(r)) roles.push(r); })); const quick = E.solver(week, plan); quick.reset();
      week.staff.forEach((person, i) => { for (let d = 0; d < 7; d++) week.shifts.forEach((s, n) => roles.forEach((r, m) => { if (plan[person.id][d]) return; expect(quick.fits(i, d, n, m), `${person.id} ${d} ${s.id} ${r}`).toBe(E.blocks(week, plan, person.id, d, s.id, r).length === 0); })); });
    }
  });
  it("keeps what was written by hand and fills around it", () => {
    const { week } = WEEKS[1], full = E.fill(week), who = week.staff.find(x => full[x.id].filter(Boolean).length > 1)!, hand = E.empty(week); hand[who.id] = full[who.id];
    const plan = E.fill(week, hand); full[who.id].forEach((cell, d) => { if (cell) expect(plan[who.id][d]).toEqual(cell); }); expect(broken(week, plan)).toEqual([]);
  });
  it("counts rest over a day off, and from the week before", () => {
    const week: Week = { days: 7, shifts: [{ id: "n", start: 23, end: 35, brk: 0 }, { id: "m", start: 0, end: 8, brk: 0 }], staff: [{ id: "a", roles: ["r"], off: [], leave: [], not: [], max: 60, wish: null }], need: { n: { r: [0, 0, 0, 0, 0, 0, 0] }, m: { r: [1, 0, 0, 0, 0, 0, 0] } }, rules: { rest: 14, run: 6 }, prev: { a: { day: -1, end: 20, run: 6 } } };
    const plan = E.empty(week); plan.a[0] = { s: "m", r: "r" }; expect(plain(E.check(week, plan).clashes.map(c => [c.kind, c.day]))).toEqual([["rest", 0], ["run", 0]]); expect(E.fill(week).a[0]).toBeNull();
    const own = { ...week, prev: {} }, gap = E.empty(own); gap.a[1] = { s: "n", r: "r" }; gap.a[3] = { s: "m", r: "r" }; expect(plain(E.check(own, gap).clashes.map(c => [c.kind, c.day, c.gap, c.from]))).toEqual([["rest", 3, 13, 1]]);
  });
  it("says what no filling can cover, with the count that proves it", () => {
    const person = (id: string, more: Partial<Person> = {}): Person => ({ id, roles: ["r"], off: [], leave: [], not: [], max: 48, wish: null, ...more }), base = { days: 7, shifts: [{ id: "a", start: 8, end: 14, brk: 0 }], rules: { rest: 11, run: 6 }, prev: {} };
    const two = (n: number[], staff: Person[]): Week => ({ ...base, staff, need: { a: { r: n } } });
    expect(plain(E.limits(two([2, 2, 2, 2, 2, 2, 2], [person("x"), person("y")])))).toEqual([{ kind: "places", role: "r", need: 14, have: 12 }]); // six days in a row at most
    expect(plain(E.limits(two([1, 1, 1, 1, 1, 1, 0], [person("x", { off: [2], max: 90 }), person("y", { leave: [2] })])))).toEqual([{ kind: "day", role: "r", day: 2, need: 1, have: 0 }]);
    expect(plain(E.limits(two([1, 1, 1, 1, 1, 0, 0], [person("x", { max: 24 })])))).toEqual([{ kind: "hours", role: "r", need: 30, have: 24 }]);
  });
  it("an absence is covered without breaking a rule", () => {
    for (const { week } of WEEKS.slice(0, 4)) { const plan = E.fill(week); for (const person of week.staff) for (let d = 0; d < 7; d++) { const cell = plan[person.id][d]; if (!cell) continue; const gone = E.absent(week, plan, person.id, d); for (const swap of gone.swaps) expect(broken(gone.week, swap.plan)).toEqual([]); for (const other of gone.who.can) { const next = plain(gone.plan); next[other.id][d] = cell; expect(broken(gone.week, next)).toEqual([]); } } }
  });
});

describe("the team as its owner writes it", () => {
  const made = () => { const T = M.blank(0, "Staff"), day = M.addShift(T, "Day", 480, 960, 1), night = M.addShift(T, "Night", 1380, 420, 1); M.addStaff(T, "Example One\nExample Two\nExample Three\nExample Four"); return { T, day, night }; };
  it("reads a pasted list once each, whatever the spelling of the same name", () => {
    const T = M.blank(0, "موظف"), r = M.addStaff(T, "مثال أحمد\n مثال  احمد \nمثال سارة، مثال هدى\n\n"); expect(T.staff.map(x => x.name)).toEqual(["مثال أحمد", "مثال سارة", "مثال هدى"]); expect(plain(r.twice)).toEqual(["مثال احمد"]);
  });
  it("says everything that is missing before a week is filled, and nothing when it is ready", () => {
    expect(plain(M.problems(M.blank(0, "Staff")).map(p => p.code))).toEqual(["noShift", "noStaff"]); const { T, day } = made(); expect(M.problems(T)).toHaveLength(0);
    T.shifts[0].to = 480; T.shifts[1].brk = 480; T.staff[0].max = 0; T.staff[1].name = "example  three"; T.staff[2].roles = []; expect(plain(M.problems(T).map(p => p.code))).toEqual(["shiftSame", "shiftBreak", "staffMax", "staffRole", "staffTwice"]);
    T.need[day.id].r1 = [0, 0, 0, 0, 0, 0, 0]; T.need[T.shifts[1].id].r1 = [0, 0, 0, 0, 0, 0, 0]; expect(M.problems(T).some(p => p.code === "noNeed")).toBe(true);
  });
  it("a shift past midnight, a break, a week that starts on Monday, and a day away by its date", () => {
    const { T, night } = made(); T.first = 1; T.shifts[0].brk = 30; T.staff[0].off = [5]; T.staff[0].leave = ["2026-12-30"]; T.need[night.id].r1 = [9, 1, 2, 3, 4, 5, 6]; expect(M.weekStart(T, "2027-01-03")).toBe("2026-12-28");
    const w = M.week(T, "2026-12-28"); expect(plain(w.shifts[1])).toMatchObject({ start: 23, end: 31 }); expect(plain(w.need[night.id].r1)).toEqual([1, 2, 3, 4, 5, 6, 9]); expect(plain(w.staff[0].off)).toEqual([4]); expect(plain(w.staff[0].leave)).toEqual([2]);
  });
  it("two weeks in a row, across the year, keep the rest and the run; a week that has ended keeps its own hours", () => {
    const { T, day, night } = made(), a = "2026-12-27", b = "2027-01-03"; M.keep(T, a, E.fill(M.week(T, a))); const w = M.week(T, b); expect(Object.keys(w.prev).length).toBeGreaterThan(0); M.keep(T, b, E.fill(w));
    const both: Week = { ...plain(w), days: 14, staff: plain(w.staff).map(x => ({ ...x, max: 999, off: [], leave: [] })), prev: {} }, joined = Object.fromEntries(T.staff.map(x => [x.id, [...M.plan(T, a)[x.id], ...M.plan(T, b)[x.id]]])); expect(broken(both, joined)).toEqual([]);
    expect(M.close(T, b)).toBe(true); T.shifts[0].from = 600; M.drop(T, "shifts", night.id); M.drop(T, "staff", T.staff[0].id); expect(M.week(T, a).shifts).toHaveLength(2); expect(M.week(T, a).shifts[0].start).toBe(8); expect(Object.keys(M.plan(T, a))).toHaveLength(4);
    expect(Object.keys(M.plan(T, b))).toHaveLength(3); expect(Object.values(M.plan(T, b)).flat().every(c => !c || c.s === day.id)).toBe(true); // what is no longer on the team leaves the weeks to come
    const back = M.read(JSON.stringify(T)); expect(plain(back)).toEqual(plain(T)); expect(M.read("{}")).toBeNull(); expect(M.read("not a team")).toBeNull();
  });
});

describe("what would cover more", () => {
  type More = { now: number; hire: { role: string; hours: number; open: number; cells: { day: number; shift: string }[] } | null; raise: { id: string; from: number; to: number; open: number } | null; sure: { hire: boolean; raise: boolean } };
  const X = context.ShiftMore as { more: (w: Week, open: number) => More }, hours = (s: Shift) => s.end - s.start - s.brk / 60;
  const short = WEEKS.map((item, i) => [i, item] as const).filter(([, item]) => item.best > 0 && item.week.staff.length <= 9);
  const change = (w: Week, person: Person): Week => ({ ...w, staff: w.staff.some(x => x.id === person.id) ? w.staff.map(x => x.id === person.id ? person : x) : [...w.staff, person] });
  it("has weeks to try it on", () => expect(short.length).toBeGreaterThan(3));
  it.each(short)("made-up team %i: no other role and no other person closes more, and a smaller change closes less", (_, item) => {
    const w = item.week, m = X.more(w, item.best), roles = [...new Set(w.shifts.flatMap(s => Object.keys(w.need[s.id]).filter(r => w.need[s.id][r].some(n => n > 0))))]; expect(m.sure).toEqual({ hire: true, raise: true });
    const fresh = (r: string, max: number): Person => ({ id: "_new", roles: [r], off: [], leave: [], not: [], max, wish: null }), hire = roles.map(r => E.least(change(w, fresh(r, 48))));
    expect(m.hire?.open ?? item.best).toBe(Math.min(item.best, ...hire));
    if (m.hire) { const h = m.hire; expect(h.cells.reduce((a, c) => a + hours(w.shifts.find(s => s.id === c.shift)!), 0)).toBeLessThanOrEqual(h.hours + 1e-9); expect(E.least(change(w, fresh(h.role, h.hours)))).toBe(h.open); expect(E.least(change(w, fresh(h.role, h.hours - 0.01)))).toBeGreaterThan(h.open); }
    const up = w.staff.map(x => { const able = w.shifts.filter(s => !x.not.includes(s.id)).map(hours); return able.length && x.max < 60 ? E.least(change(w, { ...x, max: Math.min(60, x.max + 2 * Math.max(...able)) })) : item.best; }); expect(m.raise?.open ?? item.best).toBe(Math.min(item.best, ...up));
    if (m.raise) { const r = m.raise, x = w.staff.find(q => q.id === r.id)!; expect(r.from).toBe(x.max); expect(E.least(change(w, { ...x, max: r.to }))).toBe(r.open); expect(E.least(change(w, { ...x, max: r.to - 0.01 }))).toBeGreaterThan(r.open); }
  });
});
