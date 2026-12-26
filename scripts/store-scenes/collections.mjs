// The Collections Agent scene's figures (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»): the store shows the agent at work on one made-up sheet,
// so every number on the scene is the engine's own answer, not a picture. The agent has no browser engine: its engine is the pure module
// server/domain/collections.ts, imported here as it is by the server. The sheet is the invoices list of the fictional «مؤسسة المثال للمقاولات», written the
// way a Saudi accounts sheet is (day-first dates, a serial column, a partly paid invoice, a fully paid one, the same invoice pasted twice and a totals line
// at the bottom), once with Arabic headers and names and once with English ones: both are read by the engine and must give the same figures.
// The one input the scene lets the buyer change is «today»: the sheet as it is today, a week on and two weeks on, if nothing is paid. Each is one run of
// the engine (itemStates → debtorPlans → todayBoard → draftReminder) with that day passed in; no clock is read.
// Written to shared/storeScenes/collections.ts; collectionsScene.test.ts checks it against the engine.
//   node scripts/store-scenes/collections.mjs            write the file
//   node scripts/store-scenes/collections.mjs --print    print it
import { writeFileSync } from "node:fs";

const main = import.meta.url === `file://${process.argv[1]}`;
// run by node, the TypeScript engine needs tsx's loader; under vitest, vite already reads TypeScript
if (main) { const { register } = await import("tsx/esm/api"); register(); }
const E = await import("../../server/domain/collections.ts");

/** «Today» for the sample, and the days the buyer can move it to: fixed, so the file only changes when the engine or the sheet does. */
export const TODAY = "2026-12-23";
export const OFFSETS = [0, 7, 14];

const ROWS = [
  // [serial, invoice, debtor key, due (as typed, day first), amount, paid]
  [1, "INV-1041", "ufuq", "22/11/2026", 52900, 10000],
  [2, "INV-0987", "nukhba", "27/10/2026", 10580, 0],
  [3, "INV-1058", "ufuq", "11/12/2026", 14260, 0],
  [4, "INV-1003", "madar", "30/11/2026", 6900, 6900],
  [5, "INV-1066", "riyada", "20/12/2026", 6612.5, 0],
  [6, "INV-1072", "waha", "28/12/2026", 20700, 0],
  [7, "INV-1058", "ufuq", "11/12/2026", 14260, 0],
  [8, "INV-1080", "ufuq", "10/01/2027", 24840, 0],
  [9, "INV-1083", "nukhba", "04/01/2027", 8625, 0],
];
const DEBTORS = {
  ufuq: { ar: "مؤسسة الأفق للمقاولات", en: "Al Ufuq Contracting Est.", phone: "0500000001", email: "ap@ufuq.example.test" },
  nukhba: { ar: "شركة النخبة للتوريدات", en: "Al Nukhba Supplies Co.", phone: "0500000002", email: "" },
  madar: { ar: "شركة المدار التجارية", en: "Al Madar Trading Co.", phone: "0500000005", email: "" },
  riyada: { ar: "مكتب الريادة الهندسي", en: "Al Riyada Engineering Office", phone: "0500000003", email: "" },
  waha: { ar: "مصنع الواحة للألمنيوم", en: "Al Waha Aluminium Factory", phone: "0500000004", email: "" },
};
const HEADERS = {
  ar: ["م", "رقم الفاتورة", "العميل", "تاريخ الاستحقاق", "المبلغ", "المدفوع", "الجوال", "البريد الإلكتروني"],
  en: ["#", "Invoice No", "Customer", "Due Date", "Amount", "Paid", "Mobile", "Email"],
};
// The person's own record of the reminders already sent (the agent keeps it on their device and passes it back in), up to today: polite notes to
// Al Ufuq from three days before its due date every seven days, firm ones to Al Nukhba every five, one courtesy note to Al Riyada.
const sent = (key, stage, dates) => dates.map(date => ({ key, stage, date }));
const HISTORY = [
  ...sent("ufuq", "polite", ["2026-11-19", "2026-11-26", "2026-12-03", "2026-12-10", "2026-12-17"]),
  ...sent("nukhba", "polite", ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"]),
  ...sent("nukhba", "firm", ["2026-11-29", "2026-12-06", "2026-12-13", "2026-12-20"]),
  ...sent("riyada", "polite", ["2026-12-17"]),
];
const SENDER = { ar: "مؤسسة المثال للمقاولات", en: "Example Contracting Est." };

/** The sheet as the person drops it, in one language: header, the eight lines, and the totals line the sheet's author added at the bottom. */
export function sheet(language) {
  const lines = ROWS.map(([n, number, key, due, amount, paid]) => [n, number, DEBTORS[key][language], due, amount, paid, DEBTORS[key].phone, DEBTORS[key].email]);
  const total = ROWS.reduce((sum, row) => sum + row[4], 0), paid = ROWS.reduce((sum, row) => sum + row[5], 0);
  return [HEADERS[language], ...lines, [language === "ar" ? "الإجمالي" : "Total", "", "", "", total, paid, "", ""]];
}

/** The person's record in one language: each reminder names its debtor as the sheet writes it. */
const history = language => HISTORY.map(({ key, stage, date }) => ({ type: "reminded", debtor: DEBTORS[key][language], stage, channel: "whatsapp", date }));

/** One run of the agent on the sheet, with `today` passed in: the import, then the whole plan (states, debtors, today's board, drafts). */
const run = (language, today) => {
  const read = E.readCollectionRows(sheet(language), { today: TODAY, idPrefix: "r" });
  const plan = E.collectionsPlan(read.items, history(language), { today, sender: SENDER[language] });
  return { read, plan };
};

export function collectionsScene() {
  const ar = run("ar", TODAY), en = run("en", TODAY);
  const keyOf = name => Object.keys(DEBTORS).find(key => DEBTORS[key].ar === name || DEBTORS[key].en === name);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const numbers = read => read.items.map(item => [item.number, keyOf(item.debtor), item.dueDate, item.amount, item.paid, item.phone, item.row]);
  if (!same(numbers(ar.read), numbers(en.read)) || !same(ar.read.skipped, en.read.skipped)) throw new Error("the Arabic and English sheets read differently");
  // the lanes keep today's order (most overdue money first) on every day, so a debtor does not jump when the day moves
  const lanes = ar.plan.debtors.map(plan => keyOf(plan.debtor));
  const raw = sheet("ar");
  const days = OFFSETS.map(offset => {
    const today = E.addDays(TODAY, offset);
    const one = { ar: run("ar", today).plan, en: run("en", today).plan };
    const shape = plan => plan.debtors.map(p => [keyOf(p.debtor), p.stage, p.overdue, p.open, p.nextReminder]);
    if (!same(shape(one.ar), shape(one.en)) || !same(one.ar.totals, one.en.totals)) throw new Error(`the Arabic and English plans differ on ${today}`);
    const byKey = Object.fromEntries(one.ar.debtors.map(plan => [keyOf(plan.debtor), plan]));
    // the first reminder on today's board: the board lists the debtors to remind today, the most overdue money first
    const first = one.ar.board.remind[0];
    if (!first) throw new Error(`nothing to remind on ${today}`);
    const key = keyOf(first.debtor);
    const plan = byKey[key];
    const draft = language => one[language].drafts.find(d => keyOf(d.debtor) === key && d.language === language);
    // the source of the stage: the first debtor's oldest late line, as it was typed in the sheet and as the engine read it
    const oldest = plan.items.filter(item => item.status === "open" && item.daysOverdue > 0).sort((a, b) => b.daysOverdue - a.daysOverdue)[0];
    return {
      offset, date: today,
      overdue: one.ar.totals.overdue, notDue: one.ar.totals.buckets.not_due, open: one.ar.totals.open,
      lanes: lanes.map(lane => {
        const p = byKey[lane];
        return { key: lane, stage: p.stage, overdue: p.overdue, open: p.open, oldest: p.oldestDaysOverdue, next: p.nextReminder, items: p.items.map(item => ({ number: item.number, row: item.row, balance: item.balance, days: item.daysOverdue, bucket: item.bucket })) };
      }),
      remind: one.ar.board.remind.map(row => keyOf(row.debtor)),
      first: {
        key, stage: plan.stage, oldest: plan.oldestDaysOverdue, amount: first.amount, last: plan.lastReminder,
        source: { row: oldest.row, number: oldest.number, typed: raw[oldest.row - 1][HEADERS.ar.indexOf("تاريخ الاستحقاق")], read: oldest.dueDate },
      },
      draft: { ar: draft("ar").whatsapp, en: draft("en").whatsapp },
    };
  });
  return {
    company: SENDER,
    today: TODAY,
    sheet: { lines: raw.length - 1, headerRow: ar.read.headerRow, column: { ar: ar.read.columns.dueDate, en: en.read.columns.dueDate } },
    skipped: ar.read.skipped,
    rule: { from: { ...E.STAGE_FROM }, cadence: { ...E.CADENCE } },
    debtors: lanes.map(key => ({ key, name: { ar: DEBTORS[key].ar, en: DEBTORS[key].en } })),
    days,
  };
}

const banner = "// Written by scripts/store-scenes/collections.mjs from the Collections Agent's own engine (server/domain/collections.ts) on a made-up sheet: do not edit by hand (collectionsScene.test.ts).\n";
export const render = scene => `${banner}export const COLLECTIONS_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (main) {
  const text = render(collectionsScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/collections.ts", text);
}
