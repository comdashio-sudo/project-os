// The worked sample of «one repeated job, automated» (owner, 2026-12-25: «جهّز لكل خدمة ومنتج نموذجاً حقيقياً»): the invoice register of a made-up maintenance company and the
// Google Apps Script that reads it every working morning, reminds the customers who are 3, 7 or 14 days late, and sends the owner one summary. The script itself ran for the
// 45 working mornings of November and December 2026 against stand-ins for Google's mail and sheets, twice each morning; its 37 reminders were compared with answers worked
// out apart from it: none wrong, none sent twice. The page's try-out below follows the same rules, and the test holds it to the same 37.

/** Invoice, customer (its place in the page's names), has an address, issued, due, amount in riyals, paid on. */
export type RegisterRow = readonly [no: string, customer: number, mail: 0 | 1, issued: string, due: string, amount: number | null, paid: string];
export const REMINDER_SAMPLE = { rows: 60, mornings: 45, reminders: 37, first: "2026-11-01", last: "2026-12-31" } as const;
export const STEPS = [3, 7, 14] as const;
export const REGISTER_ROWS: readonly RegisterRow[] = [
  ["INV-1001", 0, 1, "2026-11-01", "2026-11-15", 510, "2026-11-17"],
  ["INV-1002", 1, 1, "2026-11-01", "2026-11-08", 1960, "2026-11-24"],
  ["INV-1003", 2, 1, "2026-11-02", "2026-11-16", 360, "2026-11-17"],
  ["INV-1004", 3, 1, "2026-11-03", "2026-11-10", 2530, "2026-11-12"],
  ["INV-1005", 4, 1, "2026-11-04", "2026-11-11", 1310, "2026-11-23"],
  ["INV-1006", 5, 1, "2026-11-05", "2026-12-05", 1450, "2026-12-07"],
  ["INV-1007", 6, 1, "2026-11-06", "2026-11-20", 660, "2026-11-20"],
  ["INV-1008", 7, 1, "2026-11-07", "2026-11-21", 2100, "2026-11-27"],
  ["INV-1009", 8, 1, "2026-11-08", "2026-12-08", 1660, "2026-12-03"],
  ["INV-1010", 9, 1, "2026-11-09", "2026-11-16", 1490, "2026-11-20"],
  ["INV-1011", 10, 1, "2026-11-10", "2026-11-24", 1620, "2026-12-06"],
  ["INV-1012", 11, 1, "2026-11-10", "2026-11-24", 2170, "2026-11-19"],
  ["INV-1013", 0, 1, "2026-11-11", "2026-11-25", 1380, ""],
  ["INV-1014", 1, 1, "2026-11-12", "2026-11-26", 450, "2026-11-23"],
  ["INV-1015", 2, 1, "2026-11-13", "2026-12-13", 310, "2026-12-12"],
  ["INV-1016", 3, 1, "2026-11-14", "2026-12-14", 1370, "2026-12-26"],
  ["INV-1017", 4, 1, "2026-11-15", "2026-11-22", 2060, "2026-11-28"],
  ["INV-1018", 5, 0, "2026-11-16", "2026-11-23", 2185, ""],
  ["INV-1019", 6, 1, "2026-11-17", "2026-12-01", 2125, "2026-11-26"],
  ["INV-1020", 7, 1, "2026-11-18", "2026-11-25", 1125, ""],
  ["INV-1021", 8, 1, "2026-11-19", "2026-12-03", 1800, "2026-12-09"],
  ["INV-1022", 9, 1, "2026-11-19", "2026-11-26", 255, "2026-11-25"],
  ["INV-1023", 10, 1, "2026-11-20", "2026-12-04", 390, "2026-12-03"],
  ["INV-1024", 11, 1, "2026-11-21", "2026-12-05", 2550, "2026-12-14"],
  ["INV-1025", 0, 1, "2026-11-22", "2026-11-29", 580, "2026-12-01"],
  ["INV-1026", 1, 1, "2026-11-23", "2026-12-07", 2050, ""],
  ["INV-1027", 2, 1, "2026-11-24", "2026-12-08", 850, "2026-12-20"],
  ["INV-1028", 3, 1, "2026-11-25", "2026-12-09", 760, "2026-12-04"],
  ["INV-1029", 4, 1, "2026-11-26", "2026-12-26", 430, "2027-01-01"],
  ["INV-1030", 5, 1, "2026-11-27", "2026-12-27", 1045, "2026-12-22"],
  ["INV-1031", 6, 1, "2026-11-28", "2026-12-05", 1730, "2026-12-09"],
  ["INV-1032", 7, 1, "2026-11-28", "قريباً", 1910, ""],
  ["INV-1033", 8, 1, "2026-11-29", "2026-12-29", 900, "2027-01-07"],
  ["INV-1034", 9, 1, "2026-11-30", "2026-12-30", 420, "2027-01-05"],
  ["INV-1035", 10, 1, "2026-12-01", "2026-12-15", 940, "2026-12-10"],
  ["INV-1036", 11, 1, "2026-12-02", "2027-01-01", 1105, "2026-12-29"],
  ["INV-1037", 0, 1, "2026-12-03", "2026-12-17", 1920, "2026-12-29"],
  ["INV-1038", 1, 1, "2026-12-04", "2026-12-18", 1560, "2026-12-24"],
  ["INV-1039", 2, 1, "2026-12-05", "2026-12-19", 1650, "2026-12-18"],
  ["INV-1040", 3, 1, "2026-12-06", "2026-12-20", 320, "2026-12-22"],
  ["INV-1041", 4, 1, "2026-12-07", "2027-01-06", 2505, "2027-01-08"],
  ["INV-1042", 5, 1, "2026-12-07", "2027-01-06", 1735, "2027-01-10"],
  ["INV-1043", 6, 1, "2026-12-08", "2027-01-07", 775, "2027-01-08"],
  ["INV-1044", 7, 1, "2026-12-09", "2026-12-23", 1485, ""],
  ["INV-1044", 7, 1, "2026-12-09", "2026-12-23", 1485, ""],
  ["INV-1046", 9, 1, "2026-12-11", "2026-12-25", 855, ""],
  ["INV-1047", 10, 1, "2026-12-12", "2026-12-26", 1195, "2027-01-04"],
  ["INV-1048", 11, 1, "2026-12-13", "2026-12-20", 270, "2026-12-24"],
  ["INV-1049", 0, 1, "2026-12-14", "2027-01-13", 410, "2027-01-29"],
  ["INV-1050", 1, 1, "2026-12-15", "2026-12-29", 480, "2027-01-10"],
  ["INV-1051", 2, 1, "2026-12-16", "2026-12-30", 2075, ""],
  ["INV-1052", 3, 1, "2026-12-16", "2026-12-30", 515, "2026-12-27"],
  ["INV-1053", 4, 1, "2026-12-17", "2026-12-31", null, ""],
  ["INV-1054", 5, 1, "2026-12-18", "2027-01-01", 2455, "2027-01-03"],
  ["INV-1055", 6, 1, "2026-12-19", "2027-01-02", 625, "2026-12-28"],
  ["INV-1056", 7, 1, "2026-12-20", "2026-12-27", 1100, "2027-01-12"],
  ["INV-1057", 8, 1, "2026-12-21", "2026-12-28", 1320, "2026-12-27"],
  ["INV-1058", 9, 1, "2026-12-22", "2027-01-21", 1190, "2027-01-21"],
  ["INV-1059", 10, 1, "2026-12-23", "2027-01-06", 2140, ""],
  ["INV-1060", 11, 1, "2026-12-24", "2027-01-07", 1690, "2027-01-19"],
];
export type AskReason = "twice" | "due" | "amount" | "mail";
export type Reminder = { no: string; customer: number; amount: number; late: number; step: number };
export type Morning = { day: string; send: Reminder[]; ask: { no: string; why: AskReason }[]; open: number; total: number };
const DAY = 86_400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
/** Sunday to Thursday: the script sends nothing on Friday and Saturday, and no step is lost to the week's end. */
export const MORNINGS: readonly string[] = Array.from({ length: (at(REMINDER_SAMPLE.last) - at(REMINDER_SAMPLE.first)) / DAY + 1 }, (_, index) => new Date(at(REMINDER_SAMPLE.first) + index * DAY).toISOString().slice(0, 10)).filter(day => ![5, 6].includes(new Date(at(day)).getUTCDay()));

function morning(day: string, sent: Map<string, number>): Morning {
  const result: Morning = { day, send: [], ask: [], open: 0, total: 0 }, seen = new Set<string>();
  for (const [no, customer, mail, issued, due, amount, paid] of REGISTER_ROWS) {
    if (seen.has(no)) { result.ask.push({ no, why: "twice" }); continue; }
    seen.add(no);
    if (issued > day || (paid && paid <= day)) continue;
    const why: AskReason | null = !/^\d{4}-\d{2}-\d{2}$/.test(due) ? "due" : !amount ? "amount" : !mail ? "mail" : null;
    if (why || !amount) { if (why) result.ask.push({ no, why }); continue; }
    const late = (at(day) - at(due)) / DAY;
    if (late <= 0) continue;
    result.open += 1; result.total += amount;
    const step = STEPS.filter(value => late >= value).pop();
    if (!step || (sent.get(no) ?? 0) >= step) continue;
    sent.set(no, step); result.send.push({ no, customer, amount, late, step });
  }
  return result;
}
/** Every working morning in order, each one knowing what was already sent. */
export function allMornings(): Morning[] { const sent = new Map<string, number>(); return MORNINGS.map(day => morning(day, sent)); }
