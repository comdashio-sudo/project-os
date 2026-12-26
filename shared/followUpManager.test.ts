// Follow-up Manager (client/public/tools/follow-up-manager): people who asked and did not buy. The mornings and the months are worked out here a second way,
// from the rule in words and each person's own history read backwards, and compared with what the tool shows; the list a person pastes is never read in silence.
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { STAGES } from "./storeStages";

type Event = { n: number; id: string; d: string; k: string; w?: string; c?: number; to?: string; amount?: number; why?: string };
type Person = { id: string; name: string; phone: string; about: string; value: number; first: string | null; added: string };
type Led = { from: string; people: Person[]; events: Event[]; rule: { gaps: number[]; rest: number[]; daily: number } };
type Due = { person: Person; state: { done: string | null }; next: { why: string; day: string } };
type Flow = { id: string; amount: number };
type Month = { start: number; end: number; amount: number; asked: Flow[]; brought: Flow[]; reopen: Flow[]; sold: Flow[]; lost: Flow[]; stop: Flow[]; wrote: string[]; back: string[]; why: Record<string, number> };
type Engine = {
  add: (d: string, n: number) => string; weekday: (d: string) => number; empty: (d: string, rule?: Led["rule"]) => Led; join: (l: Led, rows: Partial<Person & { k: string; d: string; c: number }>[], d: string) => Led;
  today: (l: Led, d: string) => { list: Due[]; wait: Due[]; decide: Due[]; rest: boolean }; all: (l: Led, d: string) => Due[]; record: (l: Led, e: Partial<Event>) => Led; refuse: (l: Led, e: Partial<Event>) => string | null;
  undo: (l: Led, n: number) => Led; phone: (t: string) => string | null; ledger: (l: Led, m: string) => Month; months: (l: Led, d: string) => string[]; ahead: (l: Led, d: string, n: number) => { count: number; rest: boolean }[]; LOST: string[];
};
type Row = { line: number; name: string; phone: string; about: string; d: string | null; k?: string; c: number; need: string[]; out?: string; either?: string[] };
type Settled = { asks: { id: string; open: boolean }[]; rows: Row[]; ready: boolean };
type Reader = {
  pasted: (t: string, today: string) => { grid?: unknown[][]; raws?: unknown[] }; table: (g: unknown[][], today: string) => { head: number; map: Record<string, number> }; rowsOf: (g: unknown[][], t: unknown, m: Record<string, number>) => unknown[];
  settle: (raws: unknown[], ans: object, today: string, led: Led) => Settled; people: (s: Settled) => Partial<Person>[];
};
const root = "client/public/tools", dir = `${root}/follow-up-manager`, context: Record<string, unknown> = { Intl, TextDecoder, Uint8Array }; context.window = context;
for (const file of [`${root}/collections/reader.js`, `${dir}/engine.js`, `${dir}/reader.js`, `${dir}/sheet.js`, `${dir}/example.js`]) runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
const E = context.FollowEngine as Engine, F = context.FollowReader as Reader, X = context.FollowExample as { day: string; make: (lang: string) => Led };
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// ── the second way ──
const history = (events: Event[], id: string) => events.filter(e => e.id === id).sort((a, b) => a.d.localeCompare(b.d) || a.n - b.n);
const workday = (d: string, rest: number[]) => { while (rest.includes(new Date(`${d}T00:00:00Z`).getUTCDay())) d = E.add(d, 1); return d; };
function verdict(own: Event[], rule: Led["rule"]): [string, string] | null {
  const list = own.filter(e => e.k !== "quiet"), end = list[list.length - 1];
  if (["sold", "lost", "stop"].includes(end.k)) return null;
  if (end.k === "promise") return ["promise", workday(end.to!, rule.rest)];
  if (end.k === "reply" || end.k === "reopen") return ["owed", workday(end.d, rule.rest)];
  if (end.k === "asked") return ["new", workday(end.d, rule.rest)];
  let sent = 0; for (let i = list.length - 1; i >= 0 && list[i].k === "sent"; i--) sent += list[i].c ?? 1;
  return [sent >= rule.gaps.length ? "decide" : "gap", workday(E.add(end.d, rule.gaps[Math.min(sent, rule.gaps.length) - 1]), rule.rest)];
}

function play(seed: number, each: (led: Led, day: string) => void) {
  const R = random(seed * 7919), int = (a: number, b: number) => a + Math.floor(R() * (b - a + 1)), pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)];
  const start = E.add("2026-11-01", int(0, 80)), rule = { gaps: Array.from({ length: int(1, 5) }, () => int(1, 7)), rest: pick([[5], [5, 6], [], [0, 3, 5]]), daily: pick([3, 6, 15, 40]) };
  const rows = Array.from({ length: 30 }, (_, i) => { const d = E.add(start, -int(0, 40)), k = pick(["asked", "sent", "sent", "reply"]); return { name: `c${i}`, value: pick([0, 500, 9000]), k, d, c: k === "sent" ? int(1, rule.gaps.length + 1) : 1, first: k === "asked" ? d : null }; });
  let led = E.join(E.empty(start, rule), rows, start); const away = int(8, 14);
  for (let i = 0; i < 40; i++) {
    const day = E.add(start, i); if (i && R() < 0.5) led = E.join(led, [{ name: `n${i}`, value: 100, k: "asked", d: day, first: day }], day);
    each(led, day); if (i >= away && i < away + 5) continue; // five days away
    const now = E.today(led, day), write = (e: Partial<Event>) => { led = E.record(led, { d: day, ...e }); };
    for (const x of now.list.concat(now.decide)) {
      const id = x.person.id, r = R();
      if (x.next.why === "decide") write(r < 0.4 ? { id, k: "reply" } : { id, k: "lost", why: "silent" });
      else if (x.next.why !== "gap") { if (r < 0.8) write({ id, k: "sent" }); else if (r < 0.9) write({ id, k: "sold", amount: int(1, 9e5) / 100 }); }
      else if (r < 0.5) { write({ id, k: "quiet" }); write({ id, k: "sent" }); }
      else if (r < 0.62) write({ id, k: "reply" }); else if (r < 0.72) write({ id, k: "promise", to: E.add(day, int(1, 12)) }); else if (r < 0.8) write({ id, k: "sold", amount: int(1, 9e5) / 100 }); else if (r < 0.9) write({ id, k: "lost", why: pick(E.LOST) }); else if (r < 0.95) write({ id, k: "stop" });
    }
    const p = pick(led.people), back = { id: p.id, d: E.add(day, -int(0, 4)), k: pick(["reply", "reopen", "sold", "stop"]), amount: 77.7 }; if (!E.refuse(led, back)) led = E.record(led, back); // something remembered late
  }
  return { led, last: E.add(start, 39) };
}

describe("follow-up manager: the mornings", () => {
  it("over 60 made-up periods of 40 days, five of them away: every list is the one the rule gives, and nobody is written to past it", () => {
    let mornings = 0, chased = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { led } = play(seed, (now, day) => {
        mornings++; const rank: Record<string, number> = { owed: 0, new: 1, promise: 2, gap: 3, decide: 4 };
        const due = now.people.map(p => ({ p, v: verdict(history(now.events, p.id), now.rule) })).filter(x => x.v && x.v[1] <= day).sort((a, b) => rank[a.v![0]] - rank[b.v![0]] || a.v![1].localeCompare(b.v![1]) || b.p.value - a.p.value || (a.p.id < b.p.id ? -1 : 1));
        const of = (...why: string[]) => due.filter(x => why.includes(x.v![0])).map(x => x.p.id), rest = now.rule.rest.includes(E.weekday(day)), chase = of("gap"), shown = E.today(now, day), ids = (l: Due[]) => plain(l.map(x => x.person.id));
        expect(shown.rest).toBe(rest); expect(ids(shown.list)).toEqual(rest ? [] : [...of("owed", "new", "promise"), ...chase.slice(0, now.rule.daily)]);
        expect(ids(shown.wait)).toEqual(rest ? [...of("owed", "new", "promise"), ...chase] : chase.slice(now.rule.daily)); expect(ids(shown.decide).sort()).toEqual(rest ? [] : of("decide").sort());
      });
      for (const p of led.people) history(led.events, p.id).forEach((e, i, own) => {
        const before = own.slice(0, i).filter(x => x.n < e.n); expect(before.some(x => x.k === "stop")).toBe(false);
        if (e.k === "sent" && e.w === "gap") { chased++; expect(verdict(before, led.rule)![0]).toBe("gap"); expect(before.some(x => x.k === "quiet" && x.d === e.d)).toBe(true); }
      });
    }
    expect(mornings).toBe(2400); expect(chased).toBeGreaterThan(1000);
  });
  it("offers no message before the owner says there was no reply, none past the limit, and none ever to someone who asked to stop", () => {
    const day = "2027-01-04", led = E.join(E.empty(day, { gaps: [1, 1], rest: [], daily: 9 }), [{ name: "a", k: "sent", d: "2027-01-01", c: 1 }, { name: "b", k: "sent", d: "2027-01-01", c: 2 }, { name: "c", k: "reply", d: "2027-01-01" }], day);
    expect(E.refuse(led, { id: "p1", d: day, k: "sent" })).toBe("look"); expect(E.refuse(E.record(led, { id: "p1", d: day, k: "quiet" }), { id: "p1", d: day, k: "sent" })).toBeNull();
    expect(E.refuse(E.record(led, { id: "p2", d: day, k: "quiet" }), { id: "p2", d: day, k: "sent" })).toBe("limit");
    const off = E.record(led, { id: "p3", d: day, k: "stop" }); for (const k of ["sent", "reply", "reopen", "promise", "sold"]) expect(E.refuse(off, { id: "p3", d: "2027-02-01", k, to: "2027-02-05", amount: 1 }), k).toBe("stopped");
  });
  it("undo takes back exactly the last thing recorded", () => {
    const led = X.make("en"), more = E.record(led, { id: "p6", d: X.day, k: "sent" }); expect(plain(E.undo(more, more.events[more.events.length - 1].n))).toEqual(plain(led));
  });
});

describe("follow-up manager: the month closes", () => {
  it("in every month: open at the start and came in, less went out, is who is really open at the end; sales to the halala", () => {
    for (let seed = 101; seed <= 160; seed++) {
      const { led, last } = play(seed, () => undefined), first = led.from.slice(0, 7);
      for (const month of E.months(led, last)) {
        const m = E.ledger(led, month), came = (p: Person) => (p.first && p.first.slice(0, 7) >= first ? p.first : p.added).slice(0, 7);
        const open = (upto: (ym: string) => boolean) => led.people.filter(p => upto(came(p)) && (history(led.events, p.id).filter(e => upto(e.d.slice(0, 7)) && ["sold", "lost", "stop", "reopen"].includes(e.k)).pop()?.k ?? "reopen") === "reopen").length;
        expect([m.start, m.end], `${seed} ${month}`).toEqual([open(ym => ym < month), open(ym => ym <= month)]);
        expect(m.start + m.asked.length + m.brought.length + m.reopen.length - m.sold.length - m.lost.length - m.stop.length).toBe(m.end);
        const here = led.events.filter(e => e.d.slice(0, 7) === month); expect(Math.round(m.amount * 100)).toBe(here.filter(e => e.k === "sold").reduce((a, e) => a + Math.round(e.amount! * 100), 0));
        expect(m.lost.length).toBe(Object.values(m.why).reduce((a, n) => a + n, 0)); expect(plain(m.wrote).sort()).toEqual([...new Set(here.filter(e => e.k === "sent").map(e => e.id))].sort());
      }
    }
  });
  it("the store's picture shows the example's own figures", () => {
    const led = X.make("ar"), now = E.today(led, X.day), open = E.all(led, X.day).filter(x => !x.state.done), stage = STAGES.FOLLOW_UP_MANAGER;
    expect(stage.rows!.map(row => row.value)).toEqual([now.list.length, now.list.filter(x => ["owed", "new"].includes(x.next.why)).length, now.decide.length].map(String));
    expect(stage.paper!.lines.slice(0, 2).map(line => line.value)).toEqual([String(open.length), open.reduce((a, x) => a + x.person.value, 0).toLocaleString("en-US")]);
  });
});

describe("follow-up manager: the list a person pastes", () => {
  const today = "2026-12-25", none = E.empty(today), read = (text: string, ans: object = { kind: "sent" }) => { const p = F.pasted(text, today); const table = p.grid && F.table(p.grid, today); return F.settle(table ? F.rowsOf(p.grid!, table, table.map) : p.raws!, ans, today, none); };
  it("reads names, numbers and dates in the ways a phone writes them", () => {
    const s = read("1- أبو تركي 20/12\nمحمد القحطاني - 0551234567 - 3/12/2026 مطبخ 3 متر\n• سارة، ٠٥٥ ٧٧٧ ٨٨٨٩، 12 ديسمبر، تصوير زواج\n+971 50 123 4567 شركة النور 2026-12-01\nنورة أمس\nالأحد ٢٠ / ١٢ فيصل\nSara, Dec 20th");
    expect(s.rows.map(r => [r.name, r.d, E.phone(r.phone), r.about, r.need.length])).toEqual([["أبو تركي", "2026-12-20", null, "", 0], ["محمد القحطاني", "2026-12-03", "966551234567", "مطبخ 3 متر", 0], ["سارة", "2026-12-12", "966557778889", "تصوير زواج", 0], ["شركة النور", "2026-12-01", "971501234567", "", 0], ["نورة", "2026-12-24", null, "", 0], ["فيصل", "2026-12-20", null, "", 0], ["Sara", "2026-12-20", null, "", 0]]);
    expect(s.ready).toBe(true);
  });
  // quality, 2026-12-26: «Omar 20 Dec» was read as «O» on 20 March
  it("a month is read only as a whole word, so a name that holds one stays whole; a name that is a month is asked about", () => {
    const one = (line: string) => F.settle(F.pasted(line, "2026-12-25").raws!, { kind: "sent" }, "2026-12-25", E.empty("2026-12-25")).rows[0];
    const months = [["January", "Jan", "يناير"], ["February", "Feb", "فبراير"], ["March", "Mar", "مارس"], ["April", "Apr", "أبريل"], ["May", "May", "مايو"], ["June", "Jun", "يونيو"], ["July", "Jul", "يوليو"], ["August", "Aug", "أغسطس"], ["September", "Sept", "سبتمبر"], ["October", "Oct", "أكتوبر"], ["November", "Nov", "نوفمبر"], ["December", "Dec", "ديسمبر"]];
    const wrong: string[] = [];
    for (const name of ["Omar", "Ammar", "Marwan", "Mariam", "Samar", "Maya", "Mayar", "Julia", "Julian", "Junaid", "Augustine", "Octavia", "Novak", "Declan", "Janna", "Rajan", "Febin", "Avril", "Septimus", "عمر", "عمار", "مارسيل", "ممارس", "مايا", "يوليا", "أمسية", "اليومي", "ديسمبري"]) months.forEach((words, m) => { for (const word of words) for (const line of [`${name} 20 ${word}`, `${name} ${word} 20`, `20 ${word} ${name}`]) { const row = one(line), day = `2026-${String(m + 1).padStart(2, "0")}-20`; if (row.name !== name || row.d !== day) wrong.push(`${line} -> ${row.name} ${row.d}`); } });
    expect(wrong).toEqual([]);
    for (const [line, name, day] of [["May 20 Dec", "May", "2026-12-20"], ["April 24/12", "April", "2026-12-24"], ["يناير للعطور 20 نوفمبر", "يناير للعطور", "2026-11-20"]]) { const row = one(line); expect([row.name, row.d], line).toEqual([name, day]); expect(row.need, line).toContain("odd"); }
  });
  it("asks what the list leaves open, once, and lets nobody in before every line is settled", () => {
    expect(read("a 20/12", {}).ready).toBe(false); // what the date is the day of
    const order = read("a 3/4\nb 5/6"); expect(order.asks.find(a => a.id === "order")!.open).toBe(true); expect(order.ready).toBe(false);
    expect(read("a 3/4\nb 5/6", { kind: "sent", order: "mdy", rows: { 1: { ok: ["old"] }, 2: { ok: ["old"] } } }).rows.map(r => r.d)).toEqual(["2026-03-04", "2026-05-06"]);
    const both = read("a 25/12\nb 12/25\nc 3/4"); expect(both.rows[2].need).toEqual(["either"]); expect(plain(both.rows[2].either)).toEqual(["2026-04-03", "2026-03-04"]); // written both ways: line by line
    const need = (text: string) => read(text).rows[read(text).rows.length - 1].need.join();
    expect(need("فهد")).toBe("date"); expect(need("a 20/12\nعلي 5/12 ثم 7/12")).toBe("two"); expect(need("a 30/12/2026")).toBe("future"); expect(need("a 31/12")).toBe("old"); expect(need("a 0551234567 20/12\nb 0551234567 21/12")).toBe("twin"); expect(need("a 5511223344 20/12")).toBe("phone"); expect(need("0551234567 20/12")).toBe("name");
  });
  it("in a sheet, asks what each word of the state means, so nobody who bought is chased", () => {
    const text = "العميل\tالجوال\tآخر تواصل\tالحالة\tعدد الرسائل\nأ\t0551234567\t20/12/2026\tيفكر\t2\nب\t0551234568\t21/12/2026\tتم البيع\t1\nج\t0551234569\t22/12/2026\tلا يريد\t1", open = read(text);
    expect(open.asks.find(a => a.id === "status")!.open).toBe(true); expect(open.ready).toBe(false);
    const s = read(text, { kind: "sent", status: { "يفكر": "open", "تم البيع": "out", "لا يريد": "stop" } }); expect(s.ready).toBe(true); expect(s.rows.map(r => r.out ?? r.k)).toEqual(["sent", "status", "stop"]); expect(s.rows[0].c).toBe(2); expect(F.people(s)).toHaveLength(2);
  });
  it("knows someone already in the record, and does not bring back who asked to stop", () => {
    const led = E.record(E.join(none, [{ name: "سارة", phone: "0557778889", k: "reply", d: "2026-12-01" }, { name: "فهد", k: "reply", d: "2026-12-01" }], today), { id: "p1", d: today, k: "stop" });
    const s = F.settle(F.pasted("س 00966557778889 20/12\nفَهد 20/12", today).raws!, { kind: "sent" }, today, led); expect(s.rows.map(r => r.need.join())).toEqual(["stopped", "known"]);
  });
  it("opens a chat only for a number that is whole", () => {
    for (const [text, want] of [["0551234567", "966551234567"], ["٠٥٥١٢٣٤٥٦٧", "966551234567"], ["551234567", "966551234567"], ["+966 55 123 4567", "966551234567"], ["+9660551234567", "966551234567"], ["00201012345678", "201012345678"], ["055123456", null], ["0112345678", null], ["1234567890", null]] as const) expect(E.phone(text), text).toBe(want);
  });
});

describe("follow-up manager: what stays on the device", () => {
  it("sends nothing from its page, and says so with the button that erases everything", () => {
    for (const file of ["app.js", "engine.js", "reader.js", "sheet.js", "example.js"]) { expect(existsSync(`${dir}/${file}`)).toBe(true); expect(readFileSync(`${dir}/${file}`, "utf8"), file).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Image/); }
    const app = readFileSync(`${dir}/app.js`, "utf8"); expect(app).toContain("امسح كل شيء من هذا الجهاز"); expect(app).not.toMatch(/ChatGPT|AI chat/);
  });
});
