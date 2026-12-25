// D127-COLLECT (owner's order 2026-12-21, «اكمل الاعمال كلها … لا تتوقف حتى تبدأ المال بالوصول»; market check ranked it first): the Collections Agent's
// engine. A pure module: rows in, plan out. It stores nothing, sends nothing and reads no clock of its own (`today` is passed in), so every rule here
// is a function a test can call with a fixed date.
//
// The loop it closes, for any business, in Arabic and English:
//   import (a sheet's rows: Excel / CSV / pasted Google Sheet) → open balance per invoice or progress claim (مستخلص) → ageing buckets → who owes what
//   → one reminder stage per debtor (polite → firm → final, then «your decision») on a cadence → drafts for email and WhatsApp → the person's own
//   promise-to-pay / paid / dispute / reminded events (kept by the person, passed back in) → today's board → a cash forecast.
// Saudi government claims also get the deadlines of the implementing regulations of the Government Tenders and Procurement Law, art. 132 (shown as
// information with its source, never as legal advice).

export type CollectionKind = "invoice" | "claim";
export type CollectionItem = {
  id: string;
  kind: CollectionKind;
  number: string;
  debtor: string;
  email: string | null;
  /** Digits only, international form (Saudi 05… becomes 9665…), ready for a wa.me link. */
  phone: string | null;
  issueDate: string | null;
  dueDate: string;
  amount: number;
  paid: number;
  currency: string;
  government: boolean;
  /** When a government claim was submitted (for art. 132's working-day deadlines). */
  submittedDate: string | null;
  /** The sheet row the item came from (1-based), for the import report. */
  row: number | null;
};

export type SkipReason = "NO_AMOUNT" | "TOTAL_LINE" | "NO_DEBTOR" | "NO_DATE" | "BAD_DATE" | "ALREADY_PAID" | "DUPLICATE" | "EMPTY_ROW";
export type ImportResult = {
  items: CollectionItem[];
  skipped: Array<{ row: number; reason: SkipReason; number?: string }>;
  /** Which column each field was read from, so the screen can say «read the amount from "Total"». */
  columns: Partial<Record<Field, string>>;
  headerRow: number | null;
};

type Field = "number" | "debtor" | "amount" | "paid" | "balance" | "dueDate" | "issueDate" | "email" | "phone" | "currency" | "type" | "government" | "submittedDate" | "terms";

// Header words as people write them; compared after normalising (lower case, Arabic letter forms folded, spaces and punctuation removed). More specific words first.
const HEADER_WORDS: Record<Field, string[]> = {
  number: ["invoice number", "invoice no", "inv no", "claim no", "claim number", "document no", "reference", "ref", "number", "no", "رقم الفاتورة", "رقم المستخلص", "رقم المطالبة", "رقم المستند", "المرجع", "الرقم", "رقم"],
  debtor: ["customer name", "client name", "customer", "client", "debtor", "company", "account", "bill to", "buyer", "اسم العميل", "العميل", "المدين", "الجهة", "الشركة", "المشتري", "اسم الجهة"],
  amount: ["invoice amount", "invoice total", "total amount", "grand total", "amount", "total", "value", "قيمة الفاتورة", "إجمالي الفاتورة", "المبلغ الإجمالي", "الإجمالي", "المبلغ", "القيمة", "صافي المستخلص", "الصافي"],
  paid: ["amount paid", "paid amount", "paid", "received", "المبلغ المدفوع", "المدفوع", "المسدد", "المحصل"],
  balance: ["balance due", "amount due", "outstanding", "open balance", "balance", "remaining", "المتبقي", "الرصيد", "المستحق", "الباقي"],
  dueDate: ["due date", "due", "payment due", "تاريخ الاستحقاق", "الاستحقاق", "موعد السداد", "تاريخ السداد"],
  issueDate: ["invoice date", "issue date", "document date", "date", "تاريخ الفاتورة", "تاريخ الإصدار", "تاريخ المستخلص", "التاريخ"],
  email: ["email address", "email", "mail", "البريد الإلكتروني", "البريد", "الإيميل", "إيميل"],
  phone: ["whatsapp", "mobile", "phone", "telephone", "tel", "واتساب", "واتس", "الجوال", "جوال", "الهاتف", "هاتف", "رقم الجوال", "رقم الهاتف"],
  currency: ["currency", "curr", "العملة"],
  type: ["document type", "type", "kind", "نوع المستند", "النوع"],
  government: ["government entity", "government", "gov", "public", "جهة حكومية", "حكومي", "حكومية"],
  submittedDate: ["submitted date", "submission date", "submitted", "تاريخ التقديم", "تاريخ الرفع", "تاريخ التسليم"],
  terms: ["payment terms", "terms", "terms days", "مدة السداد", "شروط الدفع", "أيام السداد"],
};

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** Arabic-Indic and Persian digits to ASCII, Arabic decimal and thousands marks to . and nothing. */
export function westernDigits(value: string) {
  return value.replace(/[٠-٩]/g, ch => String(ARABIC_DIGITS.indexOf(ch))).replace(/[۰-۹]/g, ch => String(PERSIAN_DIGITS.indexOf(ch))).replace(/٫/g, ".").replace(/[٬،]/g, ",");
}
const foldArabic = (value: string) => value.replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ًٌٍَُِّْـ]/g, "");
export const normaliseHeader = (value: unknown) => foldArabic(westernDigits(String(value ?? "")).toLowerCase()).replace(/[\s_\-./():#*'"’]+/g, "").replace(/(sar|ريال|رس)$/, "");
/** A debtor's key: the same customer written with different spaces or letter forms is one debtor. */
export const debtorKey = (name: string) => foldArabic(name.trim().toLowerCase()).replace(/\s+/g, " ");

type Cell = string | number | boolean | Date | null | undefined;
/** The header words in the form a header cell is compared in (folded once). */
const HEADERS = Object.fromEntries(Object.entries(HEADER_WORDS).map(([field, words]) => [field, words.map(word => normaliseHeader(word))])) as Record<Field, string[]>;

function headerField(cell: Cell): Field | null {
  const text = normaliseHeader(cell);
  if (!text) return null;
  // exact word first, then a header that starts with a known word (e.g. «Amount (SAR)» → amount), longest word winning
  let best: { field: Field; length: number } | null = null;
  for (const [field, words] of Object.entries(HEADERS) as Array<[Field, string[]]>) {
    for (const word of words) {
      if (text === word) return field;
      if (word.length >= 4 && text.startsWith(word) && (!best || word.length > best.length)) best = { field, length: word.length };
    }
  }
  return best?.field ?? null;
}

/** The first row (in the first ten) that names at least an amount (or balance) and one of debtor/number/date: that is the header. */
function findHeader(rows: Cell[][]) {
  for (let r = 0; r < Math.min(rows.length, 10); r += 1) {
    const map = new Map<Field, number>();
    rows[r].forEach((cell, c) => { const field = headerField(cell); if (field && !map.has(field)) map.set(field, c); });
    if ((map.has("amount") || map.has("balance")) && (map.has("debtor") || map.has("number") || map.has("dueDate") || map.has("issueDate"))) return { row: r, map };
  }
  return null;
}

/** A money amount from a cell: «SAR 12,500.50», «١٢٬٥٠٠٫٥٠ ر.س», «(1,000)» (a negative), 12500.5. Null when there is no number. */
export function parseAmount(cell: Cell): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  if (cell == null || typeof cell === "boolean" || cell instanceof Date) return null;
  let text = westernDigits(String(cell)).trim();
  if (!text) return null;
  const negative = /^\(.*\)$/.test(text) || /^-/.test(text);
  text = text.replace(/[^\d.,]/g, "").replace(/^[.,]+|[.,]+$/g, "");
  // «1.234,50» (comma decimal) vs «1,234.50»: the last separator with 1–2 digits after it is the decimal mark
  const lastComma = text.lastIndexOf(","), lastDot = text.lastIndexOf(".");
  if (lastComma > lastDot && text.length - lastComma - 1 <= 2) text = text.replace(/\./g, "").replace(",", ".");
  else text = text.replace(/,/g, "");
  if (!/\d/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? (negative ? -value : value) : null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const validDay = (y: number, m: number, d: number) => { const date = new Date(Date.UTC(y, m - 1, d)); return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? iso(date) : null; };

/**
 * A calendar date (YYYY-MM-DD) from a cell. Accepts a Date (Excel), an Excel serial number, 2026-12-21, 21/12/2026 and 21-12-2026 (day first, as
 * invoices in Saudi Arabia and the Gulf are written; 12/21/2026 is read month first only because 21 cannot be a month). Undefined when the cell is
 * empty, null when it holds something that is not a date.
 */
export function parseDate(cell: Cell): string | null | undefined {
  if (cell == null || (typeof cell === "string" && !cell.trim())) return undefined;
  if (cell instanceof Date) return Number.isNaN(cell.getTime()) ? null : iso(cell);
  if (typeof cell === "number") {
    // Excel's day 1 is 1900-01-01 with its 1900 leap-year bug: serial 25569 is 1970-01-01
    if (cell < 20000 || cell > 80000) return null;
    return iso(new Date(Math.round((cell - 25569) * 86_400_000)));
  }
  const text = westernDigits(String(cell)).trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/.exec(text);
  if (m) return validDay(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T].*)?$/.exec(text);
  if (m) { const a = +m[1], b = +m[2], y = +m[3]; return b > 12 && a <= 12 ? validDay(y, a, b) : validDay(y, b, a); }
  return null;
}

export const addDays = (day: string, days: number) => iso(new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000));
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
/** 0 = Sunday … 6 = Saturday. */
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
/** Saudi Arabia's working week: Sunday to Thursday. */
export const SAUDI_WEEKEND = [5, 6] as const;
const isWorkday = (day: string, weekend: readonly number[] = SAUDI_WEEKEND) => !weekend.includes(weekday(day));
/** The working day `n` working days after `day` (Sunday–Thursday). Public holidays are not known to this function: a declared limit. */
export function addWorkdays(day: string, n: number, weekend: readonly number[] = SAUDI_WEEKEND) {
  let current = day, left = n;
  while (left > 0) { current = addDays(current, 1); if (isWorkday(current, weekend)) left -= 1; }
  return current;
}
/** The same day if it is a working day, otherwise the next one: no reminder goes out on a Friday or Saturday. */
export const nextWorkday = (day: string, weekend: readonly number[] = SAUDI_WEEKEND) => { let current = day; while (!isWorkday(current, weekend)) current = addDays(current, 1); return current; };

export function normalisePhone(cell: Cell): string | null {
  if (cell == null) return null;
  let digits = westernDigits(String(cell)).replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  digits = digits.replace(/\D/g, "");
  if (/^05\d{8}$/.test(digits)) digits = `966${digits.slice(1)}`;
  else if (/^5\d{8}$/.test(digits)) digits = `966${digits}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}
export function normaliseEmail(cell: Cell): string | null {
  const text = String(cell ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text : null;
}
const yes = (cell: Cell) => /^(yes|y|true|1|نعم|اي|ايوه|صح|حكومي|حكوميه|government|gov)$/i.test(foldArabic(String(cell ?? "").trim().toLowerCase()));
const kindOf = (cell: Cell): CollectionKind => /claim|ipc|payment application|مستخلص|مطالبه|مطالبة/i.test(String(cell ?? "")) ? "claim" : "invoice";
const textOf = (cell: Cell) => (cell instanceof Date ? iso(cell) : String(cell ?? "")).trim();

export type ImportOptions = { today: string; defaultCurrency?: string; defaultTermsDays?: number; idPrefix?: string };

/**
 * Rows of one sheet (header somewhere in the first ten rows) to collection items. Each row is either imported or skipped with a reason; nothing is
 * guessed silently: a missing due date is the issue date plus the terms (the sheet's terms column, else `defaultTermsDays`, 30), and the screen says so.
 */
export function readCollectionRows(rows: Cell[][], options: ImportOptions): ImportResult {
  const header = findHeader(rows);
  if (!header) return { items: [], skipped: [], columns: {}, headerRow: null };
  const columns: Partial<Record<Field, string>> = {};
  Array.from(header.map.entries()).forEach(([field, c]) => { columns[field] = textOf(rows[header.row][c]); });
  const at = (row: Cell[], field: Field) => (header.map.has(field) ? row[header.map.get(field)!] : undefined);
  const items: CollectionItem[] = [];
  const skipped: ImportResult["skipped"] = [];
  const seen = new Set<string>();
  const terms = options.defaultTermsDays ?? 30;
  for (let r = header.row + 1; r < rows.length; r += 1) {
    const row = rows[r] ?? [];
    const sheetRow = r + 1;
    if (!row.some(cell => textOf(cell))) continue;
    const number = westernDigits(textOf(at(row, "number")));
    const debtor = textOf(at(row, "debtor"));
    const amount = parseAmount(at(row, "amount") as Cell);
    const balanceCell = parseAmount(at(row, "balance") as Cell);
    const paidCell = parseAmount(at(row, "paid") as Cell) ?? 0;
    const total = amount ?? balanceCell;
    // a totals line at the bottom of a sheet has an amount and no debtor or number: it is not an invoice
    if (total == null || total <= 0) { skipped.push({ row: sheetRow, reason: "NO_AMOUNT", number: number || undefined }); continue; }
    if (!debtor) { skipped.push({ row: sheetRow, reason: number ? "NO_DEBTOR" : "TOTAL_LINE", number: number || undefined }); continue; }
    const paid = balanceCell != null && amount != null ? Math.max(0, amount - balanceCell) : paidCell;
    const balance = (amount ?? balanceCell!) - paid;
    if (balance <= 0.005) { skipped.push({ row: sheetRow, reason: "ALREADY_PAID", number: number || undefined }); continue; }
    const due = parseDate(at(row, "dueDate"));
    const issued = parseDate(at(row, "issueDate"));
    if (due === null || (due === undefined && issued === null)) { skipped.push({ row: sheetRow, reason: "BAD_DATE", number: number || undefined }); continue; }
    const rowTerms = parseAmount(at(row, "terms") as Cell);
    const dueDate = due ?? (issued ? addDays(issued, rowTerms != null && rowTerms >= 0 && rowTerms <= 365 ? Math.round(rowTerms) : terms) : undefined);
    if (!dueDate) { skipped.push({ row: sheetRow, reason: "NO_DATE", number: number || undefined }); continue; }
    const key = `${debtorKey(debtor)}|${number.toLowerCase()}`;
    if (number && seen.has(key)) { skipped.push({ row: sheetRow, reason: "DUPLICATE", number }); continue; }
    seen.add(key);
    const submitted = parseDate(at(row, "submittedDate"));
    items.push({
      id: `${options.idPrefix ?? "r"}${sheetRow}${number ? `-${number}` : ""}`,
      kind: kindOf(at(row, "type")) === "claim" || /مستخلص|claim|ipc/i.test(number) ? "claim" : "invoice",
      number: number || `#${sheetRow}`,
      debtor,
      email: normaliseEmail(at(row, "email")),
      phone: normalisePhone(at(row, "phone")),
      issueDate: issued ?? null,
      dueDate,
      amount: amount ?? balanceCell!,
      paid,
      currency: (textOf(at(row, "currency")) || options.defaultCurrency || "SAR").toUpperCase().replace(/^(ر\.?س\.?|ريال)$/, "SAR"),
      government: yes(at(row, "government")),
      submittedDate: submitted ?? null,
      row: sheetRow,
    });
  }
  return { items, skipped, columns, headerRow: header.row + 1 };
}

/** A CSV (or a Google Sheet pasted as tab-separated text) to rows: quotes, doubled quotes, commas, semicolons or tabs, CRLF. */
export function parseDelimited(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const counts = { "\t": (firstLine.match(/\t/g) ?? []).length, ";": (firstLine.match(/;/g) ?? []).length, ",": (firstLine.match(/,/g) ?? []).length };
  const sep = counts["\t"] >= counts[","] && counts["\t"] >= counts[";"] && counts["\t"] > 0 ? "\t" : counts[";"] > counts[","] ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') { if (clean[i + 1] === '"') { field += '"'; i += 1; } else quoted = false; } else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === sep) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && clean[i + 1] === "\n") i += 1; row.push(field); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// ── The person's own events, kept on their device and passed back in ───────────────────────────────────────────────────────────────────────────────
export type Stage = "polite" | "firm" | "final";
export type Channel = "email" | "whatsapp";
export type CollectionEvent =
  | { type: "promise"; itemId: string; date: string; amount?: number | null; at: string }
  | { type: "paid"; itemId: string; amount: number; date: string }
  | { type: "dispute"; itemId: string; date: string; resolved?: boolean }
  | { type: "reminded"; debtor: string; stage: Stage; channel: Channel; date: string };

export type Bucket = "not_due" | "d1_30" | "d31_60" | "d61_90" | "d90_plus";
export const BUCKETS: readonly Bucket[] = ["not_due", "d1_30", "d31_60", "d61_90", "d90_plus"];
export const bucketOf = (daysOverdue: number): Bucket => (daysOverdue <= 0 ? "not_due" : daysOverdue <= 30 ? "d1_30" : daysOverdue <= 60 ? "d31_60" : daysOverdue <= 90 ? "d61_90" : "d90_plus");

export type ItemStatus = "open" | "promised" | "broken_promise" | "disputed" | "paid";
export type ItemState = CollectionItem & {
  balance: number;
  daysOverdue: number;
  bucket: Bucket;
  status: ItemStatus;
  promise: { date: string; amount: number | null } | null;
  government: boolean;
  deadlines: GovernmentDeadlines | null;
};

const money = (n: number) => Math.round(n * 100) / 100;

/** Each item's balance after the person's paid events, how late it is today, and whether a promise, a dispute or a payment pauses the chasing. */
export function itemStates(items: CollectionItem[], events: CollectionEvent[], today: string): ItemState[] {
  return items.map(item => {
    const mine = events.filter(event => "itemId" in event && event.itemId === item.id);
    const paidAfter = mine.filter((event): event is Extract<CollectionEvent, { type: "paid" }> => event.type === "paid").reduce((sum, event) => sum + Math.max(0, event.amount), 0);
    const balance = money(Math.max(0, item.amount - item.paid - paidAfter));
    const daysOverdue = daysBetween(item.dueDate, today);
    const promises = mine.filter((event): event is Extract<CollectionEvent, { type: "promise" }> => event.type === "promise").sort((a, b) => a.at.localeCompare(b.at));
    const last = promises.at(-1);
    const disputes = mine.filter((event): event is Extract<CollectionEvent, { type: "dispute" }> => event.type === "dispute").sort((a, b) => a.date.localeCompare(b.date));
    const disputed = disputes.length > 0 && !disputes.at(-1)!.resolved;
    let status: ItemStatus = "open";
    if (balance <= 0.005) status = "paid";
    else if (disputed) status = "disputed";
    // a promise covers the day it names; from the next day on, with money still owed, it is broken
    else if (last) status = last.date >= today ? "promised" : "broken_promise";
    return {
      ...item, balance, daysOverdue, bucket: bucketOf(daysOverdue), status,
      promise: last ? { date: last.date, amount: last.amount ?? null } : null,
      deadlines: item.government && item.kind === "claim" && item.submittedDate ? governmentDeadlines(item.submittedDate, today) : null,
    };
  });
}

// ── Reminders ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Days overdue at which each stage starts; a reminder can go out up to three days before the due date (a courtesy note, polite). */
export const STAGE_FROM = { polite: -3, firm: 31, final: 61 } as const;
/** Days between two reminders at each stage. */
export const CADENCE: Record<Stage, number> = { polite: 7, firm: 5, final: 3 };
/** After this many final reminders the agent stops and asks the person to decide (a call, a meeting, a formal letter or writing off). */
export const FINAL_REMINDERS_BEFORE_DECISION = 3;
const NEXT: Record<Stage, Stage> = { polite: "firm", firm: "final", final: "final" };
const RANK: Record<Stage, number> = { polite: 0, firm: 1, final: 2 };

export type DebtorPlan = {
  key: string;
  debtor: string;
  email: string | null;
  phone: string | null;
  currency: string;
  items: ItemState[];
  open: number;
  overdue: number;
  buckets: Record<Bucket, number>;
  oldestDaysOverdue: number;
  /** null when nothing is to be chased: all paid, all promised, all disputed or nothing due within three days. */
  stage: Stage | null;
  /** Why the stage is what it is (for the screen): days late, or a broken promise that moved it up one stage. */
  stageReason: "days_overdue" | "broken_promise" | null;
  lastReminder: { date: string; stage: Stage; channel: Channel } | null;
  /** Reminders on record for this debtor (the person's own «reminded» events), and the highest stage among them: a letter claims only these. */
  remindersSent: number;
  highestReminderStage: Stage | null;
  remindersAtStage: number;
  nextReminder: string | null;
  needsDecision: boolean;
  paused: "promised" | "disputed" | null;
};

/** One plan per debtor: what they owe, how late, the stage, when the next reminder is due (never on the weekend), or that the person has to decide. */
export function debtorPlans(states: ItemState[], events: CollectionEvent[], today: string, weekend: readonly number[] = SAUDI_WEEKEND): DebtorPlan[] {
  const groups = new Map<string, ItemState[]>();
  for (const state of states) { const key = debtorKey(state.debtor); groups.set(key, [...(groups.get(key) ?? []), state]); }
  const plans: DebtorPlan[] = [];
  for (const [key, items] of Array.from(groups.entries())) {
    const open = items.filter(item => item.status !== "paid");
    const chased = open.filter(item => item.status === "open" || item.status === "broken_promise");
    const buckets = Object.fromEntries(BUCKETS.map(bucket => [bucket, money(open.filter(item => item.bucket === bucket).reduce((s, i) => s + i.balance, 0))])) as Record<Bucket, number>;
    const oldest = chased.reduce((max, item) => Math.max(max, item.daysOverdue), Number.NEGATIVE_INFINITY);
    let stage: Stage | null = null;
    let stageReason: DebtorPlan["stageReason"] = null;
    if (chased.length && oldest >= STAGE_FROM.polite) {
      stage = oldest >= STAGE_FROM.final ? "final" : oldest >= STAGE_FROM.firm ? "firm" : "polite";
      stageReason = "days_overdue";
      if (chased.some(item => item.status === "broken_promise")) { const up = NEXT[stage]; if (up !== stage) { stage = up; stageReason = "broken_promise"; } }
    }
    const reminders = events.filter((event): event is Extract<CollectionEvent, { type: "reminded" }> => event.type === "reminded" && debtorKey(event.debtor) === key).sort((a, b) => a.date.localeCompare(b.date));
    const last = reminders.at(-1) ?? null;
    const remindersAtStage = stage ? reminders.filter(event => event.stage === stage).length : 0;
    const needsDecision = stage === "final" && remindersAtStage >= FINAL_REMINDERS_BEFORE_DECISION;
    let nextReminder: string | null = null;
    if (stage && !needsDecision) {
      // a reminder at a lower stage does not hold back the first one at a higher stage
      const due = last && RANK[last.stage] >= RANK[stage] ? addDays(last.date, CADENCE[stage]) : today;
      nextReminder = nextWorkday(due < today ? today : due, weekend);
    }
    const sample = items.find(item => item.email) ?? items[0];
    const paused = !chased.length && open.length ? (open.some(item => item.status === "disputed") ? "disputed" : "promised") : null;
    plans.push({
      key, debtor: items[0].debtor, email: sample.email ?? null, phone: items.find(item => item.phone)?.phone ?? null, currency: items[0].currency,
      items, open: money(open.reduce((s, i) => s + i.balance, 0)), overdue: money(open.filter(item => item.daysOverdue > 0).reduce((s, i) => s + i.balance, 0)),
      buckets, oldestDaysOverdue: Number.isFinite(oldest) ? oldest : 0, stage, stageReason, lastReminder: last ? { date: last.date, stage: last.stage, channel: last.channel } : null,
      remindersAtStage, nextReminder, needsDecision, paused,
      remindersSent: reminders.length, highestReminderStage: reminders.reduce<Stage | null>((top, event) => (!top || RANK[event.stage] > RANK[top] ? event.stage : top), null),
    });
  }
  // the most overdue money first
  return plans.sort((a, b) => b.overdue - a.overdue || b.oldestDaysOverdue - a.oldestDaysOverdue || a.debtor.localeCompare(b.debtor));
}

// ── Drafts in Arabic and English ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type Language = "ar" | "en";
/** The letter's wording: polite, a first reminder of a late or a very late debt (no reminder on record), firm (one on record), final (a firm one on record). */
export type Voice = "polite" | "firstLate" | "firstVeryLate" | "firm" | "final";
export type Draft = { debtor: string; key: string; stage: Stage; voice: Voice; language: Language; subject: string; email: string; whatsapp: string; to: { email: string | null; phone: string | null } };

const formatMoney = (n: number, currency: string, language: Language) => `${new Intl.NumberFormat(language === "ar" ? "ar-SA-u-nu-latn" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${language === "ar" && currency === "SAR" ? "ريال" : currency}`;

/**
 * What a letter may ask for today: only what is past its day. What falls due within three days is told apart and never counted in what is asked; anything
 * further off is not in the letter at all. With nothing late, `asked` is empty and the letter is a note about a date coming up, not a request to pay.
 * (2026-12-25: the store's example asked firmly for 82,000 when 24,840 of it was due only in January.) The buyer's own tool splits it the same way (client/public/tools/collections/plan.js).
 */
export function toAskFor(plan: Pick<DebtorPlan, "items">): { asked: ItemState[]; coming: ItemState[]; amount: number } {
  const chased = plan.items.filter(item => item.status === "open" || item.status === "broken_promise");
  const asked = chased.filter(item => item.daysOverdue > 0), coming = chased.filter(item => item.daysOverdue <= 0 && item.daysOverdue >= STAGE_FROM.polite);
  return { asked, coming, amount: money((asked.length ? asked : coming).reduce((sum, item) => sum + item.balance, 0)) };
}

/**
 * The reminder a person sends from their own email or WhatsApp. Courteous at every stage: the final one says what happens next in neutral words
 * («we will follow up through the agreed channels»), never a threat. The sender's name is the person's company, as they type it.
 */
export function draftReminder(plan: DebtorPlan, language: Language, options: { sender: string; today: string }): Draft | null {
  if (!plan.stage) return null;
  const { asked, coming, amount } = toAskFor(plan);
  const line = (item: ItemState) => {
    const late = item.daysOverdue > 0;
    return language === "ar"
      ? `• ${item.kind === "claim" ? "المستخلص" : "الفاتورة"} ${item.number}: ${formatMoney(item.balance, item.currency, language)}، ${late ? `مستحقة منذ ${item.dueDate} (${item.daysOverdue} يوماً)` : `تستحق في ${item.dueDate}`}${item.status === "broken_promise" && item.promise ? `، وكان موعد السداد المتفق عليه ${item.promise.date}` : ""}`
      : `• ${item.kind === "claim" ? "Claim" : "Invoice"} ${item.number}: ${formatMoney(item.balance, item.currency, language)}, ${late ? `due ${item.dueDate} (${item.daysOverdue} days ago)` : `due on ${item.dueDate}`}${item.status === "broken_promise" && item.promise ? `, promised for ${item.promise.date}` : ""}`;
  };
  const lines = asked.map(line);
  const total = formatMoney(amount, plan.currency, language);
  const replyBy = nextWorkday(addDays(options.today, plan.stage === "polite" ? 7 : plan.stage === "final" && plan.highestReminderStage && RANK[plan.highestReminderStage] >= RANK.firm ? 3 : 5));
  const sender = options.sender.trim() || (language === "ar" ? "فريق الحسابات" : "Accounts team");
  const gov = [...asked, ...coming].find(item => item.deadlines);
  const govLine = gov?.deadlines
    ? language === "ar"
      ? `ووفق المادة 132 من اللائحة التنفيذية لنظام المنافسات والمشتريات الحكومية، كان موعد اعتماد المستخلص ${gov.number} وإرسال أمر الدفع ${gov.deadlines.approveBy}.`
      : `Under article 132 of the implementing regulations of the Government Tenders and Procurement Law, claim ${gov.number} was due for approval and a payment order by ${gov.deadlines.approveBy}.`
    : "";
  // The wording claims only reminders on record (coordinator's buyer check 2026-12-23: a first letter said «despite our earlier reminder» or «final
  // notice before escalation» while the screen showed no reminder). With none on record the first letter is a first reminder: firmer the later it
  // is, claiming nothing. «Despite our earlier reminder» needs one on record; the final notice needs a firm or final one on record.
  const voice: Voice = plan.stage === "polite" ? "polite"
    : !plan.remindersSent ? (plan.oldestDaysOverdue >= STAGE_FROM.final ? "firstVeryLate" : "firstLate")
    : plan.stage === "final" && plan.highestReminderStage && RANK[plan.highestReminderStage] >= RANK.firm ? "final" : "firm";
  const words = language === "ar" ? {
    firstLate: { subject: `تذكير: مبالغ متأخرة ${total}`, open: `السلام عليكم ${plan.debtor}،`, body: "نذكّركم بالمبالغ التالية التي تجاوزت موعد استحقاقها:", ask: `نرجو السداد أو تحديد موعد مؤكد للسداد قبل ${replyBy}، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.`, close: "مع التقدير،" },
    firstVeryLate: { subject: `تذكير مهم: مبالغ متأخرة ${total}`, open: `السلام عليكم ${plan.debtor}،`, body: "نذكّركم بالمبالغ التالية، وقد تجاوز بعضها موعد استحقاقه بأكثر من شهرين:", ask: `نرجو إعطاء هذا الأمر أولوية، والسداد أو تحديد موعد مؤكد للسداد قبل ${replyBy}. وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.`, close: "مع التقدير،" },
    polite: { subject: `تذكير ودي: مبالغ مستحقة ${total}`, open: `السلام عليكم ${plan.debtor}،`, body: "نود تذكيركم بلطف بالمبالغ التالية:", ask: `نرجو التكرم بالسداد أو إفادتنا بموعد السداد المتوقع قبل ${replyBy}.`, close: "شاكرين تعاونكم،" },
    firm: { subject: `متابعة: مبالغ متأخرة ${total}`, open: `السلام عليكم ${plan.debtor}،`, body: "لم يصلنا بعد سداد المبالغ التالية رغم تذكيرنا السابق:", ask: `نرجو السداد أو تحديد موعد مؤكد للسداد قبل ${replyBy}، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.`, close: "مع التقدير،" },
    final: { subject: `إشعار أخير قبل التصعيد: ${total}`, open: `السلام عليكم ${plan.debtor}،`, body: "هذا إشعار أخير بشأن المبالغ التالية المتأخرة:", ask: `نرجو السداد قبل ${replyBy}. إن لم نتلقَّ السداد أو موعداً مؤكداً، سنتابع الأمر عبر القنوات المتفق عليها في العقد.`, close: "مع التحية،" },
  }[voice] : {
    firstLate: { subject: `Reminder: ${total} overdue`, open: `Hello ${plan.debtor},`, body: "This is a reminder of the following amounts, which are past their due date:", ask: `Please pay or confirm a payment date by ${replyBy}. If something is holding the payment, tell us and we will sort it out together.`, close: "Kind regards," },
    firstVeryLate: { subject: `Important reminder: ${total} overdue`, open: `Hello ${plan.debtor},`, body: "This is a reminder of the following amounts, some of them more than two months past their due date:", ask: `Please treat this as a priority and pay or confirm a payment date by ${replyBy}. If something is holding the payment, tell us and we will sort it out together.`, close: "Kind regards," },
    polite: { subject: `Friendly reminder: ${total} outstanding`, open: `Hello ${plan.debtor},`, body: "A friendly reminder of the following amounts:", ask: `Could you arrange payment, or let us know the expected payment date, by ${replyBy}?`, close: "Thank you," },
    firm: { subject: `Follow-up: ${total} overdue`, open: `Hello ${plan.debtor},`, body: "We have not yet received payment for the following, despite our earlier reminder:", ask: `Please pay or confirm a payment date by ${replyBy}. If something is holding the payment, tell us and we will sort it out together.`, close: "Kind regards," },
    final: { subject: `Final notice before escalation: ${total}`, open: `Hello ${plan.debtor},`, body: "This is a final notice about the following overdue amounts:", ask: `Please pay by ${replyBy}. If we do not receive payment or a confirmed date, we will follow up through the channels agreed in our contract.`, close: "Regards," },
  }[voice];
  const ar = language === "ar";
  if (!asked.length) {
    if (!coming.length) return null;
    const first = coming.reduce((day, item) => (item.dueDate < day ? item.dueDate : day), coming[0].dueDate);
    const subject = ar ? `تذكير بموعد قريب: ${first}` : `A date coming up: ${first}`;
    const note = [ar ? `السلام عليكم ${plan.debtor}،` : `Hello ${plan.debtor},`, ar ? "هذا تذكير ودي بما يحين موعده قريباً:" : "A friendly note about what falls due soon:", ...coming.map(item => line({ ...item, status: "open" })), ...(govLine ? [govLine] : []),
      ar ? "إن كان في الفاتورة ما يحتاج تصحيحاً فأخبرونا قبل الموعد." : "If anything needs correcting, tell us before the day.", `${ar ? "شاكرين تعاونكم،" : "Thank you,"} ${sender}`].join("\n");
    return { debtor: plan.debtor, key: plan.key, stage: plan.stage, voice: "polite", language, subject, email: note, whatsapp: note, to: { email: plan.email, phone: plan.phone } };
  }
  const later = coming.length ? [ar ? "ولم يحن موعد ما يلي بعد، وهو غير محسوب في المطلوب أعلاه:" : "Not due yet, and not counted in the total above:", ...coming.map(line)] : [];
  const text = words;
  const email = [text.open, "", text.body, ...lines, "", language === "ar" ? `الإجمالي: ${total}` : `Total: ${total}`, ...(later.length ? ["", ...later] : []), ...(govLine ? ["", govLine] : []), "", text.ask, "", text.close, sender].join("\n");
  const whatsapp = [text.open, text.body, ...lines, language === "ar" ? `الإجمالي: ${total}` : `Total: ${total}`, ...later, ...(govLine ? [govLine] : []), text.ask, `${text.close} ${sender}`].join("\n");
  return { debtor: plan.debtor, key: plan.key, stage: plan.stage, voice, language, subject: text.subject, email, whatsapp, to: { email: plan.email, phone: plan.phone } };
}

/** Links that open the person's OWN email app or WhatsApp with the message filled in. Nothing is sent from DASHIO: the person presses send there. */
export function messageLinks(draft: Draft) {
  return {
    email: draft.to.email ? `mailto:${encodeURIComponent(draft.to.email)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.email)}` : null,
    whatsapp: draft.to.phone ? `https://wa.me/${draft.to.phone}?text=${encodeURIComponent(draft.whatsapp)}` : null,
  };
}

// ── Today's board ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type Board = {
  remind: Array<{ key: string; debtor: string; stage: Stage; amount: number; currency: string; channels: Channel[]; reason: DebtorPlan["stageReason"] }>;
  promisesToday: Array<{ itemId: string; debtor: string; number: string; amount: number; currency: string }>;
  brokenPromises: Array<{ itemId: string; debtor: string; number: string; promised: string; amount: number; currency: string }>;
  disputes: Array<{ itemId: string; debtor: string; number: string; amount: number; currency: string }>;
  decisions: Array<{ key: string; debtor: string; amount: number; currency: string; finalReminders: number }>;
  dueSoon: Array<{ itemId: string; debtor: string; number: string; dueDate: string; amount: number; currency: string }>;
  government: Array<{ itemId: string; debtor: string; number: string; next: GovernmentDeadlines["next"]; date: string | null; overdue: boolean }>;
  missingContact: Array<{ key: string; debtor: string }>;
};

/** What the person does today, in the order that brings cash in soonest. */
export function todayBoard(plans: DebtorPlan[], today: string): Board {
  const items = plans.flatMap(plan => plan.items);
  return {
    remind: plans.filter(plan => plan.nextReminder === today && plan.stage).map(plan => ({
      key: plan.key, debtor: plan.debtor, stage: plan.stage!, amount: toAskFor(plan).amount, currency: plan.currency,
      channels: [...(plan.email ? ["email" as const] : []), ...(plan.phone ? ["whatsapp" as const] : [])], reason: plan.stageReason,
    })),
    promisesToday: items.filter(i => i.status === "promised" && i.promise?.date === today).map(i => ({ itemId: i.id, debtor: i.debtor, number: i.number, amount: i.promise?.amount ?? i.balance, currency: i.currency })),
    brokenPromises: items.filter(i => i.status === "broken_promise").map(i => ({ itemId: i.id, debtor: i.debtor, number: i.number, promised: i.promise!.date, amount: i.balance, currency: i.currency })),
    disputes: items.filter(i => i.status === "disputed").map(i => ({ itemId: i.id, debtor: i.debtor, number: i.number, amount: i.balance, currency: i.currency })),
    decisions: plans.filter(plan => plan.needsDecision).map(plan => ({ key: plan.key, debtor: plan.debtor, amount: plan.overdue, currency: plan.currency, finalReminders: plan.remindersAtStage })),
    dueSoon: items.filter(i => i.status === "open" && i.daysOverdue <= 0 && i.daysOverdue >= -7).map(i => ({ itemId: i.id, debtor: i.debtor, number: i.number, dueDate: i.dueDate, amount: i.balance, currency: i.currency })),
    government: items.filter(i => i.deadlines && i.status !== "paid").map(i => ({ itemId: i.id, debtor: i.debtor, number: i.number, next: i.deadlines!.next, date: i.deadlines!.nextDate, overdue: i.deadlines!.overdue })),
    missingContact: plans.filter(plan => plan.stage && !plan.email && !plan.phone).map(plan => ({ key: plan.key, debtor: plan.debtor })),
  };
}

// ── Cash forecast ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The forecast's assumptions, written out so the screen can show them: for each state, how likely the money is to come and how many days after the
 * later of today and the due date. They are starting estimates, not measured from this customer's history (a declared limit: there is none yet).
 */
export const FORECAST_ASSUMPTIONS = {
  not_due: { probability: 0.9, lagDays: 7 },
  d1_30: { probability: 0.75, lagDays: 14 },
  d31_60: { probability: 0.55, lagDays: 21 },
  d61_90: { probability: 0.35, lagDays: 30 },
  d90_plus: { probability: 0.15, lagDays: 45 },
  promised: { probability: 0.85, lagDays: 0 },
  broken_promise: { probability: 0.45, lagDays: 14 },
  government: { probability: 0.8, lagDays: 0 },
} as const;

export type Forecast = {
  currency: string;
  weeks: Array<{ start: string; end: string; expected: number; items: number }>;
  later: number;
  expectedTotal: number;
  open: number;
  disputed: number;
  otherCurrencies: string[];
};

/** Expected cash by week for the next `weeks` weeks (each starting on `today`), in the currency with the most money open. Disputed money is left out. */
export function cashForecast(states: ItemState[], today: string, weeks = 8): Forecast {
  const open = states.filter(item => item.status !== "paid");
  const byCurrency = new Map<string, number>();
  for (const item of open) byCurrency.set(item.currency, (byCurrency.get(item.currency) ?? 0) + item.balance);
  const currency = Array.from(byCurrency.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "SAR";
  const mine = open.filter(item => item.currency === currency);
  const rows = Array.from({ length: weeks }, (_, w) => ({ start: addDays(today, w * 7), end: addDays(today, w * 7 + 6), expected: 0, items: 0 }));
  let later = 0, expectedTotal = 0;
  for (const item of mine) {
    if (item.status === "disputed") continue;
    let probability: number, date: string, amount = item.balance;
    if (item.status === "promised" && item.promise) { probability = FORECAST_ASSUMPTIONS.promised.probability; date = item.promise.date; amount = Math.min(item.balance, item.promise.amount ?? item.balance); }
    else if (item.deadlines && item.deadlines.payBy >= today) { probability = FORECAST_ASSUMPTIONS.government.probability; date = item.deadlines.payBy; }
    else {
      const rule = item.status === "broken_promise" ? FORECAST_ASSUMPTIONS.broken_promise : FORECAST_ASSUMPTIONS[item.bucket];
      probability = rule.probability; date = addDays(item.dueDate > today ? item.dueDate : today, rule.lagDays);
    }
    const expected = amount * probability;
    expectedTotal += expected;
    const index = Math.floor(daysBetween(today, date < today ? today : date) / 7);
    if (index < weeks) { rows[index].expected += expected; rows[index].items += 1; } else later += expected;
  }
  return {
    currency, weeks: rows.map(row => ({ ...row, expected: money(row.expected) })), later: money(later), expectedTotal: money(expectedTotal),
    open: money(mine.reduce((s, i) => s + i.balance, 0)), disputed: money(mine.filter(i => i.status === "disputed").reduce((s, i) => s + i.balance, 0)),
    otherCurrencies: Array.from(byCurrency.keys()).filter(c => c !== currency),
  };
}

// ── Saudi government claims: art. 132 ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Read by this agent from the official text on 2026-12-21: Umm Al-Qura, implementing regulations of the Government Tenders and Procurement Law,
 * art. 132 items 3–7; Ministry of Finance news of 2026-12-06. «The Regulations will come into force on the effective date of the Law» (MoF): the
 * official sources give no calendar date, so the screen says so. Information for the person, not legal advice.
 */
export const ART_132 = {
  article: "132",
  returnWithin: 15, // item 3: an invalid claim goes back to the contractor with its reasons
  approveWithin: 25, // item 4: a valid claim is approved and the payment order sent to the Ministry
  payWithin: 22, // item 5: the Ministry pays (item 6: the agency itself, when it has no state budget allocation)
  undisputedPaid: true, // item 7: the part not in dispute is paid
  sources: [
    { name: { ar: "أم القرى: اللائحة التنفيذية لنظام المنافسات والمشتريات الحكومية، المادة 132", en: "Umm Al-Qura: implementing regulations of the Government Tenders and Procurement Law, art. 132" }, url: "https://www.uqn.gov.sa/decisions-and-regulations/4002573" },
    { name: { ar: "وزارة المالية: اعتماد اللائحة التنفيذية (6 ديسمبر 2026)", en: "Ministry of Finance: the regulations approved (6 December 2026)" }, url: "https://www.mof.gov.sa/en/w/minister-of-finance-approves-the-implementing-regulations-of-the-government-tenders-and-procurement-law" },
  ],
  effective: { ar: "تسري اللائحة من تاريخ نفاذ النظام، ولم يذكر المصدر الرسمي تاريخاً محدداً.", en: "The regulations come into force on the Law's effective date; the official source gives no calendar date." },
} as const;

export type GovernmentDeadlines = {
  submitted: string;
  returnBy: string;
  approveBy: string;
  /** The latest the Ministry pays: 22 working days after the latest approval and payment order. */
  payBy: string;
  next: "return_or_approve" | "approve" | "pay" | "past";
  nextDate: string | null;
  overdue: boolean;
  workingDaysSinceSubmission: number;
};

/** Working days only (Sunday–Thursday); public holidays are not known here, so a deadline over Eid can be a few days later (declared limit). */
export function governmentDeadlines(submitted: string, today: string): GovernmentDeadlines {
  const returnBy = addWorkdays(submitted, ART_132.returnWithin);
  const approveBy = addWorkdays(submitted, ART_132.approveWithin);
  const payBy = addWorkdays(approveBy, ART_132.payWithin);
  let workingDays = 0;
  for (let day = submitted; day < today; ) { day = addDays(day, 1); if (day <= today && isWorkday(day)) workingDays += 1; }
  const next = today <= returnBy ? "return_or_approve" : today <= approveBy ? "approve" : today <= payBy ? "pay" : "past";
  return { submitted, returnBy, approveBy, payBy, next, nextDate: next === "return_or_approve" ? returnBy : next === "approve" ? approveBy : next === "pay" ? payBy : null, overdue: today > payBy, workingDaysSinceSubmission: workingDays };
}

// ── The whole plan ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function collectionsPlan(items: CollectionItem[], events: CollectionEvent[], options: { today: string; sender?: string; weekend?: readonly number[] }) {
  const states = itemStates(items, events, options.today);
  const plans = debtorPlans(states, events, options.today, options.weekend);
  const board = todayBoard(plans, options.today);
  const drafts = plans.filter(plan => plan.stage && !plan.needsDecision).flatMap(plan => (["ar", "en"] as const).map(language => draftReminder(plan, language, { sender: options.sender ?? "", today: options.today })!));
  const totals = { open: 0, overdue: 0, debtors: plans.filter(plan => plan.open > 0).length, items: states.filter(s => s.status !== "paid").length, buckets: Object.fromEntries(BUCKETS.map(b => [b, 0])) as Record<Bucket, number> };
  const forecast = cashForecast(states, options.today);
  for (const plan of plans.filter(p => p.currency === forecast.currency)) { totals.open += plan.open; totals.overdue += plan.overdue; for (const b of BUCKETS) totals.buckets[b] += plan.buckets[b]; }
  totals.open = money(totals.open); totals.overdue = money(totals.overdue); for (const b of BUCKETS) totals.buckets[b] = money(totals.buckets[b]);
  return { today: options.today, currency: forecast.currency, totals, debtors: plans, board, drafts, forecast };
}
export type CollectionsPlan = ReturnType<typeof collectionsPlan>;
