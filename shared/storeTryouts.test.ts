// The browser try-outs of the owner's list of thirty (shared/storeTryouts.ts): each is a real page on made-up data, closed to buyers' own data, with no price,
// and the picture on its store page shows the very figures its own example gives.
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { OWN_FILE_CLOSED, STORE_LISTED, toolStaticPath } from "./storeCatalog";
import { STORE_PITCHES } from "./storeMarketing";
import { STAGES } from "./storeStages";
import { TRYOUT_PAGES, withPageWords } from "./storeTryoutPages";
import { TRYOUTS } from "./storeTryouts";

const engine = <T,>(slug: string, name: string): T => {
  const context: Record<string, unknown> = {}; context.window = context;
  runInNewContext(readFileSync(`client/public/tools/${slug}/engine.js`, "utf8"), context, { filename: `${slug}/engine.js` });
  return context[name] as T;
};
const slugOf = (id: string) => id.toLowerCase().replace(/_/g, "-");
const figures = (id: string) => STAGES[id].rows!.map(row => row.value);
const whole = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(Math.round(value)).toLocaleString("en-US")}`;

describe("the try-outs in the store", () => {
  it.each(TRYOUTS.map(item => [item.id] as const))("%s: a page, a card, its words in both languages, closed and with no price", id => {
    const item = TRYOUTS.find(entry => entry.id === id)!;
    const page = `client/public/tools/${slugOf(id)}/index.html`, html = existsSync(page) ? readFileSync(page, "utf8") : "";
    expect(html, page).toContain('data-own="closed"');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/); // the site's policy runs no inline script
    expect(toolStaticPath(id)).toContain(slugOf(id));
    expect(([...OWN_FILE_CLOSED] as string[]).includes(id)).toBe(true);
    expect(([...STORE_LISTED] as string[]).includes(id)).toBe(true);
    const pitch = STORE_PITCHES.find(item => item.id === id)!;
    expect(pitch.priceSkus ?? []).toEqual([]);
    const words = withPageWords(pitch);
    for (const text of [words.outcome, words.problem, words.solution, ...words.how, ...words.outputs]) { expect(text.ar.trim(), id).toBeTruthy(); expect(text.en.trim(), id).toBeTruthy(); expect(text.ar + text.en, id).not.toContain("—"); }
    expect(words.how.length).toBe(3);
    expect(item.roles.length + item.sectors.length > 0 || words.audience, `${id}: who it is for`).toBeTruthy(); // a product for a person says so in words
    expect(STAGES[id], id).toBeTruthy();
  });
  it("keeps the page's words out of the store's first load", () => {
    expect(Object.keys(TRYOUT_PAGES).sort()).toEqual(TRYOUTS.map(item => item.id).sort());
    for (const file of ["shared/storeCatalog.ts", "shared/storeMarketing.ts", "shared/storeTryouts.ts"]) expect(readFileSync(file, "utf8"), file).not.toMatch(/from "\.\/storeTryoutPages"/);
  });
});

type Cell = { s: string; r: string } | null;
type Plan = Record<string, Cell[]>;
type Week = { days: number; shifts: { id: string; start: number; end: number }[]; staff: { id: string; max: number; roles?: string[]; off?: number[] }[]; need?: unknown };
type Shift = { sample: () => Week; byHand: (w: Week) => Plan; check: (w: Week, p: Plan) => { clashes: { kind: string }[]; need: number; met: number; missing: number; hours: { id: string; hours: number; max: number }[] }; fill: (w: Week, keep?: Plan, rounds?: number) => Plan | { plan: Plan }; absent: (w: Week, p: Plan, id: string, d: number) => { week: Week; plan: Plan; who: { can: { id: string }[] } } };

describe("shift planner", () => {
  const E = engine<Shift>("shift-planner", "ShiftEngine"), week = E.sample(), made = E.fill(week), plan = ("plan" in made ? made.plan : made) as Plan;
  it("finds every clash in the hand-written week, and fills the same week with none", () => {
    const hand = E.check(week, E.byHand(week)), full = E.check(week, plan);
    expect([hand.clashes.length, hand.missing]).toEqual([4, 3]);
    expect([full.clashes.length, full.missing]).toEqual([0, 0]);
    expect(figures("SHIFT_PLANNER").slice(1)).toEqual([String(hand.clashes.length), String(full.met)]);
  });
  it("holds without its own checker: days off, hour limits and ten hours between shifts", () => {
    const at = (id: string) => week.shifts.find(shift => shift.id === id)!;
    for (const person of week.staff) {
      const row = plan[person.id];
      (person.off ?? []).forEach(day => expect(row[day], person.id).toBeNull());
      expect(row.reduce((sum, cell) => sum + (cell ? at(cell.s).end - at(cell.s).start : 0), 0), person.id).toBeLessThanOrEqual(person.max);
      for (let day = 0; day + 1 < row.length; day++) if (row[day] && row[day + 1]) expect(24 - at(row[day]!.s).end + at(row[day + 1]!.s).start, `${person.id} ${day}`).toBeGreaterThanOrEqual(10);
    }
  });
  it("offers for an absence only people whose week stays clean", () => {
    for (const person of week.staff) for (let day = 0; day < week.days; day++) {
      const cell = plan[person.id][day]; if (!cell) continue;
      const gone = E.absent(week, plan, person.id, day);
      for (const other of gone.who.can) { const next = Object.fromEntries(Object.entries(gone.plan).map(([id, row]) => [id, [...row]])); next[other.id][day] = { ...cell }; expect(E.check(gone.week, next).clashes, `${person.id} ${day} ${other.id}`).toHaveLength(0); }
    }
  });
});

type Home = { price: number; down: number; rent: number; rate: number; years: number; empty: number; upkeep: number; fees: number; rentUp: number; priceUp: number; hold: number; buy: number; sell: number };
type Property = { sample: () => Record<"flat" | "floor", Home>; run: (p: Home) => { own: number; pay: number; irr: number | null; monthly: number; gain: number; evenRent: number; flows: number[] }; apply: (p: Home, on: string[]) => Home; npv: (rate: number, flows: number[]) => number; pmt: (loan: number, rate: number, months: number) => number; rank: (p: Home) => { id: string; gain: number }[]; maxPrice: (p: Home, want: number) => number | null };

describe("property simulator", () => {
  const E = engine<Property>("property-simulator", "PropertyEngine"), flat = E.sample().flat;
  it("matches a home worked out by hand", () => {
    // 100,000 in cash, 1,000 a month, nothing else, sold after 5 years at the same price: 12% a year and a gain of 60,000
    const plain: Home = { price: 100000, down: 1, rent: 1000, rate: 0.05, years: 20, empty: 0, upkeep: 0, fees: 0, rentUp: 0, priceUp: 0, hold: 5, buy: 0, sell: 0 }, run = E.run(plain);
    expect(run.own).toBe(100000); expect(run.pay).toBe(0); expect(run.monthly).toBeCloseTo(1000, 6); expect(run.gain).toBeCloseTo(60000, 6); expect(run.irr).toBeCloseTo(0.12, 6);
    expect(E.pmt(120000, 0.06, 48)).toBeCloseTo(2818.2, 1); // the published instalment for this loan
  });
  it("its return zeroes the flows, its break-even rent leaves nothing over, its top price gives the return asked for", () => {
    const run = E.run(flat);
    expect(Math.abs(E.npv(run.irr!, run.flows))).toBeLessThan(0.01);
    expect(E.run({ ...flat, rent: run.evenRent }).monthly).toBeCloseTo(0, 6);
    expect(E.run({ ...flat, price: E.maxPrice(flat, 0.08)! }).irr).toBeCloseTo(0.08, 4);
    const cost = E.rank(flat).map(item => item.gain); expect(cost).toEqual([...cost].sort((a, b) => a - b)); expect(cost.every(gain => gain < 0)).toBe(true);
  });
  it("the store's picture shows its figures", () => {
    const run = E.run(flat), hard = E.run(E.apply(flat, ["empty", "flat"]));
    expect(figures("PROPERTY_SIMULATOR")).toEqual([`${(run.irr! * 100).toFixed(1)}%`, `${(hard.irr! * 100).toFixed(1)}%`, whole(hard.monthly)]);
    expect(STAGES.PROPERTY_SIMULATOR.verdict.text.en).toContain(whole(-hard.monthly));
  });
});

type Line = { id: string; amount: number };
type Budget = { start: number; savings: number; income: number; fixed: Line[]; spend: Line[]; once: (Line & { month: number })[]; debts: { id: string; balance: number; rate: number; pay: number }[] };
type Year = { months: { month: number; net: number; balance: number }[]; low: { month: number; balance: number }; left: number; end: number };
type Life = { sample: () => Budget; run: (b: Budget) => Year; change: (b: Budget, on: string[]) => Budget; need: (b: Budget, floor: number) => number; payoff: (b: Budget, extra: number, how: string) => { months: number | null; interest: number | null } };

describe("life budget", () => {
  const E = engine<Life>("life-budget", "BudgetEngine"), family = E.sample();
  it("walks the year by hand arithmetic", () => {
    const plain: Budget = { start: 11, savings: 1000, income: 5000, fixed: [{ id: "a", amount: 2000 }], spend: [{ id: "b", amount: 2500 }], once: [{ id: "c", month: 1, amount: 3000 }], debts: [{ id: "d", balance: 1200, rate: 0, pay: 100 }] }, year = E.run(plain);
    expect(year.months[0].month).toBe(11); expect(year.months[2].month).toBe(1); // the year turns
    expect(year.months.slice(0, 3).map(month => month.balance)).toEqual([1400, 1800, -800]); expect(year.low.month).toBe(1); expect(year.end).toBe(2800);
    expect(E.payoff(plain, 0, "as_is")).toEqual({ months: 12, interest: 0 }); expect(E.payoff(plain, 100, "avalanche").months).toBe(6);
  });
  it("what it says to set aside is enough and not more, and it says when a debt never ends", () => {
    const more = E.need(family, 0), after = (extra: number) => E.run({ ...family, income: family.income + extra }).low.balance;
    expect(after(more)).toBeGreaterThan(-0.01); expect(after(more - 1)).toBeLessThan(0);
    expect(E.payoff({ ...family, debts: [{ id: "x", balance: 10000, rate: 0.24, pay: 150 }] }, 0, "as_is").months).toBeNull();
    const dear = E.payoff(family, 300, "avalanche"), small = E.payoff(family, 300, "snowball"); expect(dear.interest!).toBeLessThanOrEqual(small.interest!);
  });
  it("the store's picture shows its figures", () => {
    expect(figures("LIFE_BUDGET")).toEqual([[], ["trip"], ["trip", "eat"]].map(on => whole(E.run(E.change(family, on)).low.balance)));
    expect(E.run(family).low.month).toBe(8);
  });
});
