// The browser try-outs of the owner's list of thirty (shared/storeTryouts.ts): each is a real page on made-up data, closed to buyers' own data, with no price,
// and the picture on its store page shows the very figures its own example gives.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { buildCashflow } from "./investCashflow";
import { sampleInvestInput } from "./investFeasibility";
import { OWN_FILE_CLOSED, SALE_HELD, saleOpen, saleOpenSlug, TOOL_SKU, ownFileOpen, STORE_LISTED, toolStaticPath } from "./storeCatalog";
import { STORE_PITCHES } from "./storeMarketing";
import { STAGES } from "./storeStages";
import { TRYOUT_PAGES, withPageWords } from "./storeTryoutPages";
import { TRYOUTS } from "./storeTryouts";
import { buildOffers, shownInStore, stateOf } from "../client/src/components/store/offers";

const engine = <T,>(slug: string, name: string, files = ["engine.js"]): T => {
  const context: Record<string, unknown> = { BigInt }; context.window = context;
  for (const file of files) runInNewContext(readFileSync(`client/public/tools/${slug}/${file}`, "utf8"), context, { filename: `${slug}/${file}` });
  return context[name] as T;
};
const slugOf = (id: string) => id.toLowerCase().replace(/_/g, "-");
const figures = (id: string) => STAGES[id].rows!.map(row => row.value);
const whole = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(Math.round(value)).toLocaleString("en-US")}`;

describe("the try-outs in the store", () => {
  it.each(TRYOUTS.map(item => [item.id] as const))("%s: a page, a card, its words in both languages, closed (or open and held from sale) and with no price", id => {
    const item = TRYOUTS.find(entry => entry.id === id)!;
    const page = `client/public/tools/${slugOf(id)}/index.html`, html = existsSync(page) ? readFileSync(page, "utf8") : "";
    expect(html, page).toContain('data-own="closed"');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/); // the site's policy runs no inline script
    expect(toolStaticPath(id)).toContain(slugOf(id));
    // the page is committed closed; the build opens only one whose version passed (Tryout.open), and that one is never sold
    expect(([...OWN_FILE_CLOSED] as string[]).includes(id)).toBe(!item.open); expect(SALE_HELD.includes(id)).toBe(Boolean(item.open)); expect(saleOpen(id)).toBe(false);
    expect(([...STORE_LISTED] as string[]).includes(id)).toBe(true);
    const pitch = STORE_PITCHES.find(item => item.id === id)!;
    expect(pitch.priceSkus ?? []).toEqual([]);
    const words = withPageWords(pitch);
    for (const text of [words.outcome, words.problem, words.solution, ...words.how, ...words.outputs]) { expect(text.ar.trim(), id).toBeTruthy(); expect(text.en.trim(), id).toBeTruthy(); expect(text.ar + text.en, id).not.toContain("—"); }
    expect(words.how.length).toBe(3);
    expect(item.roles.length + item.sectors.length > 0 || words.audience, `${id}: who it is for`).toBeTruthy(); // a product for a person says so in words
    expect(STAGES[id], id).toBeTruthy();
  });
  it("marks on their cards the four that work with ready choices, and shows them after the ones that do their whole job", () => {
    expect(TRYOUTS.filter(item => item.choices).map(item => item.id)).toEqual(["SUPPORT_AGENT", "MEETING_TO_ACTION", "INTERVIEW_SIMULATOR", "ENGLISH_COACH"]);
    for (const item of TRYOUTS.filter(entry => entry.choices)) { // and the page itself says what is missing
      const text = readFileSync(`client/public/tools/${slugOf(item.id)}/app.js`, "utf8"); expect(text, item.id).toMatch(/AI we have not approved yet/);
      expect(stateOf(buildOffers().find(offer => offer.id === item.id)!)).toBe("choices");
    }
    for (const need of ["agents", "careers"] as const) {
      const states = buildOffers().filter(offer => offer.pitch.needs.includes(need) && shownInStore(offer)).map(stateOf);
      expect(states.lastIndexOf("trial"), need).toBeLessThan(states.indexOf("choices"));
    }
  });
  // coordinator, 2026-12-25: the frozen version 2026-12-25f (quality: 30,119 questions, none wrong) opens for a free try; sale is refused by the server (SALE_HELD)
  it("opens the exam builder, which says by its title the grade, how much of the book it covers and whose list of lessons it follows", () => {
    const pitch = withPageWords(STORE_PITCHES.find(item => item.id === "EXAM_BUILDER")!), app = readFileSync("client/public/tools/exam-builder/app.js", "utf8");
    expect(pitch.outcome.ar).toContain("رياضيات للصف السادس"); expect(pitch.outcome.en).toMatch(/sixth-grade maths/i);
    for (const words of [pitch.covers!.ar, pitch.covers!.en]) { expect(words).toContain("66"); expect(words).toContain("sahl.io"); }
    expect(app).toContain("sahl.io"); expect(app + pitch.covers!.ar).not.toMatch(/حسب كتاب الوزارة/);
  });
  // coordinator, 2026-12-25: the frozen version 2026-12-25c (quality: 3,156 figures, none wrong) opens for a free try; sale is refused by the server (SALE_HELD)
  it("opens only the ones that passed (the Deck Builder's checked version is held in shared/deckBuilder.test.ts); Life Budget in the version that was checked, with nothing sent from its page and no claim over an AI", () => {
    expect(TRYOUTS.filter(item => item.open).map(item => item.id).sort()).toEqual(["BOOKING_AGENT", "CV_STUDIO", "DECK_BUILDER", "EXAM_BUILDER", "LIFE_BUDGET", "SHIFT_PLANNER"]);
    const dir = "client/public/tools/life-budget", text = (file: string) => readFileSync(`${dir}/${file}`, "utf8"), sha = (file: string) => createHash("sha256").update(readFileSync(`${dir}/${file}`)).digest("hex").slice(0, 12);
    expect([sha("engine.js"), sha("sheet.js")]).toEqual(["fb2cc6120a04", "55e04ea74d08"]); // the arithmetic and the Excel writer that were checked
    for (const file of ["app.js", "engine.js", "sheet.js"]) expect(text(file), file).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Image/);
    expect(readFileSync("client/public/tools/kit/tryout.css", "utf8")).toContain("[data-free] #dk-buy{display:none}"); // no «full version» button where nothing is held back or on sale
    const pitch = withPageWords(STORE_PITCHES.find(item => item.id === "LIFE_BUDGET")!);
    expect(text("app.js") + JSON.stringify(pitch)).not.toMatch(/الذكاء الاصطناعي|AI chat|ChatGPT/);
    expect(pitch.covers!.ar).toContain("اثنا عشر شهراً"); expect(JSON.stringify(pitch.faq)).toContain("flat rate");
  });
  // coordinator, 2026-12-25: Booking Agent c1e6bcb (480 made-up places, 27,000 requests, no rule broken) and Shift Planner for one week (engine of 4be1176) open for a free try; sale is refused
  it("opens the Booking Agent and the Shift Planner with the engines that were checked, nothing sent from their pages, and their limits said", () => {
    const sha = (file: string) => createHash("sha256").update(readFileSync(`client/public/tools/${file}`)).digest("hex").slice(0, 12);
    expect(["booking-agent/engine.js", "booking-agent/diary.js", "booking-agent/setup.js", "shift-planner/engine.js", "shift-planner/team.js", "shift-planner/setup.js"].map(sha)).toEqual(["a3375b1badac", "8b3c44f345a8", "c8a0356d7aa8", "8cafb4afa222", "a202eb34aee2", "71fd7d36c807"]);
    for (const [slug, files] of [["booking-agent", ["app", "engine", "diary", "setup", "own"]], ["shift-planner", ["app", "engine", "team", "setup", "more"]]] as const) for (const file of files) expect(readFileSync(`client/public/tools/${slug}/${file}.js`, "utf8"), `${slug} ${file}`).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Image/);
    const page = (id: string) => JSON.stringify(withPageWords(STORE_PITCHES.find(item => item.id === id)!));
    expect(page("BOOKING_AGENT")).toContain("no booking link for customers"); expect(page("SHIFT_PLANNER")).toContain("One week at a time");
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
type Year = { months: { month: number; net: number; balance: number }[]; low: { month: number; balance: number }; left: number; end: number; most: number };
type Life = { roll: (b: Budget, months: number) => Budget; amount: (text: string) => number | null; sample: () => Budget; run: (b: Budget) => Year; change: (b: Budget, on: string[]) => Budget; need: (b: Budget, floor: number) => number; payoff: (b: Budget, extra: number, how: string) => { months: number | null; interest: number | null } };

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
  it("the most to spend is exact with the months' timing counted, and next month starts from where this one ended", () => {
    const living = (amount: number) => E.run({ ...family, spend: [{ id: "x", amount }] }).low.balance, most = E.run(family).most;
    expect(living(Math.floor(most * 100) / 100)).toBeGreaterThanOrEqual(0); expect(living(most + 0.02)).toBeLessThan(0);
    const year = E.run(family), later = E.run(E.roll(family, 5)); expect(later.months.slice(0, 7).map(month => month.balance)).toEqual(year.months.slice(5).map(month => month.balance));
  });
  it("reads an amount one way or not at all", () => {
    expect(["2,500", "٢٬٥٠٠", "2.500", "2500.50", "1.250,75", "٣٠٠ ريال"].map(E.amount)).toEqual([2500, 2500, 2500, 2500.5, 1250.75, 300]);
    expect(["5k", "1.2.3", "1,23,456", "-5", "", "0,500"].map(E.amount)).toEqual([null, null, null, null, null, null]);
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

type Pair = [string, string];
type Point = { id: string; t: Pair; hit?: boolean };
type Study = { id: string; what: Pair; at: Pair; year: number | null };
type Cv = { jobs: { id: string; title?: Pair; at?: Pair; from: number | null; to: number | null; points: Point[] }[]; skills: { id: string; t: Pair }[]; summary: Pair; studies: Study[]; courses?: Study[]; tongues?: { id: string; t: Pair; level: number | null }[] };
type Aim = { id?: string; wants: { id: string; text: Pair; must: boolean }[] };
type CvLetter = { word: (o: { cv: Cv & { link: string }; lang: "ar" | "en"; look: string; color: string }) => Uint8Array; letter: (o: { cv: Cv; rows: unknown[]; lang: "ar" | "en"; job: string; firm: string }) => string; COLOR: Record<string, string> };
type CvTool = { sample: () => { cv: Cv; jobs: Aim[]; now: number; picks: Record<string, string> }; match: (cv: Cv, job: Aim, picks?: Record<string, string>, now?: number) => { shown: string[]; said: string[]; missing: string[]; must: string[]; score: number; rows: { kind: string; line: { id: string; t: Pair } | null; short: boolean; warn: { id: string; word: string }[][] }[] }; wants: (ad: string) => Aim["wants"]; tidy: (line: string, k: 0 | 1) => string | null; holes: (cv: unknown, k: 0 | 1) => { at: string }[]; figures: (s: string) => number[]; fit: (cv: Cv, job: Aim) => Cv; gaps: (cv: Cv, now: number) => { months: number }[]; months: (cv: Cv, now: number) => number };

describe("a finished file is sold only when the store says so", () => {
  it("a try-out goes on sale only with its code and its price line, never by its own flag alone", () => { expect(TRYOUTS.filter(item => item.sold && (!item.open || !(item.id in TOOL_SKU)))).toEqual([]); });
  // the mark comes from the build alone, out of saleOpen; without it the two tools give everything free, so nothing asks for money while the sale is held
  it("the build marks a tool as sold only out of saleOpen, and the two tools ask for the purchase only with the mark", () => {
    expect(["cv-studio", "exam-builder"].map(saleOpenSlug)).toEqual([false, false]); expect(readFileSync("scripts/build-vercel.mjs", "utf8")).toContain(`saleOpenSlug(slug) ? '$1 data-sale="open"' : "$1"`);
    for (const slug of ["cv-studio", "exam-builder"]) { const app = readFileSync(`client/public/tools/${slug}/app.js`, "utf8"); expect(app).toContain("getAttribute('data-sale') === 'open'"); expect(app).toContain("if (!SELL || DK.gate()) return true;"); expect(readFileSync(`client/public/tools/${slug}/index.html`, "utf8")).not.toContain("data-sale"); }
  });
});

describe("CV studio", () => {
  const E = engine<CvTool>("cv-studio", "CvEngine"), { cv, jobs, now, picks } = E.sample();
  it("ordering for a job adds nothing and drops nothing, and what the job asks for comes first", () => {
    const words = (item: Cv) => item.jobs.map(job => job.points.map(point => point.t.join()).sort());
    for (const job of jobs) { const fit = E.fit(cv, job); expect(words(fit)).toEqual(words(cv)); expect(fit.skills.map(skill => skill.id).sort()).toEqual(cv.skills.map(skill => skill.id).sort()); for (const work of fit.jobs) { const hits = work.points.map(point => !!point.hit); expect(hits).toEqual([...hits].sort((a, b) => Number(b) - Number(a))); } }
  });
  it("tells what the person confirmed from only listed from missing, as the store's picture shows", () => {
    const result = E.match(cv, jobs.find(job => job.id === "analyst")!, picks); expect(figures("CV_STUDIO")).toEqual([result.shown, result.said, result.missing].map(list => String(list.length))); expect(result.must).toEqual(["forecast"]);
  });
  it("answers a pasted advert with the person's own lines, and never counts too few years or another degree as proof", () => {
    const ad = E.wants("المتطلبات:\n- بكالوريوس محاسبة\n- خبرة 5 سنوات في إعداد الإقرارات الضريبية\n- خبرة 15 سنة في الإقفال الشهري\n- ماجستير في المالية\nيفضل: Power BI"); expect(ad.map(want => want.must)).toEqual([true, true, true, true, false]);
    const { rows, must } = E.match(cv, { wants: ad }, {}, now); expect(rows.map(row => [row.kind, row.line?.id ?? null])).toEqual([["ask", "e1"], ["ask", "p2"], ["said", "p1"], ["missing", null], ["said", "s4"]]); expect(rows[2].short).toBe(true); expect(must).toEqual(["w3"]);
  });
  const alone = (line: string, need: string, pick = "") => { const own = { ...cv, summary: ["", ""] as Pair, studies: [], skills: [], jobs: [{ id: "j", title: ["", ""] as Pair, from: now - 24, to: null, points: [{ id: "p", t: (/[\u0621-\u064A]/.test(line) ? [line, ""] : ["", line]) as Pair }] }] }; return E.match(own, { wants: E.wants(need) }, pick ? { [need]: pick } : {}, now).rows[0]; };
  // quality, 2026-12-25: twelve of forty needs were «proved» by lines that said the opposite; the need's words in a line are now never proof alone
  it("no need is proved before the person says yes, however plainly the line says it", () => {
    for (const [line, need] of [["أدرت فريقاً من 3 محاسبين", "قيادة فريق"], ["Built 7 Power BI dashboards", "Power BI"], ["ساعدت في إعداد القوائم المالية", "إعداد القوائم المالية"], ["سجلت الفواتير في نظام Odoo", "خبرة في نظام SAP"], ["Built the shop pages in React", "Node.js"]]) {
      expect(alone(line, need).kind, line).toBe("ask"); expect(alone(line, need, "p").kind, line).toBe("shown"); expect(alone(line, need, "not:p").kind, line).toBe("missing"); expect(alone(line, need, "none").kind, line).toBe("missing");
    }
    for (const job of jobs) expect(E.match(cv, job, {}, now).shown).toEqual([]);
    expect(E.match(cv, { wants: E.wants("خبرة 5 سنوات") }, {}, now).rows[0]).toMatchObject({ kind: "ask", line: null }); expect(E.match(cv, { wants: E.wants("خبرة 5 سنوات") }, { "خبرة 5 سنوات": "dates" }, now).rows[0].kind).toBe("shown"); expect(E.match(cv, { wants: E.wants("خبرة 25 سنة") }, { "خبرة 25 سنة": "dates" }, now).rows[0].kind).toBe("missing");
    expect(E.match(cv, { wants: E.wants("بكالوريوس هندسة") }, {}, now).rows[0].kind).toBe("missing");
  });
  it("shows beside the question the very word that may turn the line against the need", () => {
    const traps = [["شهادة PMP انتهت في 2022", "شهادة PMP", "expired", "انتهت"], ["PMP certificate lapsed in 2022", "PMP certificate", "expired", "lapsed"], ["بانتظار نتيجة اختبار PMP", "شهادة PMP", "pending", "بانتظار"], ["Transferable iqama is pending", "Transferable iqama", "pending", "pending"], ["لم نصل إلى أهداف المبيعات", "تحقيق أهداف المبيعات", "missed", "لم نصل"], ["Sales were 20% below target", "Sales targets", "missed", "below target"], ["نفذ فريق آخر ضبط التكاليف", "ضبط التكاليف", "others", "فريق آخر"], ["Payroll was run by another team", "Payroll", "others", ""], ["ساعدت في إعداد الميزانيات", "إعداد الميزانيات", "part", "ساعدت"], ["Taking an AutoCAD course", "AutoCAD", "learn", "course"], ["صورت المخططات الإنشائية للمكتب", "المخططات الإنشائية", "paper", "صورت"], ["Received Primavera P6 schedules", "Primavera P6", "paper", "Received"], ["Not available for night shifts", "Night shifts", "not", "Not"], ["الفرنسية: ضعيف", "اللغة الفرنسية", "level", "ضعيف"], ["Managed a budget of 300,000 riyals", "Managing a budget of 5 million riyals", "less", "300000"]];
    for (const [line, need, id, word] of traps) { const row = alone(line, need), flags = row.warn.flat(); expect(row.kind, line).toBe("ask"); expect(flags.map(flag => flag.id), line).toContain(id); if (word) expect(flags.map(flag => flag.word), line).toContain(word); }
    // quality, 2026-12-26: lines that had no warning. One that does not open with the person's own work, or say they hold the thing, is asked about in plain words («bare»)
    const later: [string, string, string][] = [["The quantity surveyor on my team prepared the bills", "Quantity surveying", "others"], ["تأجل تدقيق الأيزو 9001 ولم يتم", "شهادة الأيزو 9001", "pending"], ["كانت الميزانية بيد الإدارة المالية", "إدارة الميزانية", "others"], ["Visited the site twice to take photos for the supervision team", "Site supervision", "part"], ["Scheduling meetings for the manager", "Scheduling", "thing"], ["خططت لحفلات المشاريع السنوية", "تخطيط المشاريع", "thing"], ["The payroll clerk sits next to me", "Payroll", "part"], ["المحاسبة مهنة زوجتي", "المحاسبة", "bare"], ["Tax planning belongs to our outside accountants", "Tax planning", "bare"]];
    for (const [line, need, id] of later) { const row = alone(line, need); expect(row.kind, line).toBe("ask"); expect(row.warn.flat().map(flag => flag.id), line).toContain(id); }
    for (const [line, need] of [["Built Excel models with pivot tables and macros", "Excel advanced"], ["بنيت نماذج إكسل بجداول محورية ووحدات ماكرو", "إكسل متقدم"], ["Handled 60 customer calls a day", "Customer support"], ["دققت 1,200 مستند في السنة", "التدقيق"], ["إعداد الإقرارات الضريبية الربعية لـ11 شركة", "إعداد الإقرارات الضريبية"], ["PMP certified since 2020", "PMP certification"]]) { const row = alone(line, need); expect(row.kind, line).toBe("ask"); expect(row.warn.flat(), line).toEqual([]); }
    // a line that says it plainly has no warning; a word the need itself speaks of is no warning either
    for (const [line, need] of [["Filed the VAT returns every quarter with no fines", "VAT returns"], ["استلمت 60 شحنة بضائع أسبوعياً وفحصتها", "استلام البضائع"], ["قدت فريقاً من 8 فنيين", "قيادة فريق من 5 أشخاص"], ["Kept the project cost 3% under budget", "Cost control"]]) expect(alone(line, need).warn.flat(), line).toEqual([]);
    // such a line is never moved up in the file by itself
    const own = { ...cv, jobs: [{ ...cv.jobs[0], points: [{ id: "a", t: ["", "Wrote the weekly plan"] as Pair }, { id: "b", t: ["", "Missed the sales targets"] as Pair }] }] }; expect(E.fit(own, { wants: E.wants("Sales targets") }).jobs[0].points.map(point => point.id)).toEqual(["a", "b"]);
  });
  it("offers a stronger opening only when nothing else changes, and never makes a smaller part bigger", () => {
    expect(E.tidy("قمت بإعداد كشوف الرواتب لـ 40 موظفاً ومتابعة العملاء", 0)).toBe("أعددت كشوف الرواتب لـ 40 موظفاً وتابعت العملاء"); expect(E.tidy("Responsible for managing 3 branches", 1)).toBe("Managed 3 branches");
    expect(["ساعدت في إعداد التقارير", "شاركت في إدارة الفريق", "قمت بإعداد تقرير شهري", "أعددت التقارير"].map(line => E.tidy(line, 0))).toEqual([null, null, null, null]); expect(["Helped with managing files", "Responsible for juggling calls"].map(line => E.tidy(line, 1))).toEqual([null, null]);
  });
  it("a file waits for what one language still lacks", () => {
    expect(E.holes(cv, 0)).toEqual([]); const half = { ...cv, skills: [...cv.skills, { id: "x", t: ["الجرد", ""] }] }; expect(E.holes(half, 1).map(hole => hole.at)).toEqual(["skill"]); expect(E.holes(half, 0)).toEqual([]); expect(E.figures("١٬٢٠٠ و3")).toEqual(E.figures("three and 1,200"));
  });
  // 2026-12-26, walked as a job seeker on a phone: a new graduate has no job yet, courses and languages have their own place, and a year still to come is no expiry
  it("an empty job box is no job, and a course, a language and a permit still in date are read for what they are", () => {
    const blank: Cv = { summary: ["", ""], studies: [], skills: [], jobs: [{ id: "j", title: ["", ""], at: ["", ""], from: null, to: null, points: [{ id: "p", t: ["", ""] }] }], courses: [{ id: "c", what: ["دورة التسويق الرقمي", ""], at: ["", ""], year: null }], tongues: [{ id: "g", t: ["الإنجليزية", ""], level: 3 }] };
    const named = { ...blank, name: ["سارة", ""] as Pair, role: ["", ""] as Pair, city: ["", ""] as Pair }; expect(E.holes(named, 0)).toEqual([]); expect(E.months(blank, now)).toBe(0); expect(E.gaps(blank, now)).toEqual([]);
    const begun = { ...named, jobs: [{ ...blank.jobs[0], title: ["بائعة", ""] as Pair }] }; expect(E.holes(begun, 0).map(hole => hole.at)).toEqual(["start"]);
    const rows = E.match(blank, { wants: E.wants("- دورة في التسويق الرقمي\n- إجادة اللغة الإنجليزية") }, {}, now).rows; expect(rows.map(row => [row.kind, row.line?.id, row.line?.t[0]])).toEqual([["ask", "c", "دورة التسويق الرقمي"], ["ask", "g", "الإنجليزية، بطلاقة"]]);
    expect(alone("Valid Iqama until 2028", "Valid iqama").warn.flat()).toEqual([]); expect(alone("إقامة سارية حتى 2028", "إقامة سارية").warn.flat()).toEqual([]); expect(alone("Iqama valid until 2024", "Valid iqama").warn.flat().map(flag => flag.id)).toContain("expired");
    for (const [line, need] of [["SOCPA membership, valid till 2023", "SOCPA membership"], ["عضوية الهيئة السعودية للمراجعين سارية حتى نهاية شهر ديسمبر من عام 2025", "عضوية الهيئة السعودية للمراجعين"], ["رخصة قيادة سارية حتى عام 2025", "رخصة قيادة"]]) expect(alone(line, need).warn.flat().map(flag => flag.id), line).toContain("expired");
    for (const [line, need] of [["SOCPA membership, valid till 2028", "SOCPA membership"], ["رخصة قيادة سارية حتى نهاية عام 2029", "رخصة قيادة"]]) expect(alone(line, need).warn.flat(), line).toEqual([]);
    for (const [line, need] of [["Worked alongside the procurement team", "Procurement"], ["عملت مع فريق المشتريات", "المشتريات"]]) expect(alone(line, need).warn.flat().map(flag => flag.id), line).toContain("part");
    expect(alone("Completed a site safety induction on day one", "Site safety").warn.flat().map(flag => flag.id)).toContain("learn");
    for (const [line, need] of [["Managed a team of 9 site engineers", "Leadership skills"], ["توليت حساب العميل ومراجعاته الشهرية", "Account management"], ["توليت حساب العميل ومراجعاته الشهرية", "إدارة علاقات العملاء"]]) expect(alone(line, need).kind, need).toBe("ask");
  });
  it("the cover letter holds the person's own lines beside what they confirmed, and nothing else about them", () => {
    const W = engine<CvLetter>("cv-studio", "CvDoc", ["cvdoc.js"]), job = jobs[0], rows = E.match(cv, job, picks).rows;
    for (const lang of ["ar", "en"] as const) { const k = lang === "ar" ? 0 : 1, lines = W.letter({ cv, rows, lang, job: "محاسب أول", firm: "" }).split("\n").filter(line => line.startsWith("•")); expect(lines.length).toBe(4); for (const line of lines) expect(cv.jobs.some(work => work.points.some(point => line.endsWith(point.t[k]))), line).toBe(true); }
    // Word keeps a table row whole when a paragraph in it is «kept with the next»: a long two-column CV then left its first page empty
    const xml = Buffer.from(W.word({ cv: { ...cv, link: "" }, lang: "ar", look: "side", color: "green" })).toString("utf8"), body = xml.slice(xml.indexOf("<w:tbl>"), xml.indexOf("</w:tbl>")); expect(body.match(/<w:p>/g)!.length).toBeGreaterThan(20); expect(body.match(/<w:pStyle w:val="Heading\d"\/>(?!<w:keepNext w:val="0"\/>)/g)).toBeNull(); expect(xml).toContain("1F5C46");
    expect(W.letter({ cv, rows: [], lang: "en", job: "", firm: "" })).toContain("the advertised position"); expect(W.letter({ cv, rows: [], lang: "en", job: "", firm: "" })).not.toContain("•"); expect(W.letter({ cv, rows: E.match(cv, job, {}).rows, lang: "ar", job: "", firm: "" })).not.toContain("•"); // no yes, no line of theirs
    expect(Object.keys(W.COLOR).length).toBe(5);
  });
  it("finds the seven-month gap and counts the months at work once", () => { expect(E.gaps(cv, now).map(gap => gap.months)).toEqual([7]); expect(E.months(cv, now)).toBe(57 + 26 + 9); });
});

type Side = { ar: string; en: string };
type Question = { id: string; lesson: string; level: string; mark: number; ar: string; en: string; fig: object | null; choices: { ar: string[]; en: string[] }; why: (Side | null)[]; key: number };
type ExamPlan = { seed: number; versions?: number; hard: number; total: number; fit: boolean; marks: Record<string, number>; mix: Record<string, number> };
type Exam = {
  code: (x: ExamPlan) => string; open: (code: string) => ExamPlan | null; names: (text: string) => string[]; sample: () => ExamPlan & { versions: number }; build: (x: ExamPlan) => Question[][] & { short: boolean };
  facts: (p: Question[]) => { count: number; marks: number; letters: number[] }; spread: (chapters: string[], n: number) => Record<string, number>; size: (mix: Record<string, number>) => number;
  LESSONS: { id: string; ar: string; en: string; extra: boolean; patterns: unknown[] }[]; CHAPTERS: { id: string; term: number; lessons: unknown[] }[]; SCOPES: { id: string; chapters: string[] }[];
};

describe("exam builder", () => {
  const E = engine<Exam>("exam-builder", "ExamEngine", ["figures.js", "bank-1.js", "bank-2.js", "engine.js"]);
  const value = (text: string) => { const [top, low] = text.replace(/[%°]/g, "").split("/").map(Number); return low ? top / low : top; };
  const asked = (q: Question) => q.en + JSON.stringify(q.fig);
  // the answer worked out again from the question's own words, apart from the engine: the kinds whose words are plain numbers. Every kind, with each wrong
  // choice's mistake and each drawing, is solved from the finished Word files by the separate program kept with the frozen version
  const SOLVE: Record<string, (...n: number[]) => number> = {
    save: (a, b) => a * b, tickets: (a, b, c, d) => a * c + b * d, budget: (n, p, a, q, b) => n - p * a - q * b, "order-two": (a, b, c) => a + b * c, "order-brackets": (a, b, c, d) => (a + b) * c - d, cars: (n, w) => (w - 2 * n) / 2,
    plus: (a, c) => c - a, minus: (a, c) => c + a, multiple: (k, c) => c / k, mean: (...n) => n.reduce((a, b) => a + b) / n.length, range: (...n) => Math.max(...n) - Math.min(...n), "dec-add": (a, b) => a + b, "dec-sub": (a, b) => a - b,
    "dec-times-dec": (a, b) => a * b, "dec-div-whole": (a, b) => a / b, "dec-div-dec": (a, b) => a / b, steps: (a, b) => a * b / 100, "add-same": (a, b, c, d) => a / b + c / d, "add-unlike": (a, b, c, d) => a / b + c / d, "sub-unlike": (a, b, c, d) => a / b - c / d,
    times: (a, b, c, d) => a * c / (b * d), "frac-div": (a, b, c, d) => a * d / (b * c), "unit-rate": (a, b) => a / b, "ratio-table": (a, b, c) => b / a * c, "solve-proportion": (a, b, c) => a * c / b, "nth-term": (a, d, n) => a + d * (n - 1), "what-percent": (a, b) => 100 * a / b,
    decimal: n => n * 100, "percent-to-dec": n => n / 100, "complement-event": n => 100 - n, outcomes: (a, b, c) => a * b * c, cuts: (a, b) => a * (b - 1), pairs: n => n * (n - 1) / 2, complement: a => 90 - a, supplement: a => 180 - a, "tri-angle": (a, b) => 180 - a - b,
    "quad-angle": (a, b, c) => 360 - a - b - c, isosceles: a => (180 - a) / 2, posts: (a, b, c) => 2 * (a + b) / c, "circle-d": (d, pi) => d * pi, "circle-r": (r, pi) => 2 * r * pi, parallelogram: (b, h) => b * h, triangle: (b, h) => b * h / 2, tiling: (a, b, c) => a * b * c,
    pond: (b, a, c) => a * b - c * c, volume: (a, b, c) => a * b * c, "volume-height": (v, a, b) => v / a / b, surface: (a, b, c) => 2 * (a * b + a * c + b * c), "cube-surface": a => 6 * a * a, of: (p, n) => p * n / 100, discount: (n, p) => n * (1 - p / 100), "times-plus": (k, a, c) => (c - a) / k,
  };
  const whole = Object.fromEntries(E.LESSONS.map(lesson => [lesson.id, lesson.patterns.length])), base = { seed: 640231, hard: 1, total: 0, fit: false, marks: { easy: 1, mid: 2, hard: 3 }, mix: whole };
  it("has a kind of question for every one of the 66 lessons, in ten chapters over two semesters, and what goes beyond the book is in no ready plan", () => {
    const book = E.LESSONS.filter(lesson => !lesson.extra); expect(book.length).toBe(66); expect(E.CHAPTERS.filter(c => c.term).map(c => c.lessons.length)).toEqual([8, 5, 10, 8, 4, 10, 5, 5, 5, 6]); expect(E.CHAPTERS.filter(c => c.term === 1).length).toBe(5);
    expect(E.LESSONS.every(lesson => lesson.patterns.length > 0)).toBe(true); expect(STAGES.EXAM_BUILDER.paper!.lines![1].value).toBe("66");
    const all = E.spread(E.SCOPES[0].chapters, 60); expect(E.size(all)).toBe(60); expect(E.SCOPES.flatMap(s => s.chapters)).not.toContain("x"); expect(Object.keys(all).some(id => id.startsWith("x"))).toBe(false);
  });
  it("a class of forty gets forty papers of every kind there is: right answers, four different choices, a named mistake for each wrong one, equal marks, nothing repeated", () => {
    const papers = E.build({ ...base, versions: 40 }), all = papers.flat(), solved = new Set<string>(); expect([papers.length, papers.short, new Set(all.map(asked)).size]).toEqual([40, false, all.length]);
    for (const q of all) {
      const name = q.id.split(".")[1]; expect(new Set(q.choices.en).size, q.en).toBe(4); expect(new Set(q.choices.ar).size, q.ar).toBe(4); expect(q.why.map(Boolean)).toEqual([0, 1, 2, 3].map(k => k !== q.key)); expect(q.ar + q.en + JSON.stringify(q.why)).not.toMatch(/undefined|NaN|خطأ في الحساب الأخير/);
      if (!SOLVE[name]) continue; solved.add(name); const numbers = (text: string) => (text.match(/\d+(\.\d+)?/g) ?? []).map(Number);
      for (const lang of ["ar", "en"] as const) expect(Math.abs(value(q.choices[lang][q.key]) - SOLVE[name](...numbers(q[lang]))), q[lang]).toBeLessThan(1e-9);
    }
    expect([...solved].sort()).toEqual(Object.keys(SOLVE).sort());
    for (const paper of papers) { const { letters, marks } = E.facts(paper); expect(Math.max(...letters) - Math.min(...letters)).toBeLessThanOrEqual(1); expect(marks).toBe(E.facts(papers[0]).marks); expect(paper.map(q => q.id).sort()).toEqual(papers[0].map(q => q.id).sort()); }
  });
  it("the marks reach the total the teacher asks for, the harder questions first, and no question is under one mark", () => {
    const mix = E.spread(E.SCOPES[1].chapters, 20), plain = E.build({ ...base, mix, versions: 1 })[0];
    for (const total of [20, 36, 40, 100]) { const paper = E.build({ ...base, mix, total, fit: true, versions: 2 }); for (const p of paper) { expect(E.facts(p).marks).toBe(total); expect(Math.min(...p.map(q => q.mark))).toBeGreaterThanOrEqual(1); } }
    expect(E.facts(E.build({ ...base, mix, total: 100, versions: 1 })[0]).marks).toBe(E.facts(plain).marks); // only when asked to
  });
  it("the exam's number brings the same exam back, a slip in it is caught, and a paper of the first version still opens with the file that made it", () => {
    const own = { "2-4": 2, "7-1": 1, "x-2": 3 };
    for (const mix of [E.spread(E.SCOPES[0].chapters, 25), E.spread(["6"], 9), own]) {
      const x = { ...base, mix, hard: 2, total: 40, fit: true }, code = E.code(x), back = E.open(` ${code.toLowerCase()} `)!; expect(E.build({ ...back, versions: 3 }).slice()).toEqual(E.build({ ...x, versions: 3 }).slice()); expect([back.total, back.fit, back.hard]).toEqual([40, true, 2]);
      for (let i = 0; i < code.length; i++) if (code[i] !== "-") expect(E.open(code.slice(0, i) + (code[i] === "7" ? "8" : "7") + code.slice(i + 1)), String(i)).toBeNull();
    }
    const first = engine<{ sample: () => object; code: (x: object) => string; open: (code: string) => object | null }>("exam-builder", "ExamEngine25a", ["engine-25a.js"]), old = first.code(first.sample()); expect(old.split("-").length).toBe(2); expect(E.open(old)).toBeNull(); expect(first.open(old)).not.toBeNull();
    expect(E.names("1. Sara\n٢- محمد\n\n  Nora  A ")).toEqual(["Sara", "محمد", "Nora A"]);
  });
  it("the store's picture shows its figures, and every version has the same marks", () => {
    const versions = E.build(E.sample()), marks = versions.map(paper => E.facts(paper).marks); expect(new Set(marks).size).toBe(1);
    expect(figures("EXAM_BUILDER")).toEqual([String(new Set(versions.flat().map(asked)).size), String(marks[0]), "0"]); expect(STAGES.EXAM_BUILDER.paper!.lines![0].value).toBe(String(versions[0].length));
  });
});

type Class = { pass: number; of: Record<string, number>; pupils: { id: number; right: Record<string, number> }[]; apart: number[][] };
type Teacher = { sample: () => Class; skills: (c: Class) => { id: string; share: number; low: number[] }[]; plan: (c: Class, minutes: number) => { skills: { id: string; how: string; low: number[] }[]; steps: { id: string; min: number; skill: string | null }[] }; groups: (c: Class, n: number) => { pupils: number[]; share: number }[]; help: (c: Class) => { pairs: number[][] } };

describe("teacher kit", () => {
  const E = engine<Teacher>("teacher-kit", "TeacherEngine"), room = E.sample();
  it("the lesson's minutes always add up, and its picture shows the class", () => {
    for (let minutes = 30; minutes <= 90; minutes += 5) { const steps = E.plan(room, minutes).steps; expect(steps.reduce((sum, step) => sum + step.min, 0)).toBe(minutes); expect(steps.every(step => step.min > 0)).toBe(true); }
    expect(STAGES.TEACHER_KIT.bars!.map(bar => bar.value)).toEqual(E.skills(room).map(skill => Math.round(skill.share * 100)));
    const plan = E.plan(room, 45), teach = plan.steps.find(step => step.id === "teach")!; expect([teach.skill, teach.min]).toEqual(["percent", 20]);
    expect(STAGES.TEACHER_KIT.kpis!.map(kpi => kpi.value)).toEqual([String(plan.skills.find(skill => skill.id === "percent")!.low.length), "20", "5"]);
    expect(plan.skills.find(skill => skill.id === "word")!.low).toHaveLength(9);
  });
  it("groups hold everyone once, differ by one pupil at most, stay close in level and keep the named pairs apart", () => {
    for (let n = 2; n <= 8; n++) {
      const groups = E.groups(room, n), sizes = groups.map(group => group.pupils.length), share = groups.map(group => group.share);
      expect(groups.flatMap(group => group.pupils).sort((a, b) => a - b)).toEqual(room.pupils.map(pupil => pupil.id)); expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1); expect(Math.max(...share) - Math.min(...share), `${n} groups`).toBeLessThan(n <= 6 ? 0.06 : 0.15);
      for (const [a, b] of room.apart) expect(groups.some(group => group.pupils.includes(a) && group.pupils.includes(b))).toBe(false);
    }
  });
});

type Room3 = { id: string; floor: number; x: number; z: number; w: number; d: number };
type House = { w: number; d: number; floors: number; rooms: Room3[] };
type Box3 = { min: number[]; max: number[]; kind: string; floor: number; room?: string };
type Camera = { turn: number; tilt: number; far: number; at: number[] };
type House3 = { sample: () => House; boxes: (h: House, view: object) => Box3[]; areas: (h: House) => { rooms: { id: string; floor: number; area: number }[]; floor: number; all: number }; matrix: (c: Camera, aspect: number) => number[]; ray: (c: Camera, aspect: number, x: number, y: number) => { from: number[]; dir: number[] }; pick: (l: Box3[], r: object) => Box3 | null; roomAt: (h: House, b: Box3 | null) => string | null };

describe("3D viewer", () => {
  const E = engine<House3>("viewer-3d", "HouseEngine"), villa = E.sample();
  it("rooms fill each floor exactly, with none over another", () => {
    const areas = E.areas(villa);
    for (const floor of [0, 1]) { expect(areas.rooms.filter(room => room.floor === floor).reduce((sum, room) => sum + room.area, 0)).toBe(areas.floor); const list = villa.rooms.filter(room => room.floor === floor); for (const a of list) for (const b of list) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d, `${a.id} ${b.id}`).toBe(false); }
    for (const bar of STAGES.VIEWER_3D.bars!) { const area = Number(bar.label.en.match(/\d+/)![0]), name = bar.label.en.split(":")[0]; expect(areas.rooms.find(room => room.id === ({ Majlis: "majlis", Kitchen: "kitchen", Entrance: "hall", Dining: "dining" } as Record<string, string>)[name])!.area).toBe(area); }
  });
  it("a tap on the middle of a room's floor, seen from above, names that room", () => {
    for (const floor of [0, 1]) {
      const view = { show: floor + 1, apart: 0, cut: floor, roof: true }, list = E.boxes(villa, view), camera = { turn: 0.25, tilt: 1.3, far: 30, at: [7, floor * 3.4, 5] }, m = E.matrix(camera, 1.5);
      for (const room of villa.rooms.filter(item => item.floor === floor)) {
        const p = [room.x + room.w / 2, floor * 3.4 + 0.4, room.z + room.d / 2, 1], clip = [0, 1, 3].map(row => p.reduce((sum, value, column) => sum + m[column * 4 + row] * value, 0));
        expect(E.roomAt(villa, E.pick(list, E.ray(camera, 1.5, clip[0] / clip[2], clip[1] / clip[2]))), room.id).toBe(room.id);
      }
    }
  });
});

type Order = { id: number; item: string; value: number; sent: number | null; came: number | null; opened: boolean; sale: boolean; kind: string };
type Shop = { today: number; rules: Record<string, number>; orders: Order[] };
type Reply = { does: string; why: string; left?: number; amount?: number };
type Support = { sample: () => Shop; answer: (s: Shop, o: Order, ask: string) => Reply; load: (s: Shop) => Record<string, number>; ASKS: string[] };

describe("customer support agent", () => {
  const E = engine<Support>("support-agent", "SupportEngine"), shop = E.sample();
  it("never starts a refund the rules do not allow, whatever the rules are", () => {
    for (const back of [0, 3, 7, 30]) for (const most of [0, 200, 500, 5000]) {
      const now = { ...shop, rules: { ...shop.rules, back, most } };
      for (const order of now.orders) {
        const reply = E.answer(now, order, "back"), allowed = order.came !== null && now.today - order.came <= back && !order.sale && !(order.opened && order.kind === "care") && order.value <= most;
        expect(reply.does === "start", `${order.item} ${back}/${most}`).toBe(allowed);
        const cancel = E.answer(now, order, "cancel"); expect(cancel.does === "start").toBe(order.sent === null && order.value <= most);
      }
    }
  });
  it("a faulty item that arrived and a question outside the rules always reach a person", () => {
    for (const order of shop.orders) { expect(E.answer(shop, order, "other").does).toBe("person"); if (order.came !== null) expect(E.answer(shop, order, "broken").does).toBe("person"); }
  });
  it("the store's picture shows its figures", () => {
    const load = E.load(shop), dress = E.answer(shop, shop.orders.find(order => order.id === 1041)!, "back"), perfume = E.answer(shop, shop.orders.find(order => order.item === "perfume")!, "back");
    expect(STAGES.SUPPORT_AGENT.verdict.text.en).toBe(`${load.all - load.person} of ${load.all} questions settle alone, and ${load.person} go to your staff.`); expect([dress.does, dress.left, perfume.why]).toEqual(["start", 2, "opened"]);
  });
});

type Answer = { has: string[]; secs: number; fixed?: string | null };
type Interview = { PARTS: string[]; WORTH: Record<string, number>; score: (a: Answer) => number; follow: (a: Answer) => string | null; report: (l: Answer[]) => { score: number; parts: Record<string, number>; work: string | null } | null; sample: () => Record<string, string[]> };

describe("interview simulator", () => {
  const E = engine<Interview>("interview-simulator", "InterviewEngine");
  it("a full answer in good time is 100, each part is worth its weight, and it asks for the heaviest part missing", () => {
    expect(E.score({ has: E.PARTS, secs: 90 })).toBe(100); expect(E.score({ has: [], secs: 90 })).toBe(0); expect(E.score({ has: E.PARTS, secs: 200 })).toBe(85);
    for (const part of E.PARTS) expect(E.score({ has: E.PARTS.filter(item => item !== part), secs: 90 })).toBe(100 - E.WORTH[part]);
    expect(E.follow({ has: ["place", "task", "act"], secs: 90 })).toBe("result"); expect(E.follow({ has: E.PARTS, secs: 90 })).toBeNull();
    // the store's picture: four answers through the same report
    const four = E.report([["place", "task", "act", "result", "number"], ["place", "task", "act", "result"], ["place", "task", "act"], ["place"]].map(has => ({ has, secs: 90 })))!, scene = STAGES.INTERVIEW_SIMULATOR;
    expect(scene.bars!.map(bar => bar.value)).toEqual(["place", "act", "result", "number"].map(part => four.parts[part] * 100)); expect(scene.paper!.lines[1].value).toBe(String(Math.round(four.score))); expect(four.work).toBe("result");
  });
  it("what is answered on the follow-up counts, and the report names the part to work on", () => {
    const report = E.report([{ has: ["place", "act"], secs: 90, fixed: "result" }, { has: ["place", "act", "result", "number"], secs: 90 }])!; expect(report.score).toBe((70 + 85) / 2); expect(report.work).toBe("task"); expect(E.report([])).toBeNull();
  });
});

type Card = { id: string; skill: string; kind: string; en?: string; ar: string; choices: string[]; answer: string };
type State = { seen: Record<string, { box: number; next: number }>; turn: number; level: Record<string, number>; log: { id: string; ok: boolean }[] };
type Coach = { CARDS: Card[]; SKILLS: string[]; start: () => State; next: (s: State) => Card; mark: (s: State, id: string, given: string) => State; right: (c: Card, given: string) => boolean };

describe("English coach", () => {
  const E = engine<Coach>("english-coach", "CoachEngine"), app = readFileSync("client/public/tools/english-coach/app.js", "utf8");
  it("every exercise has one right choice, four different ones, and its reason in both languages", () => {
    for (const card of E.CARDS) {
      if (card.kind === "pick") { expect(card.choices.filter(choice => E.right(card, choice)), card.id).toHaveLength(1); expect(new Set(card.choices).size, card.id).toBe(4); expect(card.en!.split("___"), card.id).toHaveLength(2); }
      else expect(E.right(card, card.choices.join(" ")), card.id).toBe(true);
      expect(app, card.id).toMatch(new RegExp(`\\b${card.id}: \\['[^']+', '[^']+'\\]`));
    }
    for (const skill of E.SKILLS) expect(E.CARDS.filter(card => card.skill === skill)).toHaveLength(4);
  });
  it("brings back a mistake within five questions, never the same question twice running, and spends more on the weak skill", () => {
    let state = E.start(), last = ""; const missed: Record<string, number> = {}, count: Record<string, number> = {};
    for (let turn = 0; turn < 40; turn++) {
      const card = E.next(state); expect(card.id).not.toBe(last); last = card.id; count[card.skill] = (count[card.skill] ?? 0) + 1; delete missed[card.id];
      for (const [id, at] of Object.entries(missed)) expect(turn - at, id).toBeLessThanOrEqual(6);
      const ok = card.skill !== "prep"; state = E.mark(state, card.id, ok ? card.answer : "x"); if (!ok) missed[card.id] = turn;
    }
    expect(Object.keys(count).every(skill => skill === "prep" || count.prep > count[skill])).toBe(true); expect(state.level.prep).toBeLessThan(0.2);
  });
});

type Talk = { day: number; lines: { id: string; who: string; ar: string; en: string }[] };
type Hint = { line: string; kind: string; who: string | null; due: number | null };
type Pick3 = { kind: string; who?: string | null; due?: number | null };
type Meeting = { sample: () => Talk; suggest: (m: Talk) => Hint[]; dueIn: (l: { ar: string; en: string }, day: number) => number | null; minutes: (m: Talk, p: Record<string, Pick3>) => { tasks: { line: string; who: string | null; due: number | null; lack: string[] }[]; choices: string[]; open: string[]; lack: number } };

describe("meeting to action", () => {
  const E = engine<Meeting>("meeting-to-action", "MeetingEngine"), talk = E.sample(), hints = E.suggest(talk);
  it("nothing enters the minutes unless it was confirmed", () => { const empty = E.minutes(talk, {}); expect([empty.tasks.length, empty.choices.length, empty.open.length]).toEqual([0, 0, 0]); });
  it("the example's promises, their owners and days, as the store's picture shows", () => {
    const done = E.minutes(talk, Object.fromEntries(hints.map(hint => [hint.line, hint])));
    expect(done.tasks.map(task => [task.line, task.who, task.due])).toEqual([["n6", "reem", 1], ["n3", "majed", 3], ["n11", "majed", 6], ["n9", "salem", null]]);
    expect(figures("MEETING_TO_ACTION")).toEqual([String(done.tasks.length), String(done.choices.length), String(done.lack)]);
  });
  it("reads the same day from either language, always ahead", () => { for (const line of talk.lines) { const ar = E.dueIn({ ar: line.ar, en: "" }, talk.day), en = E.dueIn({ ar: "", en: line.en }, talk.day); expect(ar, line.id).toBe(en); if (en !== null) expect(en).toBeGreaterThan(0); } });
});

// The kit is locked while a tool is closed; a try-out page must also never offer a buy button or a price of its own.
describe("a try-out sells nothing", () => {
  it.each(TRYOUTS.map(item => [item.id] as const))("%s has no buy button or price in its page", id => {
    const text = ["index.html", "app.js"].map(file => readFileSync(`client/public/tools/${slugOf(id)}/${file}`, "utf8")).join("\n");
    expect(text).not.toMatch(/dk-buy|اشترِ الآن|Buy now|checkout/i);
  });
});

// The investment simulator is a server tool; while it is closed to a buyer's own study its page opens this example in the browser.
describe("the open try-out of the investment simulator", () => {
  type Plan = { built: number; sell: number; price: number; cost: number; soft: number; land: number; months: number; pre: number; debt: number; rate: number; fee: number };
  type Run = { profit: number; margin: number; irr: number | null; own: number; debt: number; interest: number; revenue: number };
  const E = engine<{ sample: () => Plan; run: (p: Plan) => Run; move: (p: Plan, s: object) => Plan; HARD: object; breakPrice: (p: Plan) => number; breakCost: (p: Plan) => number; maxLand: (p: Plan, m: number) => number | null; verdict: (p: Plan, w: number) => { say: string; why: string[]; hard: number } }>("invest", "InvestEngine");
  const product = (p: Plan) => buildCashflow({ ...sampleInvestInput(), builtArea: p.built, sellableArea: p.sell, salePricePerM2: p.price, constructionCostPerM2: p.cost, softCostPercent: p.soft * 100, landPrice: p.land, durationMonths: p.months, debtPercent: p.debt * 100, annualRatePercent: p.rate * 100, financingFeePercent: p.fee * 100 },
    { preConstructionMonths: p.pre, offPlanPercent: 0, salesStartMonth: 6, discountRatePercent: 10 });
  it("gives the product's own figures, on the plan and in every case it lets a visitor open", () => {
    for (const price of [-0.2, -0.1, 0, 0.1, 0.2]) for (const cost of [-0.1, 0, 0.1, 0.2]) for (const late of [0, 6]) for (const rate of [0, 0.02]) {
      const p = E.move(E.sample(), { price, cost, late, rate }), mine = E.run(p), theirs = product(p);
      expect(mine.profit).toBeCloseTo(theirs.totals.netProfit, 2); expect(mine.interest).toBeCloseTo(theirs.totals.interest, 2);
      expect(mine.irr! * 100).toBeCloseTo(theirs.equityIrrPercent!, 5); expect(mine.own).toBeCloseTo(theirs.peakEquity, 2); expect(mine.debt).toBeCloseTo(theirs.peakDebt, 2);
    }
  });
  it("solves the lowest price and the most for the land exactly: put back in, they give zero and the margin asked for", () => {
    const p = E.sample();
    expect(Math.abs(E.run({ ...p, price: E.breakPrice(p) }).profit)).toBeLessThan(1); expect(Math.abs(E.run({ ...p, cost: E.breakCost(p) }).profit)).toBeLessThan(1);
    for (const margin of [0.1, 0.15, 0.2, 0.25]) expect(E.run({ ...p, land: E.maxLand(p, margin)! }).margin).toBeCloseTo(margin, 7);
    expect(E.maxLand(p, 0.6)).toBeNull(); // not even with free land
  });
  it("NEGATIVE: a plan that pays but breaks when things go wrong is not called safe", () => {
    const v = E.verdict(E.sample(), 0.1); expect(v.say).toBe("review"); expect(v.why).toEqual(["hard"]); expect(v.hard).toBeLessThan(0);
    expect(E.verdict({ ...E.sample(), price: 5000 }, 0.1).say).toBe("no");
  });
  it("shows its own example in the store's picture, and its page is closed and runs no inline script", () => {
    const p = E.sample(), m = (n: number) => `${n < 0 ? "−" : ""}${(Math.abs(n) / 1e6).toFixed(1)}M`;
    expect(STAGES.INVEST.kpis!.map(kpi => kpi.value)).toEqual([m(E.run(p).profit), m(E.run(E.move(p, E.HARD)).profit), m(E.maxLand(p, 0.15)!)]);
    const html = readFileSync("client/public/tools/invest/index.html", "utf8");
    expect(html).toContain('data-own="closed"'); expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/); expect(toolStaticPath("INVEST")).toBe("/tools/invest/index.html");
  });
});

type Money = { profit: number };
type Lens = { compute: (order: Record<string, unknown>) => Money };
describe("Profit Lens' picture", () => {
  const context: Record<string, unknown> = {}; runInNewContext(readFileSync("client/public/tools/profit-lens/engine.js", "utf8"), context);
  const E = context.DashioEngine as Lens, page = readFileSync("client/public/tools/profit-lens/index.html", "utf8");
  const box = (id: string) => Number(page.match(new RegExp(`id="${id}"[^>]*value="([^"]+)"`))![1]);
  const fixed = (key: string, value: number, more = {}) => ({ key, kind: "fixed", value, vatable: true, ...more });
  const order = (fees: boolean, returns: boolean) => ({
    price: box("price"), vatRate: 0.15, vatRegistered: false, returnsRate: returns ? box("returns") / 100 : 0, returnLoss: box("retLoss"),
    costs: [fixed("product", box("product"), { isProduct: true }), fixed("shipping", box("shipping")), fixed("packaging", box("packaging")), fixed("ads", box("ads")),
      ...(fees ? [{ key: "payment", kind: "percent", value: box("payment") / 100, base: "gross", vatable: true }, fixed("payFixed", box("payFixed") * 1.15)] : [])],
  });
  it("shows the figures the open example works out from the boxes it opens with", () => {
    const steps = [order(false, false), order(true, false), order(true, true)].map(input => E.compute(input).profit);
    expect(figures("PROFIT_LENS")).toEqual(steps.map(String));
    // the month is the unrounded profit per order times the orders, as the tool works it out (live check 2026-12-25: the picture said 2,745, the tool 2,744; "about", because 9.15 times 300 reads 2,745)
    expect(STAGES.PROFIT_LENS.verdict.text.en).toContain(`keep ${steps[2]}, which is about ${whole(E.compute(order(true, true)).profitRaw * box("orders"))} a month from ${box("orders")} orders`);
  });
  // coordinator, 2026-12-25: the frozen version 2026-12-24a passed its 50 hidden cases, so the page takes typed figures; it is not sold yet (SALE_HELD)
  it("is open to typed figures, read by the kit's shared reader, and its full version leads to the form, never to a purchase section", () => {
    const app = readFileSync("client/public/tools/profit-lens/app.js", "utf8"), bridge = readFileSync("client/public/tools/profit-lens/store-bridge.js", "utf8");
    expect(ownFileOpen("PROFIT_LENS")).toBe(true);
    expect(saleOpen("PROFIT_LENS")).toBe(false);
    expect(app).toContain("DKR.readTyped(raw");
    expect(page).toMatch(/<script src="kit\.js"><\/script>/);
    expect(bridge).toContain("var held = true;");
    expect(bridge).toContain("(closed || held ? 'lead' : 'buy')");
  });
});
