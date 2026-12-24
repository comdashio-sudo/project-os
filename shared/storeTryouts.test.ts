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

type Slot = { day: number; start: number; staff: string };
type Visit = Slot & { id: string; svc: string; name: number | string };
type Salon = { open: ({ from: number; to: number } | null)[]; services: { id: string; min: number; tidy: number }[]; staff: { id: string; does: string[]; off: number[]; breaks: [number, number][] }[]; bookings: Visit[]; waiting: { id: string }[] };
type Booking = { sample: () => Salon; ask: (w: Salon, q: object) => { offer: Slot | null; near: Slot[] }; book: (w: Salon, s: Slot, svc: string, name: string) => Salon | null; away: (w: Salon, id: string, day: number) => { week: Salon; moves: { booking: Visit; to: Slot | null }[] }; cancel: (w: Salon, id: string) => { week: Salon; taken: { who: { id: string } } | null } };

describe("booking agent", () => {
  const E = engine<Booking>("booking-agent", "BookingEngine"), salon = E.sample();
  // its own check, written apart from the engine: the person does this service, is in, is not on a break, and holds one customer at a time with the tidy-up
  const wrong = (w: Salon) => w.bookings.filter(visit => {
    const service = w.services.find(item => item.id === visit.svc)!, person = w.staff.find(item => item.id === visit.staff)!, hours = w.open[visit.day], end = visit.start + service.min;
    if (!hours || visit.start < hours.from || end > hours.to || !person.does.includes(visit.svc) || person.off.includes(visit.day)) return true;
    if (person.breaks.some(([from, to]) => visit.start < to && end > from)) return true;
    return w.bookings.some(other => other !== visit && other.staff === visit.staff && other.day === visit.day && other.start >= visit.start && other.start < end + service.tidy);
  }).map(visit => visit.id);
  it("starts clean, and stays clean through a hundred bookings asked at random", () => {
    expect(wrong(salon)).toEqual([]);
    let week = salon, seed = 11; const next = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };
    for (let turn = 0; turn < 100; turn++) {
      const svc = week.services[next(4)].id, from = 780 + next(9) * 60, answer = E.ask(week, { svc, day: [0, 1, 2, 3, 4, 6][next(6)], from, to: from + 120 }), slot = answer.offer ?? answer.near[0];
      if (slot) week = E.book(week, slot, svc, "x")!;
      expect(wrong(week), `turn ${turn}`).toEqual([]);
    }
    expect(week.bookings.length).toBeGreaterThan(salon.bookings.length + 20);
  });
  it("someone away: every one of her bookings is answered for and nothing clashes", () => {
    for (const person of salon.staff) for (let day = 0; day < 7; day++) { const held = salon.bookings.filter(visit => visit.staff === person.id && visit.day === day).length, after = E.away(salon, person.id, day); expect(after.moves.length).toBe(held); expect(wrong(after.week), `${person.id} ${day}`).toEqual([]); }
  });
  it("the waiting list holds only those with no place now, and a cancellation gives the place to one of them", () => {
    for (const waiting of salon.waiting) expect(E.ask(salon, waiting).offer).toBeNull();
    const nails = salon.bookings.find(visit => visit.day === 4 && visit.svc === "nails" && visit.start === 18.5 * 60)!, after = E.cancel(salon, nails.id);
    expect(after.taken?.who.id).toBe("w2"); expect(wrong(after.week)).toEqual([]); expect(after.week.waiting.length).toBe(salon.waiting.length - 1);
  });
  it("the store's picture shows the answer it gives", () => expect(E.ask(salon, { svc: "cut", day: 4, from: 1080, to: 1320 }).offer).toEqual({ day: 4, start: 20.5 * 60, staff: "rana", gap: 0 }));
});

type Party = { budget: number; invited: number; weeks: number; cap: number; tables: number; tasks: { id: string; before: number; takes: number; after: string[] }[]; groups: { id: string; size: number; side: string }[]; apart: string[][]; near: string[][] };
type Wedding = { sample: () => Party; cost: (p: Party, guests?: number) => { total: number; left: number; most: number }; timeline: (p: Party) => { id: string; start: number; end: number; late: number }[]; seat: (p: Party) => { plan: { id: string; size: number }[][]; tables: number; broken: unknown[] } };

describe("wedding planner", () => {
  const E = engine<Wedding>("wedding-planner", "WeddingEngine"), party = E.sample();
  it("the most guests it allows fits the budget, and one more does not", () => {
    const { most, total } = E.cost(party);
    expect(E.cost(party, most).left).toBeGreaterThanOrEqual(0); expect(E.cost(party, most + 1).left).toBeLessThan(0);
    expect(figures("WEDDING_PLANNER")).toEqual([whole(total), String(most), String(E.seat(party).tables)]);
    expect(STAGES.WEDDING_PLANNER.verdict.text.en).toContain(String(party.invited - most));
  });
  it("no task starts before the ones it waits for have ended", () => {
    const at = Object.fromEntries(E.timeline(party).map(task => [task.id, task]));
    for (const task of party.tasks) { expect(at[task.id].end, task.id).toBeGreaterThanOrEqual(task.before); for (const first of task.after) expect(at[first].end, `${first} before ${task.id}`).toBeGreaterThanOrEqual(at[task.id].start); }
    expect(E.timeline({ ...party, weeks: 13 }).filter(task => task.late > 0).map(task => task.id)).toEqual(["hall"]);
  });
  it("seats everyone once, inside the table, by the rules", () => {
    for (const cap of [9, 10, 11, 12]) {
      const { plan, broken } = E.seat({ ...party, cap }), where = (id: string) => plan.findIndex(table => table.some(group => group.id === id));
      expect(broken).toEqual(cap === 9 ? [{ rule: "near", a: "g5", b: "g1" }] : []); // 7 and 3 cannot share nine seats, and the page says so
      expect(plan.flat().map(group => group.id).sort()).toEqual(party.groups.map(group => group.id).sort());
      for (const table of plan) expect(table.reduce((sum, group) => sum + group.size, 0)).toBeLessThanOrEqual(cap);
      for (const [a, b] of party.apart) expect(where(a)).not.toBe(where(b));
      if (cap > 9) for (const [a, b] of party.near) expect(where(a)).toBe(where(b));
    }
  });
});

type Place = { id: string; open: number; close: number; min: number; closed: number[] };
type Trip = { days: number; most: number; start: number; end: number; places: Place[] };
type Route = { days: { list: Place[]; run: { stops: { id?: string; lunch?: boolean; from: number; to: number }[]; back: number } }[]; out: Place[]; move: number; seen: number };
type Travel = { sample: () => Trip; plan: (t: Trip, ids: string[]) => Route; asListed: (t: Trip, ids: string[]) => Route };

describe("travel planner", () => {
  const E = engine<Travel>("travel-planner", "TravelEngine"), trip = E.sample(), all = trip.places.map(place => place.id);
  it("every visit is inside its opening hours, one at a time, with every place planned or named as left out", () => {
    for (const days of [1, 2, 3, 4, 5]) for (const most of [2, 4, 6]) {
      const route = E.plan({ ...trip, days, most }, all), seen = route.days.flatMap(day => day.list.map(place => place.id));
      expect([...seen, ...route.out.map(place => place.id)].sort(), `${days}/${most}`).toEqual([...all].sort());
      route.days.forEach((day, index) => {
        expect(day.list.length).toBeLessThanOrEqual(most); expect(day.run.back).toBeLessThanOrEqual(trip.end); let at = trip.start;
        for (const stop of day.run.stops) { expect(stop.from).toBeGreaterThanOrEqual(at); at = stop.to; if (stop.lunch) continue; const place = trip.places.find(item => item.id === stop.id)!; expect(stop.from).toBeGreaterThanOrEqual(place.open); expect(stop.to).toBeLessThanOrEqual(place.close); expect(place.closed.includes(index)).toBe(false); }
      });
    }
  });
  it("beats the list's own order, by the figures in the store's picture", () => {
    const route = E.plan(trip, all), list = E.asListed(trip, all);
    expect(figures("TRAVEL_PLANNER")).toEqual([String(list.seen), String(route.seen), String(Math.round(list.move) - Math.round(route.move))]);
  });
});

type Lead = { id: string; stage: string; value: number; last: number; tries: number; promise: number | null; done: string | null };
type Desk = { today: number; daily: number; leads: Lead[] };
type Due = { lead: Lead; next: { day: number; why: string }; late: number };
type Follow = { sample: () => Desk; today: (w: Desk) => { list: Due[]; wait: Due[]; rest: boolean }; mark: (w: Desk, id: string, what: string) => Desk; totals: (w: Desk) => { open: number; lateN: number; late: number }; ahead: (w: Desk, n: number) => { count: number; rest: boolean }[] };

describe("follow-up manager", () => {
  const E = engine<Follow>("follow-up-manager", "FollowEngine"), desk = E.sample();
  it("the store's picture shows its figures, and the day they named comes first", () => {
    const totals = E.totals(desk), list = E.today(desk).list;
    expect(figures("FOLLOW_UP_MANAGER")).toEqual([String(list.length), String(totals.lateN), whole(totals.late)]);
    expect(STAGES.FOLLOW_UP_MANAGER.paper!.lines[1].value).toBe(whole(totals.open));
    expect(list[0].next.why).toBe("promise");
  });
  it("with nobody answering for ten weeks: no day off is used, no day is over its limit, nobody gets more than four messages, everyone ends in a decision", () => {
    let week = desk; const sent: Record<string, number> = {}, held: Record<string, number> = {};
    for (let day = 0; day < 70; day++) {
      const now = E.today(week); if ([5, 6].includes(week.today % 7)) { expect(now.rest).toBe(true); expect(now.list).toHaveLength(0); }
      expect(now.list.length).toBeLessThanOrEqual(week.daily);
      for (const due of now.list) {
        if (due.next.why === "last") { held[due.lead.id] = 1; week = E.mark(week, due.lead.id, "lost"); }
        else { sent[due.lead.id] = (sent[due.lead.id] ?? 0) + 1; expect(due.lead.tries).toBeLessThan(4); week = E.mark(week, due.lead.id, "sent"); }
      }
      week = { ...week, today: week.today + 1 };
    }
    expect(Object.keys(held).sort()).toEqual(desk.leads.map(lead => lead.id).sort()); expect(E.today(week).list).toHaveLength(0);
  });
  it("an answer starts the count again, a sale leaves the list", () => {
    const after = E.mark(E.mark(desk, "l1", "answered"), "l4", "won"); expect(after.leads.find(lead => lead.id === "l1")!.tries).toBe(0);
    expect(E.today(after).list.concat(E.today(after).wait).map(due => due.lead.id)).not.toContain("l4"); expect(E.totals(after).open).toBe(E.totals(desk).open - 42000);
  });
});

type Need = { id: string; kind: string; want: number; weight: number; must: boolean };
type Job = { pay: number; start: number; needs: Need[] };
type Person = { id: string; pay: number; start: number; has: Record<string, number | boolean> };
type Judged = { id: string; score: number; best: number; stop: string[]; ask: string[]; parts: { id: string; points: number; of: number }[] };
type Hire = { sample: () => { job: Job; people: Person[] }; rank: (j: Job, p: Person[]) => Judged[]; judge: (j: Job, p: Person) => Judged; sturdy: (j: Job, p: Person[]) => { holds: boolean; moves: { need: string; by: number; who: string }[] }; ask: (j: Job, p: Person) => { need: string; why: string }[] };

describe("recruitment assistant", () => {
  const E = engine<Hire>("recruitment-assistant", "HireEngine"), { job, people } = E.sample();
  it("scores by hand arithmetic: 5 of 5, 3 of 3, two thirds of 2, 3 of 3 and 1 of 1 make 13.33 of 14", () => {
    expect(E.judge(job, people.find(person => person.id === "p4")!).score).toBeCloseTo((5 + 3 + 4 / 3 + 3 + 1) / 14, 6);
    expect(STAGES.RECRUITMENT_ASSISTANT.bars!.map(bar => bar.value)).toEqual(E.rank(job, people).slice(0, 3).map(item => Math.round(item.score * 100)));
    expect(E.ask(job, people.find(person => person.id === "p4")!)[0]).toEqual({ need: "english", why: "weak" });
  });
  it("a missing answer is asked about and never read as a no; a must that fails puts the person after everyone who passes", () => {
    const silent = E.judge(job, people.find(person => person.id === "p6")!); expect(silent.ask).toEqual(["lead"]); expect(silent.stop).toEqual([]); expect(silent.best).toBeGreaterThan(silent.score);
    const order = E.rank(job, people), first = order.findIndex(item => item.stop.length > 0); expect(order.slice(first).every(item => item.stop.length > 0)).toBe(true);
  });
  it("says so when one small change of weight would change who is first", () => {
    const close: Job = { ...job, needs: job.needs.map(need => need.id === "lead" ? { ...need, weight: 0 } : need.id === "english" ? { ...need, weight: 1 } : need) }, result = E.sturdy(close, people);
    for (const move of result.moves) { const next = { ...close, needs: close.needs.map(need => need.id === move.need ? { ...need, weight: need.weight + move.by } : need) }; expect(E.rank(next, people)[0].id).toBe(move.who); }
    expect(E.sturdy(job, people).holds).toBe(true);
  });
});

type Point = { ar: string; en: string; tags: string[]; hit?: boolean };
type Cv = { jobs: { id: string; from: number; to: number | null; points: Point[] }[]; skills: { id: string; tags: string[] }[] };
type Aim = { id: string; wants: { tag: string; must: boolean }[] };
type CvTool = { sample: () => { cv: Cv; jobs: Aim[]; now: number }; match: (cv: Cv, job: Aim) => { shown: string[]; said: string[]; missing: string[]; must: string[]; score: number }; fit: (cv: Cv, job: Aim) => Cv; gaps: (cv: Cv, now: number) => { months: number }[]; months: (cv: Cv, now: number) => number };

describe("CV studio", () => {
  const E = engine<CvTool>("cv-studio", "CvEngine"), { cv, jobs, now } = E.sample();
  it("ordering for a job adds nothing and drops nothing, and what the job asks for comes first", () => {
    const words = (item: Cv) => item.jobs.map(job => job.points.map(point => point.en).sort());
    for (const job of jobs) { const fit = E.fit(cv, job); expect(words(fit)).toEqual(words(cv)); expect(fit.skills.map(skill => skill.id).sort()).toEqual(cv.skills.map(skill => skill.id).sort()); for (const work of fit.jobs) { const hits = work.points.map(point => !!point.hit); expect(hits).toEqual([...hits].sort((a, b) => Number(b) - Number(a))); } }
  });
  it("tells proved from only listed from missing, as the store's picture shows", () => {
    const result = E.match(cv, jobs.find(job => job.id === "analyst")!); expect(figures("CV_STUDIO")).toEqual([result.shown, result.said, result.missing].map(list => String(list.length))); expect(result.must).toEqual(["forecast"]);
  });
  it("finds the seven-month gap and counts the months at work once", () => { expect(E.gaps(cv, now).map(gap => gap.months)).toEqual([7]); expect(E.months(cv, now)).toBe(57 + 26 + 9); });
});
