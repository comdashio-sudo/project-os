// D126-ZERO (owner's order 2026-12-21, GPT-D126 / M79): the Zero Data Entry trial. A signed-in person uploads a site daily report (Word or PDF) and sees
// what it holds and what does not add up, before any payment. Nothing is written: no daily report, no ensureReport, no project, no file kept, no audit row.
// The file rides in the request and is read in memory only, so there is nothing to delete afterwards; the browser keeps the person's own copy.
// Trial and payment are not decided here. They belong to the shared product layer (the store agent, D126-STORE): one trial per person per product, 30
// minutes of server time from the first successful result, export only once a payment is verified on the server, never an automatic charge. That layer
// plugs in through `useProductAccessProvider`; until it does, every call is refused (PROJECT_OS_ZDE_TRIAL_UNAVAILABLE), so no trial opens by mistake.
import ExcelJS from "exceljs";
import { TRPCError } from "@trpc/server";
import { getProjectError } from "../shared/projectErrors";
import { documentRows, parseDailyReportDocument, type ParsedDailyReportDocument } from "./dailyReportDocument";
import { linesCheck, moneyTemplateWorkbook, readClaimLines, type ClaimLine } from "./claimLines";
import { checkAgainstHistory, readConstructionDocument, recogniseKind, type DocumentKind, type EarlierDocument } from "./constructionDocument";

export const ZERO_DATA_ENTRY_PRODUCT = "zero-data-entry";
/** The file in the request, base64: the same 3 MB as the daily report import. */
export const ZERO_DATA_ENTRY_MAX_BYTES = 3 * 1024 * 1024;

export type ProductAccessState = "none" | "trial_running" | "trial_ended" | "paid";
/** resultsLeft: successful results a running trial may still read (a trial that used them all is refused by the layer with its own reason). */
export type ProductAccess = { state: ProductAccessState; trialEndsAt?: Date | null; resultsLeft?: number };
export type ProductAccessInput = { userId: number; product: string; now: Date };
/** The shared product layer's answer for one person and one product, read on the server each time. */
export type ProductAccessProvider = {
  get(input: ProductAccessInput): Promise<ProductAccess>;
  /** Starts the person's one trial (idempotent: an ended or running trial, or a paid product, comes back unchanged). */
  startTrial(input: ProductAccessInput): Promise<ProductAccess>;
};

let provider: ProductAccessProvider | null = null;
/** Called once by the shared product layer at start-up (and by tests). Null takes it out again. */
export function useProductAccessProvider(next: ProductAccessProvider | null) { provider = next; }

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN", message: string) => new TRPCError({ code, message });

/** The shared layer's answer for one person and one product, read on the server each time; refused while no layer is plugged in. D126-AUTO: the
 *  Autopilot preview (server/autopilotPreview.ts) reads the same seam — Autopilot is Zero Data Entry's automatic entry point, one product, one trial. */
export async function readProductAccess(userId: number, product: string, now: Date): Promise<ProductAccess> {
  if (!provider) throw refuse("FORBIDDEN", "PROJECT_OS_ZDE_TRIAL_UNAVAILABLE");
  const access = await provider.get({ userId, product, now });
  // a running trial past its end is an ended one, whatever the layer said
  if (access.state === "trial_running" && (!access.trialEndsAt || access.trialEndsAt.getTime() <= now.getTime())) return { state: "trial_ended" as const, trialEndsAt: access.trialEndsAt ?? null };
  return access;
}
/** Starts the person's one trial of the product (idempotent in the layer). Only after a first successful result on the person's own file. */
export async function startProductTrial(userId: number, product: string, now: Date): Promise<ProductAccess> {
  if (!provider) throw refuse("FORBIDDEN", "PROJECT_OS_ZDE_TRIAL_UNAVAILABLE");
  return provider.startTrial({ userId, product, now });
}

const accessOf = (userId: number, now: Date) => readProductAccess(userId, ZERO_DATA_ENTRY_PRODUCT, now);

function bytesOf(fileBase64: string) {
  const bytes = Buffer.from(fileBase64, "base64");
  if (!bytes.length) throw refuse("BAD_REQUEST", "PROJECT_OS_ZDE_FILE_EMPTY");
  if (bytes.length > ZERO_DATA_ENTRY_MAX_BYTES) throw refuse("BAD_REQUEST", "PROJECT_OS_ZDE_FILE_TOO_LARGE");
  return bytes;
}

/** What the screen shows and nothing more: no photos (only how many), no names from the approval block, no file. */
export function previewView(parsed: ParsedDailyReportDocument) {
  return {
    format: parsed.format, title: parsed.title,
    header: { projectName: parsed.header.projectName, reportNo: parsed.header.reportNo, date: parsed.header.date, dateText: parsed.header.dateText, day: parsed.header.day, weather: parsed.header.weather },
    found: parsed.found, missing: parsed.missing,
    manpower: parsed.manpower, equipment: parsed.equipment, work: parsed.work,
    inspections: parsed.inspections, materials: parsed.materials, constraints: parsed.constraints, tomorrow: parsed.tomorrow, hse: parsed.hse,
    photoCount: parsed.photos.length,
    checks: parsed.checks, errors: parsed.errors, warnings: parsed.warnings,
    // what the screen marks for a person to look at: each row a problem names, and every name when an Arabic PDF may have scrambled letters
    review: [...parsed.errors, ...parsed.warnings].filter(problem => problem.section && problem.row).map(problem => ({ section: problem.section!, row: problem.row! - 1, code: problem.code })),
    namesNeedReview: parsed.warnings.some(problem => problem.code === "PDF_ARABIC_TEXT"),
  };
}
export type ZeroDataEntryPreview = ReturnType<typeof previewView>;

const accessOut = (access: ProductAccess) => ({ state: access.state, trialEndsAt: access.trialEndsAt ? access.trialEndsAt.toISOString() : null, exportAllowed: access.state === "paid",
  ...(access.state === "trial_running" && typeof access.resultsLeft === "number" ? { resultsLeft: access.resultsLeft } : {}) });

type Reading =
  | { kind: "dailyReport"; parsed: ParsedDailyReportDocument }
  | { kind: "inspectionRequest" | "invoice" | "paymentClaim"; document: ReturnType<typeof readConstructionDocument> & { lines: ClaimLine[] } }
  | { kind: "unknown"; parsed: ParsedDailyReportDocument };

/** Which construction document the file is, then that kind's reading. A daily report goes to its own reader; a file that is none of the four is said so. */
async function readFile(bytes: Buffer, fileName: string): Promise<Reading> {
  let kind: DocumentKind = "unknown";
  try { kind = recogniseKind((await documentRows(bytes)).rows).kind; } catch { kind = "unknown"; }
  if (kind === "inspectionRequest" || kind === "invoice" || kind === "paymentClaim") {
    const rows = (await documentRows(bytes)).rows;
    const document = readConstructionDocument(rows, kind);
    if (kind !== "paymentClaim") return { kind, document: { ...document, lines: [] as ClaimLine[] } };
    // step 7: the claim's item lines, checked as read; the review against the bill of quantities is TASLEEM Money's (claimLines.ts)
    const { lines } = readClaimLines(rows);
    const check = linesCheck(lines, document.fields.find(field => field.key === "thisPeriod")?.number ?? null);
    // a line whose own arithmetic fails is a finding; a line we could not read keeps the verdict from «matches» (live check 2026-12-23)
    const lineChecks = lines.filter(line => line.review.includes("LINE_AMOUNT") || line.review.includes("LINE_TO_DATE"))
      .map(line => ({ code: line.review.includes("LINE_AMOUNT") ? "CLAIM_ITEM_AMOUNT" : "CLAIM_ITEM_TO_DATE", ok: false, item: line.code, detail: `${line.code}`, fields: [] as string[],
        ...(line.review.includes("LINE_AMOUNT") ? { computed: line.qty! * line.rate!, stated: line.amount! } : { computed: line.previousQty! + line.qty!, stated: line.toDateQty! }) }));
    const unreadLines = lines.some(line => line.review.includes("NO_QUANTITY") || line.review.includes("NO_RATE"));
    const unchecked = [...document.unchecked, ...(unreadLines ? [{ code: "CLAIM_ITEMS", reason: "MISSING_FIELDS" as const, missing: [], fields: [] }] : []), ...(lines.length && !check ? [{ code: "ARITHMETIC_VARIANCE", reason: "MISSING_FIELDS" as const, missing: ["thisPeriod"], fields: ["thisPeriod"] }] : [])];
    return { kind, document: { ...document, lines, unchecked, checks: [...document.checks, ...lineChecks, ...(check ? [{ ...check, fields: ["thisPeriod"] }] : [])], needsReview: document.needsReview + lines.filter(line => line.review.length).length } };
  }
  const parsed = await parseDailyReportDocument(bytes, fileName);
  // the daily report reader also knows a report whose title the recogniser did not (and gives the precise refusal: scanned, not a document)
  return parsed.errors.length === 0 ? { kind: "dailyReport", parsed } : { kind: kind === "dailyReport" ? "dailyReport" : "unknown", parsed } as Reading;
}
const succeeded = (reading: Reading) => "document" in reading ? reading.document.fields.some(field => field.value !== null) : reading.kind === "dailyReport" && reading.parsed.errors.length === 0;
const shown = (reading: Reading) => "document" in reading
  ? { kind: reading.kind, document: reading.document, preview: null }
  : { kind: reading.kind, document: null, preview: previewView(reading.parsed) };

/**
 * The document employee's reading, for the Autopilot agent (intake → filing → registers): one file read in memory, with no trial gate and nothing
 * written. `history` is what the caller already filed for the same project; the result names what this file repeats or contradicts. Field keys are
 * those of constructionDocument FIELDS (a daily report adds `date`).
 */
export async function readConstructionFile(bytes: Buffer, fileName: string, history: EarlierDocument[] = []) {
  const reading = await readFile(bytes, fileName);
  const out = shown(reading);
  const fields: Record<string, string | number | null> = "document" in reading
    ? Object.fromEntries(reading.document.fields.map(field => [field.key, field.number ?? field.value]))
    : { date: reading.parsed.header.date };
  return { ...out, read: succeeded(reading), fields, history: succeeded(reading) && reading.kind !== "unknown" ? checkAgainstHistory(reading.kind, fields, history) : [] };
}

/** zeroDataEntry.preview: the file read in memory and shown; writes nothing in DASHIO. The first successful result starts the person's trial. */
export async function previewZeroDataEntry(input: { userId: number; fileName: string; fileBase64: string; now?: Date }) {
  const now = input.now ?? new Date(Date.now());
  let access = await accessOf(input.userId, now);
  if (access.state === "trial_ended") throw refuse("FORBIDDEN", "PROJECT_OS_ZDE_TRIAL_ENDED");
  const reading = await readFile(bytesOf(input.fileBase64), input.fileName);
  // the timer starts at the person's first successful result, not at sign-up and not on a refused file
  // owner's decision 2026-12-22: the trial is a week, so each further successful result counts toward its ceiling of files (server/productTrials.ts
  // TRIAL_RESULT_LIMIT); the layer counts it in the same call that would start the trial, and refuses the result past the ceiling
  if ((access.state === "none" || access.state === "trial_running") && succeeded(reading)) access = await provider!.startTrial({ userId: input.userId, product: ZERO_DATA_ENTRY_PRODUCT, now });
  return { access: accessOut(access), ...shown(reading) };
}

/** zeroDataEntry.access: the person's state, for the screen's timer and its locked buttons. */
export async function zeroDataEntryAccess(input: { userId: number; now?: Date }) {
  // the screen asks first: while no product layer is plugged in it hears «unavailable» as an answer, not as a refused request
  if (!provider) return { state: "unavailable" as const, trialEndsAt: null, exportAllowed: false };
  try {
    return accessOut(await accessOf(input.userId, input.now ?? new Date(Date.now())));
  } catch (error) {
    // the shared layer refuses a person it cannot give a trial to yet (no approved identity, or the trial used from another account): the screen
    // hears the reason in the person's language as an answer, so the page loads without a refused request and says what to do next
    const code = error instanceof TRPCError ? error.message : "";
    if (/^PROJECT_OS_TRIAL_/.test(code)) return { state: "blocked" as const, reason: code, messages: getProjectError(code).messages, trialEndsAt: null, exportAllowed: false };
    throw error;
  }
}

/** zeroDataEntry.export: the same file again, as Excel, once the product is paid (verified by the shared layer on the server). Nothing is kept. */
// The workbook in the person's language (Arabic sheets read right to left); Urdu readers get the English workbook, whose terms they use on site.
const BOOK = {
  en: { rtl: false, Header: "Header", Manpower: "Manpower", Equipment: "Equipment", Work: "Work", Checks: "Checks", Fields: "Fields",
    field: "field", value: "value", company: "company", direct: "direct", indirect: "indirect", total: "total", name: "name", capacity: "capacity", quantity: "quantity",
    area: "area", activity: "activity", unit: "unit", planned: "planned", actual: "actual", variance: "variance", cumulative: "cumulative", remarks: "remarks",
    section: "section", code: "code", detail: "detail", document: "document", number: "number", confidence: "confidence", review: "review", result: "result", ok: "ok", differs: "differs",
    Lines: "Lines", item: "item", description: "description", location: "location", boqQty: "contract qty", previousQty: "previous qty", thisQty: "this period qty", toDateQty: "to date qty", rate: "rate", amount: "amount",
    levels: { high: "high", medium: "medium", low: "low" } as Record<string, string> },
  ar: { rtl: true, Header: "الترويسة", Manpower: "العمالة", Equipment: "المعدات", Work: "الأعمال", Checks: "الفحوص", Fields: "الحقول",
    field: "الحقل", value: "القيمة", company: "الشركة", direct: "مباشر", indirect: "غير مباشر", total: "الإجمالي", name: "الاسم", capacity: "السعة", quantity: "العدد",
    area: "المنطقة", activity: "النشاط", unit: "الوحدة", planned: "المخطط", actual: "الفعلي", variance: "الفرق", cumulative: "التراكمي", remarks: "ملاحظات",
    section: "القسم", code: "الرمز", detail: "التفصيل", document: "المستند", number: "الرقم", confidence: "الثقة", review: "للمراجعة", result: "النتيجة", ok: "مطابق", differs: "مختلف",
    Lines: "الأسطر", item: "البند", description: "الوصف", location: "الموقع", boqQty: "كمية العقد", previousQty: "الكمية السابقة", thisQty: "الكمية الحالية", toDateQty: "الكمية حتى تاريخه", rate: "سعر الوحدة", amount: "المبلغ",
    levels: { high: "عالية", medium: "متوسطة", low: "منخفضة" } as Record<string, string> },
};
export async function exportZeroDataEntry(input: { userId: number; fileName: string; fileBase64: string; language?: "ar" | "en" | "ur"; template?: "money"; now?: Date }) {
  const access = await accessOf(input.userId, input.now ?? new Date(Date.now()));
  if (access.state !== "paid") throw refuse("FORBIDDEN", "PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT");
  const reading = await readFile(bytesOf(input.fileBase64), input.fileName);
  if (!succeeded(reading)) throw refuse("BAD_REQUEST", `PROJECT_OS_ZDE_FILE_NOT_READ:${"parsed" in reading ? reading.parsed.errors[0]?.code ?? "NOT_RECOGNISED" : "NOT_RECOGNISED"}`);
  const base = input.fileName.replace(/\.[^.]+$/, "") || "report";
  if (input.template === "money") {
    // a payment claim, as TASLEEM Money's own import template (its sheets and headings), for Money's review against the bill of quantities
    if (!("document" in reading) || reading.kind !== "paymentClaim" || !reading.document.lines.length) throw refuse("BAD_REQUEST", "PROJECT_OS_ZDE_NO_CLAIM_LINES");
    const field = (name: string) => reading.document.fields.find(item => item.key === name);
    const bytes = await moneyTemplateWorkbook({ claimNo: field("claimNo")?.value ?? null, period: field("period")?.value ?? null, retentionPct: field("retentionPct")?.number ?? null, thisPeriod: field("thisPeriod")?.number ?? null, lines: reading.document.lines });
    return { fileName: `${base}-tasleem-money.xlsx`, fileBase64: bytes.toString("base64") };
  }
  const w = input.language === "ar" ? BOOK.ar : BOOK.en;
  const book = new ExcelJS.Workbook();
  const sheet = (name: string, columns: string[], rows: unknown[][]) => { const ws = book.addWorksheet(name, { views: [{ rightToLeft: w.rtl }] }); ws.addRow(columns).font = { bold: true }; for (const row of rows) ws.addRow(row); };
  if ("parsed" in reading) {
    const parsed = reading.parsed;
    sheet(w.Header, [w.field, w.value], Object.entries(previewView(parsed).header).map(([key, value]) => [key, value]));
    sheet(w.Manpower, [w.company, w.direct, w.indirect, w.total], parsed.manpower.map(row => [row.company, row.direct, row.indirect, row.total]));
    sheet(w.Equipment, [w.name, w.capacity, w.quantity], parsed.equipment.map(row => [row.name, row.capacity, row.quantity]));
    sheet(w.Work, [w.area, w.activity, w.unit, w.planned, w.actual, w.variance, w.cumulative, w.remarks], parsed.work.map(row => [row.area, row.activity, row.unit, row.planned, row.actual, row.variance, row.cumulative, row.remarks]));
    sheet(w.Checks, [w.section, w.code, w.detail], [...parsed.errors, ...parsed.warnings].map(problem => [problem.section ?? "", problem.code, problem.detail ?? ""]));
  } else {
    sheet(w.Fields, [w.document, w.field, w.value, w.number, w.confidence, w.review], reading.document.fields.map(field => [reading.kind, field.key, field.value, field.number, w.levels[field.confidence] ?? field.confidence, field.review.join(" ")]));
    sheet(w.Checks, [w.code, w.result, w.detail], reading.document.checks.map(check => [check.code, check.ok ? w.ok : w.differs, check.detail]));
    if (reading.document.lines.length) sheet(w.Lines, [w.item, w.description, w.unit, w.location, w.boqQty, w.previousQty, w.thisQty, w.toDateQty, w.rate, w.amount, w.review], reading.document.lines.map(line => [line.code, line.description, line.unit, line.location, line.boqQty, line.previousQty, line.qty, line.toDateQty, line.rate, line.amount, line.review.join(" ")]));
  }
  const buffer = Buffer.from(await book.xlsx.writeBuffer());
  return { fileName: `${base}.xlsx`, fileBase64: buffer.toString("base64") };
}
