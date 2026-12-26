import { describe, expect, it } from "vitest";
import "../client/public/tools/collections/plan.js";
import "../client/public/tools/collections/reader.js";
import "../client/public/tools/collections/example.js";
import { collectionsPlan } from "../server/domain/collections";
import { STAGES } from "./storeStages";

// The day's work in the browser is the server engine's: same stages, same next dates, same totals. Made-up names only.
const P = (globalThis as any).CollectPlan;
const item = (who: string, num: string, v: number, due: string, more: any = {}) => ({ who, key: who.toLowerCase(), num, v, cur: "SAR", due, credit: v < 0, phone: null, email: null, ...more });
const ledger = (items: any[], events: any[] = []) => ({ items: P.identify(items), events, imports: [] });

describe("collections plan against the server's engine", () => {
  it("1,000 random ledgers give the same customers, stages, dates and totals", () => {
    let seed = 5, n = 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
    for (let t = 0; t < 1000; t++) {
      const day = P.addDays("2026-12-20", int(0, 14)), items: any[] = [], mine: any[] = [], theirs: any[] = [];
      for (let d = 0, D = int(1, 5); d < D; d++) for (let i = 0, I = int(1, 4); i < I; i++) {
        const id = `d${d}|SAR|n:${i}`, v = int(100, 9_000_000) / 100, due = P.addDays(day, int(-120, 20)); items.push({ id, key: `d${d}`, who: `D${d}`, num: `I${d}${i}`, v, cur: "SAR", due });
        if (rnd() < 0.2) { const on = P.addDays(day, int(P.between(due, day) < -3 ? 0 : -10, 10)); mine.push({ type: "promise", id, on, date: P.addDays(day, -12) }); theirs.push({ type: "promise", itemId: id, date: on, at: "2026-12-01" }); }
        if (rnd() < 0.2) { const amount = int(1, Math.floor(v * 100)) / 100; mine.push({ type: "paid", id, amount, date: day }); theirs.push({ type: "paid", itemId: id, amount, date: day }); }
        if (rnd() < 0.1) { mine.push({ type: "dispute", id, date: day }); theirs.push({ type: "dispute", itemId: id, date: day }); }
      }
      const sent = Array.from({ length: int(0, 5) }, () => ({ d: int(0, 4), stage: ["polite", "firm", "final"][int(0, 2)], date: P.addDays(day, -int(0, 20)) })).sort((a, b) => a.date.localeCompare(b.date));
      sent.forEach(e => { mine.push({ type: "reminded", group: `d${e.d}|SAR`, stage: e.stage, date: e.date }); theirs.push({ type: "reminded", debtor: `D${e.d}`, stage: e.stage, channel: "email", date: e.date }); });
      const a = P.today({ items, events: mine }, day);
      const b = collectionsPlan(items.map(i => ({ id: i.id, kind: "invoice", number: i.num, debtor: i.who, email: null, phone: null, issueDate: null, dueDate: i.due, amount: i.v, paid: 0, currency: "SAR", government: false, submittedDate: null, row: 1 })) as any, theirs as any, { today: day });
      const sorted = (l: any[]) => l.sort((x, y) => (x[0] < y[0] ? -1 : 1));
      expect(sorted(a.customers.map((c: any) => [c.who, c.open, c.overdue, c.stage, c.next, c.decide, Object.values(c.ages)]))).toEqual(sorted(b.debtors.map(d => [d.debtor, d.open, d.overdue, d.stage, d.nextReminder, d.needsDecision, Object.values(d.buckets)])));
      expect(sorted(a.remind.map((c: any) => [c.who, c.asked]))).toEqual(sorted(b.board.remind.map(r => [r.debtor, r.amount]))); // and both ask for the same money: what is late
      n += a.customers.length;
    }
    expect(n).toBeGreaterThan(2000);
  });
});

describe("collections plan: letters and the next file", () => {
  const day = "2026-12-27";
  it("writes the day in words and keeps the number apart from the amount", () => {
    const c = P.today(ledger([item("Alpha", "INV-1", 1000, "2026-11-05")]), day).remind[0];
    expect(P.letter(c, "ar", "مثال", day).body).toContain("الفاتورة INV-1 بمبلغ 1,000.00 ريال، مستحقة منذ 5 نوفمبر 2026"); expect(P.letter(c, "en", "Example", day).body).toContain("Invoice INV-1: SAR 1,000.00, due 5 November 2026 (52 days ago)");
  });
  it("asks only for what is late, at every stage and after any reminders; what is near is told apart, and what is far is left out", () => {
    const voices = new Set<string>();
    for (const late of [1, 5, 33, 69]) for (const ahead of [0, 1, 3, 4, 14]) for (const sent of [[], ["polite"], ["polite", "firm"]]) for (const lang of ["ar", "en"]) {
      const l = ledger([item("Alpha", "INV-1", 57160, P.addDays(day, -late)), item("Alpha", "INV-2", 24840, P.addDays(day, ahead))], sent.map((stage, i) => ({ type: "reminded", group: "alpha|SAR", stage, date: P.addDays(day, i * 7 - 30) })));
      const m = P.letter(P.today(l, day).customers[0], lang, "", day), [asks, near = ""] = m.body.split(/ولم يحن موعد|Not due yet/), said = `${late} late, ${ahead} ahead, ${sent.length} sent, ${lang}`;
      voices.add(m.voice); expect(m.subject, said).toContain("57,160.00"); expect(asks, said).toMatch(/(المطلوب|Total): (SAR )?57,160\.00/); expect(m.body, said).not.toContain("82,000"); expect(asks, said).not.toContain("INV-2"); expect(near.includes("INV-2"), said).toBe(ahead <= 3);
    }
    expect([...voices].sort()).toEqual(["final", "firm", "first", "polite", "very"]);
  });
  it("a first message never claims an earlier one and is never called final, however late", () => {
    const m = P.letter(P.today(ledger([item("Alpha", "1", 1000, "2026-06-01")]), day).remind[0], "en", "", day); expect(m.voice).toBe("very"); expect(m.body).not.toMatch(/final|earlier reminder/i);
  });
  it("no reminder falls on a Friday or a Saturday", () => {
    for (let k = 0; k < 14; k++) { const d = P.addDays(day, k), T = P.today(ledger([item("Alpha", "1", 1000, "2026-11-05")]), d); if ([5, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) expect(T.remind).toHaveLength(0); }
  });
  it("asks only for what is past its day: what falls due in the next days stands apart, outside the total, in both languages", () => {
    const c = P.today(ledger([item("Alpha", "1", 1000, "2026-11-20"), item("Alpha", "2", 400, P.addDays(day, 3)), item("Alpha", "3", 70, P.addDays(day, 30))]), day).remind[0];
    expect([c.asked, c.coming, c.overdue, c.open]).toEqual([1000, 400, 1000, 1470]);
    const ar = P.letter(c, "ar", "", day), en = P.letter(c, "en", "", day);
    expect(ar.subject).toContain("1,000.00"); expect(ar.body.indexOf("المطلوب: 1,000.00")).toBeGreaterThan(0); expect(ar.body.indexOf("الفاتورة 2")).toBeGreaterThan(ar.body.indexOf("غير محسوب في المطلوب")); expect(ar.body.indexOf("غير محسوب في المطلوب")).toBeGreaterThan(ar.body.indexOf("المطلوب: "));
    expect(en.body).toContain("Total: SAR 1,000.00"); expect(en.body.indexOf("Invoice 2")).toBeGreaterThan(en.body.indexOf("Not due yet, and not counted in the total above:")); expect(ar.body + en.body).not.toMatch(/1,400|الفاتورة 3|Invoice 3/);
  });
  it("NEGATIVE: with nothing late the message is a friendly one and never says a due date has passed, even after a promise was missed", () => {
    const l = ledger([item("Alpha", "1", 500, P.addDays(day, 2))]); l.events.push({ type: "promise", id: l.items[0].id, on: P.addDays(day, -1), date: P.addDays(day, -9) } as never);
    const c = P.today(l, day).customers[0], m = P.letter(c, "en", "", day); expect([c.asked, c.coming, m.voice]).toEqual([500, 0, "polite"]); expect(m.body).not.toMatch(/past their due date|overdue|ago|promised/);
  });
  it("a credit that covers what is late leaves only what is coming due to ask for, less the credit", () => {
    const c = P.today(ledger([item("Alpha", "1", 300, "2026-11-20"), item("Alpha", "2", 900, P.addDays(day, 2)), item("Alpha", "CN", -500, "2026-11-20")]), day).customers[0]; expect([c.asked, c.coming]).toEqual([700, 0]); const m = P.letter(c, "ar", "", day);
    expect(m.voice).toBe("polite"); expect(m.body).toContain("ولكم لدينا رصيد 500.00 ريال، وهو يغطي ما فات موعده"); expect(m.body).not.toMatch(/الفاتورة 1 |المطلوب|متأخر/);
  });
  it("with nothing late, an invoice due in the next three days is told by its day, and nobody is asked to pay now", () => {
    const c = P.today(ledger([item("Alpha", "2", 900, P.addDays(day, 2)), item("Alpha", "3", 70, P.addDays(day, 30))]), day).remind[0], ar = P.letter(c, "ar", "", day), en = P.letter(c, "en", "", day);
    expect(ar.body).toContain("الفاتورة 2 بمبلغ 900.00 ريال، تستحق يوم "); expect(ar.subject).toContain("الفاتورة 2 تستحق يوم "); expect(en.body).toMatch(/Invoice 2: SAR 900.00, due on \d+ \w+ \d{4}/);
    expect(ar.subject + ar.body).not.toMatch(/المطلوب|السداد|سداد|متأخر|الفاتورة 3/); expect(en.subject + en.body).not.toMatch(/Total|pay|overdue|late|Invoice 3/i); expect(ar.subject + en.subject).not.toContain("900.00");
  });
  it("part payments under one number are matched to themselves in the next file, whatever the order of its rows", () => {
    const l = ledger([item("Alpha", "7", 100, "2026-10-01"), item("Alpha", "7", 200, "2026-11-01"), item("Alpha", "7", 300, "2026-12-01")]), d = P.compare(l, P.identify([item("Alpha", "7", 300, "2026-12-01"), item("Alpha", "7", 150, "2026-11-01")]), day);
    expect([d.gone.map((o: any) => o.v), d.less.map((x: any) => [x.was, x.now]), d.same.length, d.moved.length, d.added.length]).toEqual([[100], [[200, 150]], 1, 0, 0]);
  });
  it("takes a credit off what is asked, and never mixes currencies", () => {
    const T = P.today(ledger([item("Alpha", "1", 1000, "2026-11-05"), item("Alpha", "CN", -400, "2026-11-05"), item("Alpha", "2", 50, "2026-11-05", { cur: "USD" })]), day);
    expect(T.remind.map((c: any) => [c.cur, c.asked]).sort()).toEqual([["SAR", 600], ["USD", 50]]); expect(T.totals).toHaveLength(2);
  });
  it("tells what went down, moved, disappeared and arrived in the next file", () => {
    const a = ledger([item("Alpha", "1", 100, "2026-11-01"), item("Alpha", "2", 200, "2026-11-01"), item("Bravo", "3", 300, "2026-11-01")]);
    const d = P.compare(a, P.identify([item("Alpha", "1", 60, "2026-11-01"), item("Alpha", "2", 200, "2026-11-15"), item("Bravo", "4", 9, "2026-11-01")]), day);
    expect([d.less.length, d.moved.length, d.gone.length, d.added.length]).toEqual([1, 1, 1, 1]); expect(d.gone[0].num).toBe("3");
  });
  it("a payment recorded here that the next file doesn't show is asked about, not lost", () => {
    const l = ledger([item("Alpha", "1", 100, "2026-11-01")]); l.events.push({ type: "paid", id: l.items[0].id, amount: 40, date: day } as never);
    const d = P.compare(l, P.identify([item("Alpha", "1", 100, "2026-11-01")]), day); expect(d.kept).toMatchObject([{ paid: 40, file: 100 }]);
  });
  it("a line the file says is on hold is counted and never reminded, until the file stops saying so", () => {
    const on = { ...item("Alpha", "1", 100, "2026-11-01"), hold: true }, l = P.hold(ledger([on as never]), day), c = P.customers(l, day)[0];
    expect([c.open, c.stage, c.wait]).toEqual([100, null, "disputed"]); expect(P.hold(l, day).events).toHaveLength(1);
    expect(P.customers(P.hold({ ...l, items: l.items.map((i: any) => ({ ...i, hold: false })) }, day), day)[0].stage).toBe("firm");
  });
  it("the store's picture shows the very figures of the ready example", () => {
    const R = (globalThis as any).CollectReader, X = (globalThis as any).CollectExample;
    for (const lang of ["ar", "en"] as const) {
      const items = P.identify(R.read(X.grid(lang, false), X.answers(R, lang), X.day).items), T = P.today({ items, events: X.events(items, P), imports: [] }, X.day), S = STAGES.COLLECTIONS;
      const rows = T.remind.slice(0, 3); expect(S.rows!.map(row => row.value)).toEqual(rows.map((c: any) => c.asked.toLocaleString("en-US")));
      rows.forEach((c: any, i: number) => { expect(c.who).toContain(S.rows![i].label[lang].split(":")[0]); if (i < 2) expect(S.rows![i].label[lang]).toContain(String(c.oldest)); }); expect(rows[2].why).toBe("broken");
      expect(S.paper!.lines[0].value).toBe(P.money(T.totals[0].open, "SAR", "en").replace("SAR ", "")); expect(S.verdict!.text[lang]).toContain(String(T.remind.length));
    }
  });
  it("a payment on a line of its own under an invoice's number is that invoice's: paid and remaining, never a credit, and never taken off another invoice", () => {
    const l = ledger([item("Alpha", "5", 1000, "2026-11-01"), item("Alpha", "5", -400, "2026-11-01"), item("Alpha", "6", 500, "2027-03-01"), item("Alpha", "6", -100, "2027-03-01"), item("Alpha", "CN-1", -50, "2026-11-01")]);
    const c = P.today(l, day).customers[0], ar = P.letter(c, "ar", "", day).body, en = P.letter(c, "en", "", day).body;
    expect([c.open, c.overdue, c.credits, c.asked, c.items.length]).toEqual([1000, 600, 50, 550, 3]);
    expect(ar).toContain("الفاتورة 5 وأصلها 1,000.00 ريال، سُدد منها 400.00 ريال والمتبقي 600.00 ريال"); expect(en).toContain("Invoice 5: SAR 1,000.00, of which SAR 400.00 is paid and SAR 600.00 remains"); expect(ar).toContain("يُخصم رصيد لكم: 50.00 ريال");
    const bare = ledger([item("Alpha", "", 200, "2026-11-01")]); bare.events.push({ type: "paid", id: bare.items[0].id, amount: 50, date: day } as never);
    expect(P.letter(P.today(bare, day).customers[0], "ar", "", day).body).toContain("• مبلغ أصله 200.00 ريال، سُدد منه 50.00 ريال والمتبقي 150.00 ريال، مستحق منذ");
  });
});
