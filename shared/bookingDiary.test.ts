// The Booking Agent's rules on a place its owner typed (client/public/tools/booking-agent/engine.js and diary.js): every rule is checked here by hand, not by the tool's own checker.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the tool is a plain browser script; the shapes are written at the head of diary.js
type Any = any;
const scope: Record<string, Any> = { WeakMap, Date, JSON, Math, console };
for (const file of ["engine", "diary"]) runInNewContext(readFileSync(new URL(`../client/public/tools/booking-agent/${file}.js`, import.meta.url), "utf8"), scope);
const M = scope.BookingDiary, E = scope.BookingEngine;

const H = (h: number, m = 0) => h * 60 + m;
const now = { date: "2026-12-28", min: H(9) }; // a Monday
let T: Any, cut: string, color: string, ana: string, bea: string;
const fresh = () => {
  T = M.blank("Example Salon"); for (let d = 0; d < 7; d++) T.hours[d] = [[H(10), H(22)]];
  cut = M.addService(T, "Cut", 45, 15, 90).id; color = M.addService(T, "Colour", 120, 15, 380).id;
  M.addStaff(T, "Example Ana\nExample Bea"); [ana, bea] = T.staff.map((x: Any) => x.id);
};
const at = (date: string, start: number, staff: string) => ({ date, start, staff });
const book = (p: Any, svc = [cut], name = "Example Noura", more?: Any) => M.book(T, p, svc, { name, phone: "" }, now, more);
/** Two visits of one person that share a minute, counted here and not by the tool. */
const clashes = () => { const l = T.bookings.filter((b: Any) => b.state !== "off"), abs = (b: Any) => Date.parse(b.date + "T00:00:00Z") / 60000 + b.start; let n = 0; l.forEach((a: Any, i: number) => l.slice(i + 1).forEach((b: Any) => { if (a.staff === b.staff && abs(a) < abs(b) + b.min + b.tidy && abs(b) < abs(a) + a.min + a.tidy) n++; })); return n; };

describe("a place is booked once", () => {
  it("the same time is refused, and so is any time that touches the visit or its tidy-up", () => { fresh();
    expect(book(at("2026-12-29", H(14), ana))).toBeTruthy();
    for (const start of [H(14), H(13, 30), H(14, 30), H(14, 45), H(13, 15)]) expect(book(at("2026-12-29", start, ana)), String(start)).toBeNull();
    expect(book(at("2026-12-29", H(15), ana))).toBeTruthy(); expect(book(at("2026-12-29", H(13), ana))).toBeTruthy(); expect(book(at("2026-12-29", H(14), bea))).toBeTruthy(); expect(clashes()).toBe(0);
  });
  it("a visit ends by closing time and before a break; only the tidy-up may run past either", () => { fresh();
    M.find(T.staff, ana).breaks = [[H(15), H(15, 30)]];
    expect(M.why(T, at("2026-12-29", H(21, 15), ana), [cut], now)).toBe(""); expect(M.why(T, at("2026-12-29", H(21, 30), ana), [cut], now)).toBe("hours");
    expect(M.why(T, at("2026-12-29", H(14, 15), ana), [cut], now)).toBe(""); expect(M.why(T, at("2026-12-29", H(14, 30), ana), [cut], now)).toBe("break"); expect(M.why(T, at("2026-12-29", H(9, 45), ana), [cut], now)).toBe("hours");
  });
  it("nobody is booked on their day off, on a day they are away, on a closed date, in the past, or for a service they do not do", () => { fresh();
    const x = M.find(T.staff, ana); x.off = [2]; x.away = ["2026-12-30"]; T.closed = ["2026-12-31"]; M.find(T.staff, bea).does = [cut];
    expect(M.why(T, at("2026-12-29", H(14), ana), [cut], now)).toBe("off"); expect(M.why(T, at("2026-12-30", H(14), ana), [cut], now)).toBe("off"); expect(M.why(T, at("2026-12-31", H(14), ana), [cut], now)).toBe("closed");
    expect(M.why(T, at("2026-12-28", H(10), ana), [cut], { date: "2026-12-28", min: H(10, 1) })).toBe("past"); expect(M.why(T, at("2026-12-29", H(14), bea), [color], now)).toBe("skill");
    expect(M.ask(T, { svc: [cut, color], staff: bea, date: "2026-12-29", from: H(14), to: H(14) }, now).near.every((p: Any) => p.staff === ana)).toBe(true);
  });
  it("several services in one visit are one stretch with one person, with the longest tidy-up once", () => { fresh();
    const b = book(at("2026-12-29", H(10), ana), [cut, color]); expect([b.min, b.tidy, b.price]).toEqual([165, 15, 470]); expect(book(at("2026-12-29", H(12, 45), ana))).toBeNull(); expect(book(at("2026-12-29", H(13), ana))).toBeTruthy();
  });
});

describe("a place open past midnight", () => {
  it("one in the morning belongs to the evening that opened before it", () => { fresh(); T.hours[4] = [[H(16), H(2)]]; expect(M.at(T, "2026-12-31", H(1))).toBe(H(25)); expect(M.at(T, "2026-12-30", H(1))).toBeNull(); expect(M.why(T, at("2026-12-31", H(25), ana), [cut], now)).toBe(""); expect(M.why(T, at("2026-12-31", H(25, 30), ana), [cut], now)).toBe("hours"); });
  it("a break at one in the morning holds that night, and the night counts as past only after it", () => { fresh(); T.hours[4] = [[H(16), H(2)]]; M.find(T.staff, ana).breaks = [[H(1), H(1, 30)]]; expect(M.why(T, at("2026-12-31", H(24, 30), ana), [cut], now)).toBe("break"); expect(M.why(T, at("2026-12-31", H(24, 15), bea), [cut], { date: "2027-01-01", min: 10 })).toBe(""); expect(M.why(T, at("2026-12-31", H(24, 15), bea), [cut], { date: "2027-01-01", min: 20 })).toBe("past"); });
  it("hours that run into the next day's opening are refused", () => { fresh(); T.hours[4] = [[H(16), H(2)]]; T.hours[4] = [[H(16), H(11)]]; expect(M.problems(T).map((p: Any) => p.code)).toContain("hoursNext"); expect(M.ready(T)).toBe(false); });
});

describe("what is offered", () => {
  it("full means full: every start on the grid is tried, and an exact time between two of them too", () => { fresh();
    T.staff = [M.find(T.staff, ana)]; T.hours[2] = [[H(10), H(12)]]; book(at("2026-12-29", H(10), ana)); const q = { svc: [cut], date: "2026-12-29", from: H(10), to: H(12) };
    expect(M.ask(T, q, now).offer.start).toBe(H(11)); book(at("2026-12-29", H(11), ana)); const a = M.ask(T, q, now); expect(a.offer).toBeNull(); expect(a.near[0].date).toBe("2026-12-30");
    expect(M.ask(T, { svc: [cut], date: "2026-12-30", from: H(14, 7), to: H(14, 7) }, now).offer.start).toBe(H(14, 7));
  });
  it("two periods in a day: nothing is offered across the closed hours", () => { fresh(); T.hours[2] = [[H(9), H(12)], [H(16), H(22)]]; const l = E.slots(M.world(T, now), M.num("2026-12-29"), [color], ana); expect(l.map((s: Any) => s.start).filter((s: number) => s > H(10) && s < H(16))).toEqual([]); expect(l[0].start).toBe(H(9)); });
  it("a visit that cannot be done by anyone says so", () => { fresh(); T.staff.forEach((x: Any) => { x.does = [cut]; }); expect(M.ask(T, { svc: [color], date: "2026-12-29" }, now).why).toBe("skill"); });
});

describe("the waiting list", () => {
  const wait = (name: string, more = {}) => M.wait(T, { name, phone: "", svc: [cut], staff: ana, date: "2026-12-29", until: "2026-12-29", from: H(14), to: H(14), ...more });
  it("a freed place goes to the first who fits it, and to one person only", () => { fresh();
    const b = book(at("2026-12-29", H(14), ana)), first = wait("Example Hind"), second = wait("Example Dalal"); expect(M.fits(T, now)).toEqual([]);
    M.cancel(T, b.id); const f = M.fits(T, now); expect(f.map((x: Any) => x.who.id)).toEqual([first.id]); expect(f[0].place).toEqual(at("2026-12-29", H(14), ana)); expect(second.id).not.toBe(first.id);
  });
  it("the place is held while they are asked; no sends them back to their turn, and that day is not offered to them again", () => { fresh();
    const first = wait("Example Hind"), second = wait("Example Dalal"), f = M.fits(T, now)[0], b = M.give(T, first.id, f.place, now);
    expect(b.state).toBe("ask"); expect(book(at("2026-12-29", H(14), ana))).toBeNull(); expect(M.fits(T, now)).toEqual([]);
    M.no(T, b.id); expect(T.waiting.map((q: Any) => q.id)).toEqual([first.id, second.id]); expect(M.fits(T, now).map((x: Any) => x.who.id)).toEqual([second.id]);
  });
  it("yes makes it theirs, and nothing of the asking stays", () => { fresh(); const w = wait("Example Hind"), b = M.give(T, w.id, M.fits(T, now)[0].place, now); M.yes(T, b.id); expect(b).toMatchObject({ state: "ok" }); expect(b.wait).toBeUndefined(); expect(T.waiting).toEqual([]); });
});

describe("when the day changes", () => {
  it("someone away: each visit is named, the same time with someone else comes first, and no two are sent to one place", () => { fresh();
    const a = book(at("2026-12-29", H(14), ana)), b = book(at("2026-12-29", H(15), ana)), c = book(at("2026-12-29", H(14), bea)); M.find(T.staff, ana).away.push("2026-12-29");
    expect(M.broken(T, now).map((x: Any) => [x.booking.id, x.why])).toEqual([[a.id, "off"], [b.id, "off"]]); expect(M.options(T, b.id, now)[0]).toEqual({ kind: "same", place: at("2026-12-29", H(15), bea) });
    expect(M.settle(T, now)).toEqual([]); expect(M.broken(T, now)).toEqual([]); expect(clashes()).toBe(0); expect([a.state, b.state, c.state]).toEqual(["ask", "ask", "ok"]); expect(b.was).toEqual(at("2026-12-29", H(15), ana));
  });
  it("a customer who asked for one person is offered that person first", () => { fresh(); const b = book(at("2026-12-29", H(14), ana), [cut], "Example Hind", { only: ana }); M.find(T.staff, ana).away.push("2026-12-29"); expect(M.options(T, b.id, now)[0]).toEqual({ kind: "person", place: at("2026-12-30", H(14), ana) }); });
  it("a closed date, shorter hours and a person who left are found too; visits already past are left alone", () => { fresh();
    const a = book(at("2026-12-29", H(14), ana)), b = book(at("2026-12-30", H(21), ana)), c = book(at("2026-12-31", H(14), bea)); T.closed = ["2026-12-29"]; T.hours[3] = [[H(10), H(20)]]; M.drop(T, "staff", bea);
    expect(M.broken(T, now).map((x: Any) => x.why)).toEqual(["closed", "hours", "gone"]); expect(M.call(T, bea)).toBe("Example Bea"); expect([a.id, b.id, c.id]).toHaveLength(3); expect(M.broken(T, { date: "2027-01-02", min: 0 })).toEqual([]);
  });
  it("a visit keeps the length and the price it was booked with", () => { fresh(); const b = book(at("2026-12-29", H(14), ana)); Object.assign(M.find(T.services, cut), { min: 90, price: 200 }); expect(M.broken(T, now)).toEqual([]); const m = M.move(T, b.id, at("2026-12-29", H(16), ana), now); expect([m.min, m.price]).toEqual([45, 90]); expect(M.why(T, at("2026-12-29", H(17), ana), [cut], now)).toBe(""); });
  it("a service taken away does not trouble the visits it is in", () => { fresh(); book(at("2026-12-29", H(14), ana)); M.drop(T, "services", cut); expect(M.broken(T, now)).toEqual([]); });
});

describe("reminders, figures and customers", () => {
  it("tomorrow's visits, and today's when they were booked before; each once", () => { fresh();
    const a = book(at("2026-12-29", H(14), ana)), b = book(at("2026-12-28", H(15), ana)), c = book(at("2026-12-28", H(17), ana)); b.made = "2026-12-20"; expect(M.due(T, now).map((x: Any) => x.id)).toEqual([b.id, a.id]); a.told = { remind: now.date }; expect(M.due(T, now).map((x: Any) => x.id)).toEqual([b.id]); expect(c.state).toBe("ok");
    M.find(T.staff, ana).away.push("2026-12-28"); expect(M.due(T, now), "never one that must move first").toEqual([]);
  });
  it("income counts who came, never who is only booked or did not come", () => { fresh(); const l = [H(10), H(12), H(14), H(16)].map(s => book(at("2026-12-29", s, ana))); l[0].state = "came"; l[1].state = "missed"; M.cancel(T, l[2].id); expect(M.report(T, "2026-12-29", "2026-12-29")).toMatchObject({ visits: 3, came: 1, missed: 1, off: 1, income: 90, expected: 90, lost: 90 }); });
  it("a customer is late only by their own habit, from three visits, and is named once", () => { fresh();
    const past = (d: string, phone = "0551234567") => T.bookings.push({ id: "b" + T.n++, date: d, start: H(12), svc: [cut], staff: ana, name: "Example Hind", phone, state: "came", min: 45, tidy: 15, price: 90, made: d }); past("2026-10-12"); past("2026-11-09"); expect(M.overdue(T, now)).toEqual([]); past("2026-09-14", "+966 55 123 4567");
    const o = M.overdue(T, now); expect(o).toHaveLength(1); expect([o[0].usual, o[0].gone]).toEqual([28, 49]); T.asked = { [o[0].key]: "2026-12-28" }; expect(M.overdue(T, now)).toEqual([]); T.asked = {}; M.book(T, at("2026-12-30", H(14), ana), [cut], { name: "x", phone: "00966551234567" }, now); expect(M.overdue(T, now)).toEqual([]);
  });
  it("numbers as people write them", () => { fresh(); for (const s of ["0551234567", "٠٥٥١٢٣٤٥٦٧", "+966 55 123 4567", "00966551234567", "551234567", "9660551234567"]) expect(M.phone(s), s).toBe("966551234567"); expect(M.phone("+44 7700 900123")).toBe("447700900123"); for (const s of ["", "12345", "0112345678", "abc"]) expect(M.phone(s), s).toBeNull(); });
});

describe("what is typed and what is kept", () => {
  it("each missing thing is named, and nothing is booked before it is put right", () => { fresh(); const B = M.blank(""); expect(M.problems(B).map((p: Any) => p.code)).toEqual(["noService", "noStaff"]); M.addService(B, "", NaN); M.addStaff(B, "Example Ana"); B.staff[0].breaks.push([null, null]); B.hours[0].push([null, null]); expect(M.problems(B).map((p: Any) => p.code)).toEqual(["hoursTime", "serviceName", "serviceMin", "staffBreak"]); expect(M.ready(B)).toBe(false); });
  it("a service longer than any opening, or that nobody does, is said without stopping the rest", () => { fresh(); M.addService(T, "Long", 700); M.find(T.staff, ana).does = [cut]; M.find(T.staff, bea).does = [cut]; T.hours = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, [[H(10), H(20)]]])); expect(M.problems(T).map((p: Any) => p.code)).toEqual(["serviceNobody", "serviceLong", "serviceNobody"]); expect(M.ready(T)).toBe(true); });
  it("a saved copy comes back whole; anything else is refused", () => { fresh(); book(at("2026-12-29", H(14), ana)); expect(M.read(JSON.stringify(T))).toEqual(T); for (const s of ["", "{}", '{"v":1}', JSON.stringify({ ...T, v: 2 }), JSON.stringify({ ...T, bookings: [{ id: "b1" }] }), JSON.stringify({ ...T, hours: {} })]) expect(M.read(s), s.slice(0, 20)).toBeNull(); });
  it("the ready example has no clash, before and after someone is sent home", () => { fresh(); const w = E.sample(); expect(E.clashes(w)).toEqual([]); for (const p of ["layan", "maha", "rana"]) expect(E.clashes(E.away(w, p, 4).week), p).toEqual([]); });
});

describe("a place that empties with nobody waiting", () => {
  const freed = () => M.freed(T, now), who = (f: Any) => M.earlier(T, f, now).map((x: Any) => x.booking.name);
  it("lists those booked later that day or that week whom it suits, and nobody else", () => { fresh();
    M.find(T.staff, bea).does = [color]; const gone = book(at("2026-12-29", H(14), ana));
    book(at("2026-12-29", H(18), ana), [cut], "Example Later today"); book(at("2027-01-02", H(12), ana), [cut], "Example Later that week"); book(at("2027-01-05", H(12), ana), [cut], "Example Next week"); book(at("2026-12-29", H(11), ana), [cut], "Example Before it");
    book(at("2026-12-30", H(12), bea), [color], "Example Two hours"); book(at("2026-12-31", H(12), bea), [color], "Example Asked for Bea", { only: bea }); book(at("2026-12-29", H(15), ana), [cut], "Example Right after"); expect(freed()).toEqual([]);
    M.cancel(T, gone.id); expect(freed()).toHaveLength(1); expect(who(freed()[0])).toEqual(["Example Later that week", "Example Later today", "Example Right after"]); // two hours do not fit before the next visit; the week after is too far
  });
  it("holds the place while they are asked, their own visit untouched; yes moves them and frees their own place, no is not asked twice", () => { fresh();
    const gone = book(at("2026-12-29", H(14), ana)), a = book(at("2026-12-30", H(12), ana), [cut], "Example A"), b = book(at("2026-12-31", H(12), bea), [cut], "Example B"); M.cancel(T, gone.id); const f = freed()[0]; expect(who(f)).toEqual(["Example B", "Example A"]);
    const h = M.sooner(T, b.id, M.earlier(T, f, now)[0].place, now); expect(h.state).toBe("ask"); expect([b.date, b.start]).toEqual(["2026-12-31", H(12)]); expect(book(at("2026-12-29", H(14), ana))).toBeNull(); expect(freed()).toEqual([]); expect(M.report(T, "2026-12-01", "2026-12-31").visits).toBe(2);
    M.no(T, h.id); expect([b.date, b.staff, b.state]).toEqual(["2026-12-31", bea, "ok"]); expect(who(freed()[0])).toEqual(["Example A"]); const k = M.sooner(T, a.id, M.earlier(T, freed()[0], now)[0].place, now), done = M.yes(T, k.id);
    expect(done.id).toBe(a.id); expect([a.date, a.start, a.staff, a.state]).toEqual(["2026-12-29", H(14), ana, "ok"]); expect(T.bookings.some((x: Any) => x.early)).toBe(false); expect(freed().map((x: Any) => x.date)).toEqual(["2026-12-30"]); expect(who(freed()[0])).toEqual(["Example B"]); expect(clashes()).toBe(0);
  });
  it("someone waiting comes first, and a held place is let go when their own visit is cancelled", () => { fresh();
    const gone = book(at("2026-12-29", H(14), ana)), a = book(at("2026-12-30", H(12), ana), [cut], "Example A"); M.wait(T, { name: "Example Waiting", phone: "", svc: [cut], staff: ana, date: "2026-12-29", until: "2026-12-29", from: H(14), to: H(14) }); M.cancel(T, gone.id); expect(M.fits(T, now)).toHaveLength(1); expect(freed()).toEqual([]);
    M.leave(T, T.waiting[0].id); const h = M.sooner(T, a.id, at("2026-12-29", H(14), ana), now); expect(h).toBeTruthy(); M.cancel(T, a.id); expect(T.bookings.some((x: Any) => x.early)).toBe(false); expect(M.read(JSON.stringify(T)).freed).toHaveLength(2); T.freed = [{ date: "x" }]; expect(M.read(JSON.stringify(T)).freed).toEqual([]);
  });
  it("two thousand made-up steps: never two visits in one minute, and never one offered a place that breaks a rule", () => { fresh();
    let seed = 11; const R = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; }; let offered = 0, moved = 0;
    for (let i = 0; i < 2000; i++) {
      const live = T.bookings.filter((b: Any) => b.state === "ok" && !b.early), kind = R(5), day = M.add("2026-12-28", 1 + R(9)); if (kind < 2) book(at(day, H(10) + 15 * R(44), R(2) ? ana : bea), [R(4) ? cut : color], `Example ${i}`, R(4) ? undefined : { only: null }); else if (kind === 2 && live.length > 12) M.cancel(T, live[R(live.length)].id);
      else for (const f of freed().slice(0, 2)) for (const x of M.earlier(T, f, now).slice(0, 2)) {
        expect(x.place.date >= f.date && x.place.staff === f.staff && x.place.start >= f.start && x.place.start < f.start + f.min).toBe(true); expect(M.num(x.booking.date) - M.num(f.date)).toBeLessThan(7); offered++;
        const h = M.sooner(T, x.booking.id, x.place, now); if (!h) continue; if (R(2)) { M.yes(T, h.id); moved++; } else M.no(T, h.id); break;
      }
      if (i % 50 === 0) { expect(clashes()).toBe(0); expect(M.broken(T, now)).toEqual([]); }
    } expect(clashes()).toBe(0); expect(offered).toBeGreaterThan(100); expect(moved).toBeGreaterThan(40);
  });
});
