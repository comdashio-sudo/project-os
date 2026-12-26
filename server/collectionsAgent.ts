// D127-COLLECT (owner's order 2026-12-21): the Collections Agent's server side. The person's invoices or progress claims ride in the request (an Excel
// or CSV sheet, a Google Sheet pasted as text, or invoice / claim documents read by the document employee) and are read in memory only: nothing is
// written in DASHIO (no row, no file, no audit line), so there is nothing to delete afterwards. The person's own events (promise to pay, paid, dispute,
// reminded) are kept on their device and passed back with each request. Nothing is ever sent from here: the drafts open in the person's OWN email app
// or WhatsApp, and the screen asks them to confirm each day's batch first.
//
// Trial and payment follow the shared product layer exactly as Zero Data Entry does (server/zeroDataEntry.ts): one trial per person, a week (WEEK_TRIAL_TOOLS, drizzle/0087) of
// server time from the first successful result, export only once a payment is verified on the server, never an automatic charge. This product has
// its own seam (`useCollectionsAccessProvider`) so its trial is never confused with another product's; until the layer plugs in, every request is
// refused (PROJECT_OS_COLLECTIONS_TRIAL_UNAVAILABLE) and the screen says the trial is not available yet.
import ExcelJS from "exceljs";
import { assertSafeZip } from "./domain/zipGuard";
import { TRPCError } from "@trpc/server";
import { getProjectError } from "../shared/projectErrors";
import type { ProductAccess, ProductAccessProvider } from "./zeroDataEntry";
import { readConstructionFile } from "./zeroDataEntry";
import {
  ART_132, BUCKETS, FORECAST_ASSUMPTIONS, collectionsPlan, debtorKey, messageLinks, parseDelimited, readCollectionRows, addDays, normaliseEmail, normalisePhone, parseDate,
  type CollectionEvent, type CollectionItem, type ImportResult, type SkipReason,
} from "./domain/collections";

export const COLLECTIONS_PRODUCT = "COLLECTIONS";
/** Everything in one request, base64 decoded: the same 3 MB as Zero Data Entry (Vercel's request limit is 4.5 MB). */
export const COLLECTIONS_MAX_BYTES = 3 * 1024 * 1024;
export const COLLECTIONS_MAX_ITEMS = 2000;
/** The approved price (99 SAR a company a month, 2026-12-22) covers up to 300 debtors: later debtors are left out, each item with its reason. */
export const COLLECTIONS_MAX_DEBTORS = 300;

let provider: ProductAccessProvider | null = null;
/** Called once by the shared product layer at start-up (and by tests). Null takes it out again. */
export function useCollectionsAccessProvider(next: ProductAccessProvider | null) { provider = next; }

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN", message: string) => new TRPCError({ code, message });

async function accessOf(userId: number, now: Date): Promise<ProductAccess> {
  if (!provider) throw refuse("FORBIDDEN", "PROJECT_OS_COLLECTIONS_TRIAL_UNAVAILABLE");
  const access = await provider.get({ userId, product: COLLECTIONS_PRODUCT, now });
  if (access.state === "trial_running" && (!access.trialEndsAt || access.trialEndsAt.getTime() <= now.getTime())) return { state: "trial_ended", trialEndsAt: access.trialEndsAt ?? null };
  return access;
}
const accessOut = (access: ProductAccess) => ({ state: access.state, trialEndsAt: access.trialEndsAt ? access.trialEndsAt.toISOString() : null, exportAllowed: access.state === "paid" });

/** Today's date in Riyadh: a reminder «due today» is the customer's today, not the server's UTC day. */
export const riyadhDay = (now: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export type SourceFile = { fileName: string; fileBase64: string };
export type DocumentFile = SourceFile & { debtor: string; dueDate?: string | null; email?: string | null; phone?: string | null };
export type CollectionsInput = {
  userId: number;
  sheet?: SourceFile | null;
  pasted?: string | null;
  documents?: DocumentFile[];
  events?: CollectionEvent[];
  sender?: string;
  defaultTermsDays?: number;
  now?: Date;
};

type FileReport = { name: string; kind: "sheet" | "pasted" | "document"; imported: number; skipped: number; reason?: string; sheetName?: string; headerRow?: number | null; columns?: ImportResult["columns"] };
type Skipped = { source: string; row: number | null; reason: SkipReason | "DOCUMENT_NOT_READ" | "DOCUMENT_NOT_INVOICE" | "TOO_MANY_DEBTORS" | "TOO_MANY_ITEMS"; number?: string };

function decode(fileBase64: string) { return Buffer.from(fileBase64, "base64"); }

/** An exceljs cell value to what the engine reads: formulas to their result, rich text and hyperlinks to their text, dates kept. */
function cellValue(value: ExcelJS.CellValue): string | number | boolean | Date | null {
  if (value == null) return null;
  if (value instanceof Date || typeof value === "number" || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "object") {
    if ("result" in value) return cellValue((value as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("richText" in value) return (value as ExcelJS.CellRichTextValue).richText.map(part => part.text).join("");
    if ("text" in value) return String((value as { text: unknown }).text ?? "");
    if ("error" in value) return null;
  }
  return String(value);
}

async function sheetRows(bytes: Buffer, fileName: string): Promise<Array<{ name: string; rows: Array<Array<string | number | boolean | Date | null>> }>> {
  if (/\.(csv|tsv|txt)$/i.test(fileName)) return [{ name: fileName, rows: parseDelimited(bytes.toString("utf8")) }];
  const book = new ExcelJS.Workbook();
  try { assertSafeZip(bytes); await book.xlsx.load(bytes as unknown as ArrayBuffer); } catch { throw refuse("BAD_REQUEST", "PROJECT_OS_COLLECTIONS_SHEET_UNREADABLE"); }
  return book.worksheets.map(sheet => {
    const rows: Array<Array<string | number | boolean | Date | null>> = [];
    sheet.eachRow({ includeEmpty: true }, (row, number) => { const values = row.values as ExcelJS.CellValue[]; rows[number - 1] = values.slice(1).map(cellValue); });
    for (let i = 0; i < rows.length; i += 1) rows[i] = rows[i] ?? [];
    return { name: sheet.name, rows };
  });
}

/** Every source in the request to items, with a report per source and per skipped row. Throws only for a request that cannot be read at all. */
export async function readSources(input: Pick<CollectionsInput, "sheet" | "pasted" | "documents" | "defaultTermsDays">, today: string) {
  const sizes = [input.sheet?.fileBase64, ...(input.documents ?? []).map(d => d.fileBase64)].filter(Boolean).map(b64 => decode(b64!).length);
  const total = sizes.reduce((s, n) => s + n, 0) + Buffer.byteLength(input.pasted ?? "", "utf8");
  if (total > COLLECTIONS_MAX_BYTES) throw refuse("BAD_REQUEST", "PROJECT_OS_COLLECTIONS_FILE_TOO_LARGE");
  if (!input.sheet && !input.pasted?.trim() && !(input.documents ?? []).length) throw refuse("BAD_REQUEST", "PROJECT_OS_COLLECTIONS_NOTHING_TO_READ");
  const items: CollectionItem[] = [];
  const skipped: Skipped[] = [];
  const files: FileReport[] = [];
  const options = { today, defaultTermsDays: input.defaultTermsDays };

  if (input.sheet) {
    const bytes = decode(input.sheet.fileBase64);
    if (!bytes.length) throw refuse("BAD_REQUEST", "PROJECT_OS_COLLECTIONS_FILE_EMPTY");
    const sheets = await sheetRows(bytes, input.sheet.fileName);
    // the sheet whose header the engine recognises and that yields the most items; the others are named in the report as not read
    const results = sheets.map((sheet, index) => ({ sheet, result: readCollectionRows(sheet.rows, { ...options, idPrefix: `s${index}r` }) }));
    const best = results.filter(r => r.result.headerRow).sort((a, b) => b.result.items.length - a.result.items.length)[0];
    if (!best) files.push({ name: input.sheet.fileName, kind: "sheet", imported: 0, skipped: 0, reason: "NO_HEADER" });
    else {
      items.push(...best.result.items);
      skipped.push(...best.result.skipped.map(s => ({ source: input.sheet!.fileName, ...s })));
      files.push({ name: input.sheet.fileName, kind: "sheet", sheetName: best.sheet.name, imported: best.result.items.length, skipped: best.result.skipped.length, headerRow: best.result.headerRow, columns: best.result.columns });
    }
  }
  if (input.pasted?.trim()) {
    const result = readCollectionRows(parseDelimited(input.pasted), { ...options, idPrefix: "p" });
    items.push(...result.items);
    skipped.push(...result.skipped.map(s => ({ source: "pasted", ...s })));
    files.push(result.headerRow ? { name: "pasted", kind: "pasted", imported: result.items.length, skipped: result.skipped.length, headerRow: result.headerRow, columns: result.columns } : { name: "pasted", kind: "pasted", imported: 0, skipped: 0, reason: "NO_HEADER" });
  }
  for (const [index, document] of Array.from((input.documents ?? []).entries())) {
    const bytes = decode(document.fileBase64);
    if (!bytes.length) throw refuse("BAD_REQUEST", "PROJECT_OS_COLLECTIONS_FILE_EMPTY");
    // the document employee (Zero Data Entry's reader) reads the invoice or claim; the debtor is the person's own word, since an invoice names its seller
    let read: Awaited<ReturnType<typeof readConstructionFile>> | null = null;
    try { read = await readConstructionFile(bytes, document.fileName); } catch { read = null; }
    if (!read || !read.read) { skipped.push({ source: document.fileName, row: null, reason: "DOCUMENT_NOT_READ" }); files.push({ name: document.fileName, kind: "document", imported: 0, skipped: 1, reason: "DOCUMENT_NOT_READ" }); continue; }
    if (read.kind !== "invoice" && read.kind !== "paymentClaim") { skipped.push({ source: document.fileName, row: null, reason: "DOCUMENT_NOT_INVOICE" }); files.push({ name: document.fileName, kind: "document", imported: 0, skipped: 1, reason: "DOCUMENT_NOT_INVOICE" }); continue; }
    const f = read.fields;
    const amount = Number(read.kind === "invoice" ? f.total : f.net ?? f.thisPeriod);
    const number = String((read.kind === "invoice" ? f.invoiceNo : f.claimNo) ?? `${index + 1}`);
    const issued = typeof f.date === "string" ? parseDate(f.date) ?? null : null;
    const due = document.dueDate ? parseDate(document.dueDate) : undefined;
    const debtor = document.debtor.trim();
    if (!debtor) { skipped.push({ source: document.fileName, row: null, reason: "NO_DEBTOR", number }); files.push({ name: document.fileName, kind: "document", imported: 0, skipped: 1, reason: "NO_DEBTOR" }); continue; }
    if (!Number.isFinite(amount) || amount <= 0) { skipped.push({ source: document.fileName, row: null, reason: "NO_AMOUNT", number }); files.push({ name: document.fileName, kind: "document", imported: 0, skipped: 1, reason: "NO_AMOUNT" }); continue; }
    items.push({
      id: `d${index}-${number}`, kind: read.kind === "paymentClaim" ? "claim" : "invoice", number, debtor,
      email: normaliseEmail(document.email ?? null), phone: normalisePhone(document.phone ?? null),
      issueDate: issued, dueDate: due ?? addDays(issued ?? today, input.defaultTermsDays ?? 30), amount, paid: 0, currency: "SAR", government: false, submittedDate: null, row: null,
    });
    files.push({ name: document.fileName, kind: "document", imported: 1, skipped: 0 });
  }
  const debtors = new Set<string>();
  const kept: typeof items = [];
  for (const item of items) {
    const key = debtorKey(item.debtor);
    if (!debtors.has(key) && debtors.size >= COLLECTIONS_MAX_DEBTORS) { skipped.push({ source: "limit", row: item.row, reason: "TOO_MANY_DEBTORS", number: item.number }); continue; }
    debtors.add(key);
    kept.push(item);
  }
  items.length = 0;
  items.push(...kept);
  if (items.length > COLLECTIONS_MAX_ITEMS) {
    skipped.push(...items.slice(COLLECTIONS_MAX_ITEMS).map(item => ({ source: "limit", row: item.row, reason: "TOO_MANY_ITEMS" as const, number: item.number })));
    items.length = COLLECTIONS_MAX_ITEMS;
  }
  return { items, skipped, files };
}

/** The plan the screen shows, with each draft's links that open the person's own email or WhatsApp (nothing sent from here). */
function planView(items: CollectionItem[], events: CollectionEvent[], today: string, sender: string) {
  const plan = collectionsPlan(items, events, { today, sender });
  return {
    ...plan,
    drafts: plan.drafts.map(draft => ({ ...draft, links: messageLinks(draft) })),
    art132: ART_132,
    assumptions: FORECAST_ASSUMPTIONS,
  };
}

/** collections.preview: the person's sheet or documents read in memory and planned; writes nothing. The first imported item starts the trial. */
export async function previewCollections(input: CollectionsInput) {
  const now = input.now ?? new Date(Date.now());
  let access = await accessOf(input.userId, now);
  if (access.state === "trial_ended") throw refuse("FORBIDDEN", "PROJECT_OS_COLLECTIONS_TRIAL_ENDED");
  const today = riyadhDay(now);
  const read = await readSources(input, today);
  // the timer starts at the first successful import, not at sign-up and not on a file that gave nothing
  if (access.state === "none" && read.items.length > 0) access = await provider!.startTrial({ userId: input.userId, product: COLLECTIONS_PRODUCT, now });
  else if (access.state === "paid" && read.items.length > 0) await provider?.recordUse?.({ userId: input.userId, product: COLLECTIONS_PRODUCT, now }); // the first use of what was bought (drizzle/0087)
  return { access: accessOut(access), import: { imported: read.items.length, skipped: read.skipped, files: read.files }, plan: read.items.length ? planView(read.items, input.events ?? [], today, input.sender ?? "") : null };
}

/** collections.start: the browser agent (client/public/tools/collections) read a sheet and the person confirmed it. The week starts here, at the server's clock;
 *  the call carries how many lines were read and nothing of the sheet. A running week or a purchase is answered as it is, so confirming a second file uses nothing. */
export async function startCollections(input: { userId: number; lines: number; now?: Date }) {
  const now = input.now ?? new Date(Date.now());
  const access = await accessOf(input.userId, now);
  if (access.state === "trial_ended") throw refuse("FORBIDDEN", "PROJECT_OS_COLLECTIONS_TRIAL_ENDED");
  if (input.lines < 1) throw refuse("BAD_REQUEST", "PROJECT_OS_COLLECTIONS_NOTHING_TO_READ");
  return accessOut(access.state === "none" ? await provider!.startTrial({ userId: input.userId, product: COLLECTIONS_PRODUCT, now }) : access);
}

/** collections.access: the person's state, for the timer and the locked export. */
export async function collectionsAccess(input: { userId: number; now?: Date }) {
  if (!provider) return { state: "unavailable" as const, trialEndsAt: null, exportAllowed: false };
  try {
    return accessOut(await accessOf(input.userId, input.now ?? new Date(Date.now())));
  } catch (error) {
    const code = error instanceof TRPCError ? error.message : "";
    if (/^PROJECT_OS_TRIAL_/.test(code)) return { state: "blocked" as const, reason: code, messages: getProjectError(code).messages, trialEndsAt: null, exportAllowed: false };
    throw error;
  }
}

const BOOK = {
  en: { rtl: false, board: "Today", debtors: "Debtors", items: "Invoices and claims", schedule: "Reminder plan", forecast: "Cash forecast", government: "Government claims",
    debtor: "Debtor", number: "Number", kind: "Type", invoice: "Invoice", claim: "Claim", due: "Due date", amount: "Amount", balance: "Balance", currency: "Currency", days: "Days overdue", bucket: "Ageing", status: "Status",
    open: "Open", overdue: "Overdue", stage: "Stage", next: "Next reminder", last: "Last reminder", decision: "Needs your decision", week: "Week starting", to: "to", expected: "Expected (estimate)", count: "Items", later: "After 8 weeks",
    action: "What to do", detail: "Detail", submitted: "Submitted", returnBy: "Return or approve by", approveBy: "Approve and payment order by", payBy: "Payment by", source: "Source", email: "Email", phone: "WhatsApp",
    stages: { polite: "Polite", firm: "Firm", final: "Final" } as Record<string, string>, statuses: { open: "Open", promised: "Promised", broken_promise: "Promise broken", disputed: "Disputed", paid: "Paid" } as Record<string, string>,
    buckets: { not_due: "Not due", d1_30: "1–30", d31_60: "31–60", d61_90: "61–90", d90_plus: "90+" } as Record<string, string>,
    actions: { remind: "Send reminder", promise: "Promise due today", broken: "Promise broken: follow up", dispute: "Dispute: decide", decision: "Final reminders sent: decide next step", missing: "Add an email or WhatsApp number" } as Record<string, string> },
  ar: { rtl: true, board: "اليوم", debtors: "المدينون", items: "الفواتير والمستخلصات", schedule: "خطة التذكير", forecast: "توقع التحصيل", government: "المستخلصات الحكومية",
    debtor: "المدين", number: "الرقم", kind: "النوع", invoice: "فاتورة", claim: "مستخلص", due: "تاريخ الاستحقاق", amount: "المبلغ", balance: "المتبقي", currency: "العملة", days: "أيام التأخير", bucket: "العمر", status: "الحالة",
    open: "المفتوح", overdue: "المتأخر", stage: "المرحلة", next: "التذكير التالي", last: "آخر تذكير", decision: "يحتاج قرارك", week: "الأسبوع من", to: "إلى", expected: "المتوقع (تقدير)", count: "العدد", later: "بعد 8 أسابيع",
    action: "المطلوب", detail: "التفصيل", submitted: "تاريخ التقديم", returnBy: "الإعادة أو الاعتماد قبل", approveBy: "الاعتماد وأمر الدفع قبل", payBy: "الصرف قبل", source: "المصدر", email: "البريد", phone: "واتساب",
    stages: { polite: "ودّي", firm: "حازم", final: "أخير" } as Record<string, string>, statuses: { open: "مفتوح", promised: "وعد بالسداد", broken_promise: "وعد لم يُنفّذ", disputed: "متنازع عليه", paid: "مسدّد" } as Record<string, string>,
    buckets: { not_due: "غير مستحق", d1_30: "1–30", d31_60: "31–60", d61_90: "61–90", d90_plus: "أكثر من 90" } as Record<string, string>,
    actions: { remind: "أرسل التذكير", promise: "موعد وعد بالسداد اليوم", broken: "وعد لم يُنفّذ: تابِع", dispute: "نزاع: قرّر", decision: "أُرسلت التذكيرات الأخيرة: قرّر الخطوة التالية", missing: "أضف بريداً أو رقم واتساب" } as Record<string, string> },
};

/** collections.export: the same sources again, planned, as an Excel workbook in the person's language, once the product is paid. Nothing is kept. */
export async function exportCollections(input: CollectionsInput & { language?: "ar" | "en" | "ur" }) {
  const now = input.now ?? new Date(Date.now());
  const access = await accessOf(input.userId, now);
  if (access.state !== "paid") throw refuse("FORBIDDEN", "PROJECT_OS_COLLECTIONS_EXPORT_NEEDS_PAYMENT");
  const today = riyadhDay(now);
  const read = await readSources(input, today);
  if (!read.items.length) throw refuse("BAD_REQUEST", "PROJECT_OS_COLLECTIONS_NOTHING_IMPORTED");
  await provider?.recordUse?.({ userId: input.userId, product: COLLECTIONS_PRODUCT, now });
  const plan = collectionsPlan(read.items, input.events ?? [], { today, sender: input.sender ?? "" });
  const w = input.language === "ar" ? BOOK.ar : BOOK.en;
  const book = new ExcelJS.Workbook();
  const sheet = (name: string, columns: string[], rows: unknown[][], widths?: number[]) => {
    const ws = book.addWorksheet(name, { views: [{ rightToLeft: w.rtl, state: "frozen", ySplit: 1 }] });
    const head = ws.addRow(columns); head.font = { bold: true, color: { argb: "FFFFFFFF" } }; head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF123A63" } };
    for (const row of rows) ws.addRow(row);
    columns.forEach((_, i) => { ws.getColumn(i + 1).width = widths?.[i] ?? 18; });
  };
  const b = plan.board;
  sheet(w.board, [w.action, w.debtor, w.detail, w.amount, w.currency], [
    ...b.remind.map(r => [w.actions.remind, r.debtor, w.stages[r.stage], r.amount, r.currency]),
    ...b.promisesToday.map(r => [w.actions.promise, r.debtor, r.number, r.amount, r.currency]),
    ...b.brokenPromises.map(r => [w.actions.broken, r.debtor, `${r.number} (${r.promised})`, r.amount, r.currency]),
    ...b.disputes.map(r => [w.actions.dispute, r.debtor, r.number, r.amount, r.currency]),
    ...b.decisions.map(r => [w.actions.decision, r.debtor, String(r.finalReminders), r.amount, r.currency]),
    ...b.missingContact.map(r => [w.actions.missing, r.debtor, "", "", ""]),
  ], [34, 28, 22, 16, 10]);
  sheet(w.debtors, [w.debtor, w.open, w.overdue, ...BUCKETS.map(x => w.buckets[x]), w.stage, w.next, w.last, w.email, w.phone], plan.debtors.map(d => [d.debtor, d.open, d.overdue, ...BUCKETS.map(x => d.buckets[x]), d.needsDecision ? w.decision : d.stage ? w.stages[d.stage] : "", d.nextReminder ?? "", d.lastReminder?.date ?? "", d.email ?? "", d.phone ?? ""]), [28, 14, 14, 12, 12, 12, 12, 12, 14, 14, 14, 26, 16]);
  sheet(w.items, [w.debtor, w.number, w.kind, w.due, w.amount, w.balance, w.currency, w.days, w.bucket, w.status], plan.debtors.flatMap(d => d.items).map(i => [i.debtor, i.number, i.kind === "claim" ? w.claim : w.invoice, i.dueDate, i.amount, i.balance, i.currency, Math.max(0, i.daysOverdue), w.buckets[i.bucket], w.statuses[i.status]]), [28, 16, 10, 14, 14, 14, 10, 12, 12, 16]);
  sheet(w.forecast, [w.week, w.to, w.expected, w.count], [...plan.forecast.weeks.map(x => [x.start, x.end, x.expected, x.items]), [w.later, "", plan.forecast.later, ""]], [16, 14, 18, 10]);
  const gov = plan.debtors.flatMap(d => d.items).filter(i => i.deadlines);
  if (gov.length) sheet(w.government, [w.debtor, w.number, w.submitted, w.returnBy, w.approveBy, w.payBy, w.source], gov.map(i => [i.debtor, i.number, i.deadlines!.submitted, i.deadlines!.returnBy, i.deadlines!.approveBy, i.deadlines!.payBy, ART_132.sources[0].url]), [28, 16, 14, 18, 22, 14, 60]);
  const buffer = Buffer.from(await book.xlsx.writeBuffer());
  return { fileName: `collections-${today}.xlsx`, fileBase64: buffer.toString("base64") };
}
