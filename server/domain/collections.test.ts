// D127-COLLECT: every rule of the Collections Agent's engine, on fixed dates. Every name, number and address is made up (*.example.test).
import { describe, expect, it } from "vitest";
import {
  addWorkdays, bucketOf, cashForecast, collectionsPlan, debtorPlans, draftReminder, governmentDeadlines, itemStates, messageLinks, nextWorkday, normalisePhone,
  parseAmount, parseDate, parseDelimited, readCollectionRows, todayBoard, FINAL_REMINDERS_BEFORE_DECISION, type CollectionEvent, type CollectionItem,
} from "./collections";

const TODAY = "2026-12-21"; // a Monday
const item = (over: Partial<CollectionItem> = {}): CollectionItem => ({
  id: over.id ?? "i1", kind: "invoice", number: "INV-1", debtor: "Example Trading", email: "ap@client.example.test", phone: "966500000001",
  issueDate: null, dueDate: TODAY, amount: 1000, paid: 0, currency: "SAR", government: false, submittedDate: null, row: 2, ...over,
});
const dueDaysAgo = (days: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
const planFor = (items: CollectionItem[], events: CollectionEvent[] = [], today = TODAY) => debtorPlans(itemStates(items, events, today), events, today);

describe("reading cells", () => {
  it("reads amounts written every way they come: SAR, Arabic digits, commas, a comma decimal, brackets", () => {
    expect(parseAmount("SAR 12,500.50")).toBe(12500.5);
    expect(parseAmount("١٢٬٥٠٠٫٥٠ ر.س")).toBe(12500.5);
    expect(parseAmount("1.234,50")).toBe(1234.5);
    expect(parseAmount("(1,000)")).toBe(-1000);
    expect(parseAmount(750)).toBe(750);
    expect(parseAmount("—")).toBeNull();
    expect(parseAmount(null)).toBeNull();
  });
  it("reads dates day first, ISO, Excel serials and Date cells; refuses what is not a date", () => {
    expect(parseDate("21/12/2026")).toBe("2026-12-21");
    expect(parseDate("٢١-١٢-٢٠٢٦")).toBe("2026-12-21");
    expect(parseDate("2026-12-21")).toBe("2026-12-21");
    expect(parseDate("12/21/2026")).toBe("2026-12-21"); // 21 cannot be a month
    expect(parseDate("03/04/2026")).toBe("2026-04-03"); // ambiguous: day first
    expect(parseDate(46377)).toBe("2026-12-21");
    expect(parseDate(new Date(Date.UTC(2026, 11, 21)))).toBe("2026-12-21");
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("soon")).toBeNull();
    expect(parseDate("")).toBeUndefined();
  });
  it("puts Saudi mobile numbers in international form for WhatsApp", () => {
    expect(normalisePhone("0500000001")).toBe("966500000001");
    expect(normalisePhone("+966 50 000 0001")).toBe("966500000001");
    expect(normalisePhone("٠٥٠٠٠٠٠٠٠١")).toBe("966500000001");
    expect(normalisePhone("123")).toBeNull();
  });
  it("splits a CSV with quotes and a sheet pasted as tab-separated text", () => {
    expect(parseDelimited('Customer,Amount\r\n"Example, Ltd","1,200"\n')).toEqual([["Customer", "Amount"], ["Example, Ltd", "1,200"]]);
    expect(parseDelimited("العميل\tالمبلغ\nشركة المثال\t500")).toEqual([["العميل", "المبلغ"], ["شركة المثال", "500"]]);
  });
});

describe("importing a sheet", () => {
  it("finds an English header below a title and imports each row; a missing due date is the invoice date plus the terms", () => {
    const rows = [
      ["Receivables report"], [],
      ["Invoice No.", "Customer", "Invoice Date", "Due Date", "Amount (SAR)", "Paid", "Email", "Mobile"],
      ["INV-1", "Example Trading", "01/11/2026", "01/12/2026", "10,000", "2,000", "AP@Client.example.test", "0500000001"],
      ["INV-2", "Example Builders", "15/11/2026", "", "5,000", "", "", ""],
      ["", "", "", "", "15,000", "", "", ""], // a totals line
      ["INV-3", "Example Zero", "", "01/12/2026", "", "", "", ""], // no amount
    ];
    const result = readCollectionRows(rows, { today: TODAY });
    expect(result.headerRow).toBe(3);
    expect(result.columns.amount).toBe("Amount (SAR)");
    expect(result.items.map(i => [i.number, i.debtor, i.dueDate, i.amount, i.paid, i.email, i.phone])).toEqual([
      ["INV-1", "Example Trading", "2026-12-01", 10000, 2000, "ap@client.example.test", "966500000001"],
      ["INV-2", "Example Builders", "2026-12-15", 5000, 0, null, null],
    ]);
    expect(result.skipped).toEqual([{ row: 6, reason: "TOTAL_LINE" }, { row: 7, reason: "NO_AMOUNT", number: "INV-3" }]);
  });
  it("reads an Arabic sheet with a balance column, a claim, a government flag and Arabic digits; skips what it must, saying why", () => {
    const rows = [
      ["رقم الفاتورة", "اسم العميل", "تاريخ الاستحقاق", "القيمة", "المتبقي", "النوع", "جهة حكومية", "تاريخ التقديم"],
      ["١٠١", "شركة المثال", "٠١/١٢/٢٠٢٦", "٢٠٬٠٠٠", "١٥٬٠٠٠", "فاتورة", "لا", ""],
      ["مستخلص 4", "وزارة المثال", "2026-12-10", "100000", "100000", "مستخلص", "نعم", "2026-11-23"],
      ["103", "شركة مسددة", "2026-12-01", "500", "0", "", "", ""],
      ["101", "شركة المثال", "2026-12-01", "20000", "15000", "", "", ""],
      ["104", "شركة تاريخها خطأ", "غداً", "800", "800", "", "", ""],
      ["105", "", "2026-12-01", "800", "800", "", "", ""],
    ];
    const result = readCollectionRows(rows, { today: TODAY });
    expect(result.items.map(i => [i.number, i.kind, i.amount, i.paid, i.government, i.submittedDate])).toEqual([
      ["101", "invoice", 20000, 5000, false, null],
      ["مستخلص 4", "claim", 100000, 0, true, "2026-11-23"],
    ]);
    expect(result.skipped.map(s => [s.row, s.reason])).toEqual([[4, "ALREADY_PAID"], [5, "DUPLICATE"], [6, "BAD_DATE"], [7, "NO_DEBTOR"]]);
  });
  it("gives no items and no header for a sheet that is not a receivables list", () => {
    expect(readCollectionRows([["Name", "Role"], ["Example A", "Engineer"]], { today: TODAY })).toEqual({ items: [], skipped: [], columns: {}, headerRow: null });
  });
});

describe("ageing", () => {
  it("puts each day in its bucket at the boundaries", () => {
    expect([0, 1, 30, 31, 60, 61, 90, 91, -5].map(bucketOf)).toEqual(["not_due", "d1_30", "d1_30", "d31_60", "d31_60", "d61_90", "d61_90", "d90_plus", "not_due"]);
  });
  it("a paid event lowers the balance and a full payment closes the item", () => {
    const [partly] = itemStates([item()], [{ type: "paid", itemId: "i1", amount: 400, date: TODAY }], TODAY);
    expect([partly.balance, partly.status]).toEqual([600, "open"]);
    const [closed] = itemStates([item()], [{ type: "paid", itemId: "i1", amount: 1000, date: TODAY }], TODAY);
    expect(closed.status).toBe("paid");
  });
  it("a promise holds until the day it names; from the next day, unpaid, it is broken", () => {
    const promise: CollectionEvent = { type: "promise", itemId: "i1", date: TODAY, at: "2026-12-20T10:00:00Z" };
    expect(itemStates([item({ dueDate: dueDaysAgo(10) })], [promise], TODAY)[0].status).toBe("promised");
    expect(itemStates([item({ dueDate: dueDaysAgo(10) })], [promise], "2026-12-22")[0].status).toBe("broken_promise");
  });
  it("a dispute pauses the item until it is resolved", () => {
    expect(itemStates([item()], [{ type: "dispute", itemId: "i1", date: TODAY }], TODAY)[0].status).toBe("disputed");
    expect(itemStates([item()], [{ type: "dispute", itemId: "i1", date: "2026-12-20" }, { type: "dispute", itemId: "i1", date: TODAY, resolved: true }], TODAY)[0].status).toBe("open");
  });
});

describe("reminder stages and cadence", () => {
  it("polite from three days before the due date, firm from day 31, final from day 61; nothing earlier", () => {
    expect(planFor([item({ dueDate: "2026-12-25" })])[0].stage).toBeNull(); // 4 days ahead
    expect(planFor([item({ dueDate: "2026-12-24" })])[0].stage).toBe("polite"); // 3 days ahead: a courtesy note
    expect(planFor([item({ dueDate: dueDaysAgo(30) })])[0].stage).toBe("polite");
    expect(planFor([item({ dueDate: dueDaysAgo(31) })])[0].stage).toBe("firm");
    expect(planFor([item({ dueDate: dueDaysAgo(61) })])[0].stage).toBe("final");
  });
  it("a broken promise moves the debtor up one stage", () => {
    const plan = planFor([item({ dueDate: dueDaysAgo(10) })], [{ type: "promise", itemId: "i1", date: "2026-12-18", at: "2026-12-15T09:00:00Z" }])[0];
    expect([plan.stage, plan.stageReason]).toEqual(["firm", "broken_promise"]);
  });
  it("a promise or a dispute pauses the debtor: no stage, no reminder", () => {
    const promised = planFor([item({ dueDate: dueDaysAgo(40) })], [{ type: "promise", itemId: "i1", date: "2026-12-28", at: "2026-12-20T09:00:00Z" }])[0];
    expect([promised.stage, promised.nextReminder, promised.paused]).toEqual([null, null, "promised"]);
    const disputed = planFor([item({ dueDate: dueDaysAgo(40) })], [{ type: "dispute", itemId: "i1", date: TODAY }])[0];
    expect([disputed.stage, disputed.paused]).toEqual([null, "disputed"]);
  });
  it("the first reminder is today; after one at the same stage the next waits the cadence (polite 7, firm 5, final 3)", () => {
    expect(planFor([item({ dueDate: dueDaysAgo(5) })])[0].nextReminder).toBe(TODAY);
    const polite = planFor([item({ dueDate: dueDaysAgo(5) })], [{ type: "reminded", debtor: "Example Trading", stage: "polite", channel: "email", date: "2026-12-17" }])[0];
    expect(polite.nextReminder).toBe("2026-12-24");
    const firm = planFor([item({ dueDate: dueDaysAgo(40) })], [{ type: "reminded", debtor: "example  trading", stage: "firm", channel: "whatsapp", date: TODAY }])[0];
    expect(firm.nextReminder).toBe("2026-12-27"); // 26th is a Saturday: moved to Sunday
  });
  it("moving up a stage does not wait for the lower stage's cadence", () => {
    const plan = planFor([item({ dueDate: dueDaysAgo(31) })], [{ type: "reminded", debtor: "Example Trading", stage: "polite", channel: "email", date: "2026-12-20" }])[0];
    expect([plan.stage, plan.nextReminder]).toEqual(["firm", TODAY]);
  });
  it("never schedules a reminder on a Friday or Saturday", () => {
    expect(nextWorkday("2026-12-25")).toBe("2026-12-27");
    expect(nextWorkday("2026-12-26")).toBe("2026-12-27");
    expect(nextWorkday("2026-12-24")).toBe("2026-12-24");
    expect(planFor([item({ dueDate: "2026-12-01" })], [], "2026-12-25")[0].nextReminder).toBe("2026-12-27");
  });
  it(`after ${FINAL_REMINDERS_BEFORE_DECISION} final reminders the agent stops and asks for the person's decision`, () => {
    const events: CollectionEvent[] = ["2026-12-13", "2026-12-16", "2026-12-20"].map(date => ({ type: "reminded", debtor: "Example Trading", stage: "final", channel: "email", date }));
    const plan = planFor([item({ dueDate: dueDaysAgo(90) })], events)[0];
    expect([plan.needsDecision, plan.nextReminder]).toEqual([true, null]);
    expect(todayBoard([plan], TODAY).decisions).toEqual([{ key: "example trading", debtor: "Example Trading", amount: 1000, currency: "SAR", finalReminders: 3 }]);
  });
  it("one debtor written two ways is one debtor, most overdue money first", () => {
    const plans = planFor([item({ id: "a", debtor: "Example Trading" }), item({ id: "b", debtor: " example trading ", dueDate: dueDaysAgo(20) }), item({ id: "c", debtor: "Small Example", amount: 50, dueDate: dueDaysAgo(70) })]);
    expect(plans.map(p => [p.debtor, p.items.length, p.overdue])).toEqual([["Example Trading", 2, 1000], ["Small Example", 1, 50]]);
  });
});

describe("drafts", () => {
  // a firm letter says «despite our earlier reminder», so this debtor has one on record
  const remindedOn = (stage: "polite" | "firm" | "final", date = "2026-12-10"): CollectionEvent => ({ type: "reminded", debtor: "Example Trading", stage, channel: "email", date });
  const firm = planFor([item({ dueDate: dueDaysAgo(40) }), item({ id: "i2", number: "INV-2", amount: 2500.5, dueDate: dueDaysAgo(35) })], [remindedOn("polite")])[0];
  it("an English firm reminder lists each invoice, the total and a reply date, and is signed by the person's company", () => {
    const draft = draftReminder(firm, "en", { sender: "Example Contracting", today: TODAY })!;
    expect(draft.subject).toBe("Follow-up: 3,500.50 SAR overdue");
    expect(draft.email).toContain("• Invoice INV-1: 1,000.00 SAR, due 2026-11-11 (40 days ago)");
    expect(draft.email).toContain("Please pay or confirm a payment date by 2026-12-27."); // 21 + 5 is a Saturday: the next working day
    expect(draft.email.trim().endsWith("Example Contracting")).toBe(true);
  });
  it("an Arabic one says the same in Arabic with the riyal", () => {
    const draft = draftReminder(firm, "ar", { sender: "شركة المثال للمقاولات", today: TODAY })!;
    expect(draft.subject).toBe("متابعة: مبالغ متأخرة 3,500.50 ريال");
    expect(draft.whatsapp).toContain("• الفاتورة INV-2: 2,500.50 ريال، مستحقة منذ 2026-11-16 (35 يوماً)");
  });
  it("the final notice is firm but never threatens", () => {
    const final = planFor([item({ dueDate: dueDaysAgo(70) })], [remindedOn("firm")])[0];
    for (const language of ["ar", "en"] as const) {
      const text = draftReminder(final, language, { sender: "", today: TODAY })!.email;
      expect(text).not.toMatch(/legal action|lawsuit|court|police|محكمة|الشرطة|دعوى|قضائي/i);
    }
  });
  it("a government claim's draft cites art. 132 and its approval deadline", () => {
    const plan = planFor([item({ kind: "claim", number: "C-7", debtor: "Example Ministry", government: true, submittedDate: "2026-11-01", dueDate: "2026-11-30" })])[0];
    expect(draftReminder(plan, "en", { sender: "", today: TODAY })!.email).toContain("article 132");
    expect(draftReminder(plan, "ar", { sender: "", today: TODAY })!.email).toContain("المادة 132");
  });
  it("the links open the person's own email and WhatsApp, encoded; none without a contact", () => {
    const draft = draftReminder(firm, "en", { sender: "", today: TODAY })!;
    const links = messageLinks(draft);
    expect(links.email).toMatch(/^mailto:ap%40client\.example\.test\?subject=Follow-up%3A/);
    expect(links.whatsapp).toMatch(/^https:\/\/wa\.me\/966500000001\?text=Hello/);
    const none = messageLinks({ ...draft, to: { email: null, phone: null } });
    expect(none).toEqual({ email: null, whatsapp: null });
  });
  // coordinator's buyer check 2026-12-23: a debtor 33 days late got «رغم تذكيرنا السابق» and one 69 days late «إشعار أخير قبل التصعيد» as their very
  // first letter, while the screen showed «آخر تذكير: —». The wording comes from the reminders on record as well as the days.
  describe("the letter claims only the reminders on record", () => {
    const at = (days: number, events: CollectionEvent[] = []) => planFor([item({ dueDate: dueDaysAgo(days) })], events)[0];
    const words = (plan: ReturnType<typeof at>) => (["ar", "en"] as const).map(language => { const d = draftReminder(plan, language, { sender: "", today: TODAY })!; return `${d.subject}\n${d.email}`; }).join("\n");
    const CLAIMS_EARLIER = /رغم تذكيرنا|despite our earlier/i;
    const ESCALATION = /إشعار أخير|التصعيد|final notice|escalation/i;
    const cases: Array<[string, number, CollectionEvent[], "polite" | "firstLate" | "firstVeryLate" | "firm" | "final"]> = [
      ["5 days, none on record", 5, [], "polite"],
      ["33 days, none on record", 33, [], "firstLate"],
      ["69 days, none on record", 69, [], "firstVeryLate"],
      ["33 days, a polite one on record", 33, [remindedOn("polite")], "firm"],
      ["69 days, only a polite one on record", 69, [remindedOn("polite")], "firm"],
      ["69 days, a firm one on record", 69, [remindedOn("polite", "2026-12-01"), remindedOn("firm")], "final"],
      ["69 days, a final one on record", 69, [remindedOn("final")], "final"],
    ];
    for (const [name, days, events, voice] of cases) it(`${name}: ${voice}, in Arabic and English`, () => {
      const plan = at(days, events);
      expect(draftReminder(plan, "ar", { sender: "", today: TODAY })!.voice).toBe(voice);
      expect(draftReminder(plan, "en", { sender: "", today: TODAY })!.voice).toBe(voice);
      const text = words(plan);
      if (voice === "firm") expect(text).toMatch(CLAIMS_EARLIER);
      else if (voice === "final") expect(text).toMatch(ESCALATION);
      else expect(text).not.toMatch(CLAIMS_EARLIER);
      if (voice !== "final") expect(text).not.toMatch(ESCALATION);
    });
    it("a first letter of a very late debt is firmer than a first letter of a late one, and still claims nothing", () => {
      const late = draftReminder(at(33), "ar", { sender: "", today: TODAY })!;
      const veryLate = draftReminder(at(69), "ar", { sender: "", today: TODAY })!;
      expect(late.email).toContain("نذكّركم بالمبالغ التالية التي تجاوزت موعد استحقاقها:");
      expect(veryLate.email).toContain("بأكثر من شهرين");
      expect(veryLate.email).toContain("نرجو إعطاء هذا الأمر أولوية");
      expect(draftReminder(at(69), "en", { sender: "", today: TODAY })!.subject).toBe("Important reminder: 1,000.00 SAR overdue");
    });
    it("the plan says how many reminders are on record and the highest stage among them", () => {
      expect([at(69).remindersSent, at(69).highestReminderStage]).toEqual([0, null]);
      const plan = at(69, [remindedOn("polite", "2026-12-01"), remindedOn("firm")]);
      expect([plan.remindersSent, plan.highestReminderStage]).toEqual([2, "firm"]);
    });
  });
  // coordinator, 2026-12-25: the store's example told a customer «we have not received payment despite our earlier reminder» for an invoice due in January
  describe("asks only for what is late, in every voice", () => {
    const histories: CollectionEvent[][] = [[], [remindedOn("polite")], [remindedOn("polite", "2026-12-01"), remindedOn("firm")]];
    const HARD = /رغم تذكيرنا|متأخرة|إشعار أخير|نرجو السداد|despite our|overdue|final notice|please pay|arrange payment/i;
    for (const language of ["ar", "en"] as const) it(`late beside not yet due (${language})`, () => {
      const voices = new Set<string>();
      for (const days of [1, 5, 33, 69]) for (const ahead of [0, 1, 3, 4, 20]) for (const events of histories) {
        const plan = planFor([item({ dueDate: dueDaysAgo(days), amount: 57160 }), item({ id: "i2", number: "INV-2", amount: 24840, dueDate: dueDaysAgo(-ahead) })], events)[0];
        const draft = draftReminder(plan, language, { sender: "", today: TODAY })!, said = `${days} late, ${ahead} ahead, ${events.length}`;
        voices.add(draft.voice);
        for (const text of [draft.email, draft.whatsapp]) {
          const [asks, later = ""] = text.split(/ولم يحن موعد|Not due yet/);
          expect(draft.subject + asks, said).toContain("57,160.00"); expect(text, said).not.toContain("82,000"); expect(asks, said).not.toContain("INV-2");
          expect(later.includes("INV-2"), said).toBe(ahead <= 3); // named with its day only when it is three days off or less
        }
        expect(todayBoard([{ ...plan, nextReminder: TODAY }], TODAY).remind[0].amount, said).toBe(57160);
      }
      expect([...voices].sort()).toEqual(["final", "firm", "firstLate", "firstVeryLate", "polite"]);
    });
    it("nothing late: a note about the day, with no request to pay, whatever was sent before", () => {
      for (const language of ["ar", "en"] as const) for (const events of histories) for (const ahead of [0, 2, 3]) {
        const draft = draftReminder(planFor([item({ dueDate: dueDaysAgo(-ahead) })], events)[0], language, { sender: "", today: TODAY })!;
        expect(draft.voice).toBe("polite"); expect(`${draft.subject}\n${draft.email}`).not.toMatch(HARD); expect(draft.email).toContain("INV-1");
      }
    });
  });
  it("no draft for a debtor with nothing to chase", () => {
    expect(draftReminder(planFor([item({ dueDate: "2027-02-01" })])[0], "en", { sender: "", today: TODAY })).toBeNull();
  });
});

describe("today's board", () => {
  it("lists who to remind, promises due today, broken promises, disputes, invoices due within a week and debtors with no contact", () => {
    const items = [
      item({ id: "a", debtor: "Remind Me", dueDate: dueDaysAgo(3) }),
      item({ id: "b", debtor: "Promised Today", dueDate: dueDaysAgo(20) }),
      item({ id: "c", debtor: "Broke It", dueDate: dueDaysAgo(20) }),
      item({ id: "d", debtor: "Disputes It", dueDate: dueDaysAgo(20) }),
      item({ id: "e", debtor: "Due Soon", dueDate: "2026-12-26" }),
      item({ id: "f", debtor: "No Contact", email: null, phone: null, dueDate: dueDaysAgo(3) }),
    ];
    const events: CollectionEvent[] = [
      { type: "promise", itemId: "b", date: TODAY, amount: 600, at: "2026-12-18T08:00:00Z" },
      { type: "promise", itemId: "c", date: "2026-12-19", at: "2026-12-15T08:00:00Z" },
      { type: "dispute", itemId: "d", date: "2026-12-20" },
    ];
    const board = todayBoard(planFor(items, events), TODAY);
    expect(board.remind.map(r => [r.debtor, r.stage, r.channels])).toEqual([["Broke It", "firm", ["email", "whatsapp"]], ["No Contact", "polite", []], ["Remind Me", "polite", ["email", "whatsapp"]]]);
    expect(board.promisesToday).toEqual([{ itemId: "b", debtor: "Promised Today", number: "INV-1", amount: 600, currency: "SAR" }]);
    expect(board.brokenPromises.map(b => [b.debtor, b.promised])).toEqual([["Broke It", "2026-12-19"]]);
    expect(board.disputes.map(d => d.debtor)).toEqual(["Disputes It"]);
    expect(board.dueSoon.map(d => d.debtor)).toEqual(["Due Soon"]);
    expect(board.missingContact).toEqual([{ key: "no contact", debtor: "No Contact" }]);
  });
});

describe("cash forecast", () => {
  it("puts each invoice in the week its money is expected, weighted by how likely it is; disputed money is left out", () => {
    const states = itemStates([
      item({ id: "promised", amount: 1000, dueDate: dueDaysAgo(20) }),
      item({ id: "fresh", amount: 1000, dueDate: "2026-12-28" }),
      item({ id: "old", amount: 1000, dueDate: dueDaysAgo(100) }),
      item({ id: "disputed", amount: 5000, dueDate: dueDaysAgo(10) }),
      item({ id: "usd", amount: 99, currency: "USD", dueDate: dueDaysAgo(10) }),
    ], [{ type: "promise", itemId: "promised", date: "2026-12-23", at: "2026-12-20T00:00:00Z" }, { type: "dispute", itemId: "disputed", date: TODAY }], TODAY);
    const forecast = cashForecast(states, TODAY);
    expect(forecast.currency).toBe("SAR");
    expect(forecast.weeks[0]).toEqual({ start: TODAY, end: "2026-12-27", expected: 850, items: 1 }); // the promise: 85%
    expect(forecast.weeks[2]).toEqual({ start: "2027-01-04", end: "2027-01-10", expected: 900, items: 1 }); // due 28 Dec + 7 days, 90%
    expect(forecast.weeks[6].expected).toBe(150); // 100 days late: 15% in 45 days
    expect([forecast.disputed, forecast.otherCurrencies, forecast.expectedTotal]).toEqual([5000, ["USD"], 1900]);
  });
});

describe("Saudi government claims: art. 132", () => {
  it("counts working days Sunday to Thursday", () => {
    expect(addWorkdays("2026-12-24", 1)).toBe("2026-12-27"); // Thursday + 1 = Sunday
    expect(addWorkdays("2026-12-21", 15)).toBe("2027-01-11");
  });
  it("gives the return, approval and payment deadlines and which one is next", () => {
    const d = governmentDeadlines("2026-11-01", TODAY);
    expect([d.returnBy, d.approveBy, d.payBy]).toEqual(["2026-11-22", "2026-12-06", "2027-01-05"]);
    expect([d.next, d.nextDate, d.overdue]).toEqual(["pay", "2027-01-05", false]);
    expect(governmentDeadlines("2026-08-02", TODAY).overdue).toBe(true);
  });
  it("only a government claim with a submission date gets deadlines", () => {
    const [gov, notGov] = itemStates([item({ kind: "claim", government: true, submittedDate: "2026-11-01" }), item({ kind: "claim", government: false, submittedDate: "2026-11-01" })], [], TODAY);
    expect([Boolean(gov.deadlines), notGov.deadlines]).toEqual([true, null]);
  });
});

describe("the whole plan", () => {
  it("adds up open and overdue money by bucket, and drafts each debtor to chase in both languages", () => {
    const plan = collectionsPlan([item({ dueDate: dueDaysAgo(45), amount: 3000 }), item({ id: "x", debtor: "Other Example", dueDate: "2027-03-01", amount: 700 })], [], { today: TODAY, sender: "Example Co" });
    expect(plan.totals).toEqual({ open: 3700, overdue: 3000, debtors: 2, items: 2, buckets: { not_due: 700, d1_30: 0, d31_60: 3000, d61_90: 0, d90_plus: 0 } });
    expect(plan.drafts.map(d => [d.debtor, d.language, d.stage])).toEqual([["Example Trading", "ar", "firm"], ["Example Trading", "en", "firm"]]);
  });
});
