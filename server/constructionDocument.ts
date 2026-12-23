// D126-ZERO (owner's approval 2026-12-21): Zero Data Entry knows construction documents, not just tables. From a Word or PDF file it says which kind of
// document it is — a site daily report, an inspection request (WIR), a tax invoice or a payment claim (مستخلص) — reads that kind's fields by their names,
// and gives each field a confidence: high (its label as written and a value of the right kind that passes the checks), medium (found, but the label only
// matched letter by letter, as an Arabic PDF can scramble it, or a check involving it fails) or low (not found, or a value of the wrong kind). Every
// medium or low field is marked for review with its reason. The daily report keeps its own reader (dailyReportDocument.ts); this file covers the others.
// Nothing is stored: the person's corrections stay on their screen.
import { normalizeName } from "../shared/manpowerSheet";
import { documentDate, quantityOf } from "./dailyReportDocument";

export type DocumentKind = "dailyReport" | "inspectionRequest" | "invoice" | "paymentClaim" | "unknown";
export type FieldType = "text" | "number" | "date" | "percent" | "vatNumber";
export type Confidence = "high" | "medium" | "low";
export type ReviewReason = "MISSING" | "LABEL_LOOSE" | "NOT_A_NUMBER" | "NOT_A_DATE" | "BAD_VAT_NUMBER" | "CHECK_FAILED" | "VAT_NUMBER_UNSURE";
export type DocumentField = { key: string; value: string | null; number: number | null; confidence: Confidence; review: ReviewReason[] };
/** computed and stated, where a check compares two figures, let the screen say it in words («the sum is 2,750 and the invoice says 2,760»). */
export type DocumentCheck = { code: string; ok: boolean; detail: string; fields: string[]; computed?: number; stated?: number };

type FieldDef = { key: string; type: FieldType; labels: string[]; required?: boolean };

const key = (text: string) => normalizeName(text);
/** The letters of each word in order: «اإلجمالي» and «الإجمالي» compare equal (the letter pairs an Arabic PDF swaps). Labels only, never values. */
const loose = (text: string) => key(text).split(" ").map(word => Array.from(word).sort().join("")).join(" ");
/** All the label's letters, spaces dropped: a PDF writer that lays Arabic out without its word spaces («الفاتورةرقم» for «رقم الفاتورة»). Labels only. */
const bag = (text: string) => Array.from(key(text).replace(/\s+/g, "")).sort().join("");

// ---------------------------------------------------------------------------------------------------------------------------------- recognising the kind
// [what the text contains (normalised), weight]: a title word weighs 3, a supporting word 1. The kind with the most wins if it reaches 3 and leads by 2.
const SIGNALS: Record<Exclude<DocumentKind, "unknown">, Array<[string, number]>> = {
  dailyReport: [["daily report", 3], ["daily progress report", 3], ["daily site report", 3], ["تقرير يومي", 3], ["التقرير اليومي", 3], ["تقرير الموقع اليومي", 3], ["تقرير الإنجاز اليومي", 3], ["manpower", 1], ["القوى العاملة", 1], ["equipment", 1], ["المعدات", 1], ["tomorrow", 1]],
  inspectionRequest: [["inspection request", 3], ["work inspection", 3], ["wir", 2], ["طلب فحص", 3], ["طلب استلام أعمال", 3], ["طلب معاينة", 3], ["inspection date", 1], ["موعد الفحص", 1], ["تاريخ الفحص", 1], ["consultant", 1], ["الاستشاري", 1]],
  invoice: [["tax invoice", 3], ["invoice", 2], ["فاتورة ضريبية", 3], ["فاتورة", 2], ["vat number", 1], ["الرقم الضريبي", 1], ["subtotal", 1], ["قبل الضريبة", 1]],
  paymentClaim: [["payment certificate", 3], ["interim payment", 3], ["progress payment", 3], ["payment application", 3], ["مستخلص", 3], ["retention", 1], ["المحتجزات", 1], ["previous", 1], ["السابق", 1], ["حتى تاريخه", 1]],
};

export function recogniseKind(rows: string[][]): { kind: DocumentKind; scores: Record<string, number> } {
  const joined = (part: string[][], f: (s: string) => string) => ` ${part.map(row => row.map(f).join(" ")).join(" ")} `;
  const text = joined(rows, key); const looseText = joined(rows, loose);
  // the title: what the first three rows say counts again (a daily report has an inspections section, an invoice can mention a claim)
  const head = joined(rows.slice(0, 3), key); const looseHead = joined(rows.slice(0, 3), loose);
  const has = (word: string, inKey: string, inLoose: string) => inKey.includes(` ${key(word)} `) || inLoose.includes(` ${loose(word)} `);
  const scores: Record<string, number> = {};
  for (const [kind, signals] of Object.entries(SIGNALS)) {
    scores[kind] = signals.reduce((sum, [word, weight]) => sum + (has(word, text, looseText) ? weight : 0) + (weight >= 3 && has(word, head, looseHead) ? weight : 0), 0);
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [best, second] = ranked;
  return { kind: best[1] >= 3 && best[1] - (second?.[1] ?? 0) >= 2 ? (best[0] as DocumentKind) : "unknown", scores };
}

// ---------------------------------------------------------------------------------------------------------------------------------- each kind's fields
export const FIELDS: Record<"inspectionRequest" | "invoice" | "paymentClaim", FieldDef[]> = {
  inspectionRequest: [
    { key: "requestNo", type: "text", required: true, labels: ["wir no", "wir number", "inspection request no", "request no", "ref no", "رقم الطلب", "رقم طلب الفحص", "رقم المرجع"] },
    { key: "date", type: "date", required: true, labels: ["date", "submission date", "request date", "التاريخ", "تاريخ الطلب", "تاريخ التقديم"] },
    { key: "project", type: "text", labels: ["project", "المشروع", "اسم المشروع"] },
    { key: "contractor", type: "text", labels: ["contractor", "المقاول"] },
    { key: "location", type: "text", required: true, labels: ["location", "area", "zone", "الموقع", "المنطقة", "الموقع والمنطقة"] },
    { key: "activity", type: "text", required: true, labels: ["activity", "work description", "description of work", "description", "البند", "وصف الأعمال", "النشاط", "الأعمال المطلوب فحصها"] },
    { key: "inspectionDate", type: "date", labels: ["inspection date", "proposed inspection date", "تاريخ الفحص", "موعد الفحص"] },
    { key: "result", type: "text", labels: ["result", "inspection result", "status", "النتيجة", "نتيجة الفحص", "الحالة"] },
  ],
  invoice: [
    { key: "invoiceNo", type: "text", required: true, labels: ["invoice no", "invoice number", "رقم الفاتورة"] },
    { key: "date", type: "date", required: true, labels: ["invoice date", "date", "issue date", "تاريخ الفاتورة", "التاريخ", "تاريخ الإصدار"] },
    { key: "seller", type: "text", required: true, labels: ["seller", "supplier", "vendor", "البائع", "المورد"] },
    { key: "vatNumber", type: "vatNumber", required: true, labels: ["vat number", "vat no", "vat registration number", "vat registration no", "vat reg no", "seller vat number", "supplier vat number", "tax number", "tax registration number", "trn", "trn no", "الرقم الضريبي", "الرقم الضريبي للبائع", "الرقم الضريبي للمورد", "رقم التسجيل الضريبي", "رقم تسجيل ضريبة القيمة المضافة", "الرقم الضريبي للمنشأة"] },
    { key: "subtotal", type: "number", required: true, labels: ["subtotal", "amount before vat", "total before vat", "total excluding vat", "المجموع قبل الضريبة", "الإجمالي قبل الضريبة", "المبلغ قبل الضريبة"] },
    { key: "vat", type: "number", required: true, labels: ["vat", "vat amount", "vat 15", "ضريبة القيمة المضافة", "ضريبة القيمة المضافة 15", "الضريبة", "مبلغ الضريبة"] },
    { key: "total", type: "number", required: true, labels: ["total", "total amount", "grand total", "total including vat", "الإجمالي", "الإجمالي شامل الضريبة", "المبلغ الإجمالي"] },
  ],
  paymentClaim: [
    { key: "claimNo", type: "text", required: true, labels: ["payment certificate no", "interim payment no", "claim no", "application no", "رقم المستخلص", "مستخلص رقم"] },
    { key: "period", type: "date", labels: ["period ending", "period", "valuation date", "الفترة", "حتى تاريخ", "نهاية الفترة"] },
    { key: "contractValue", type: "number", labels: ["contract value", "contract sum", "قيمة العقد"] },
    { key: "toDate", type: "number", required: true, labels: ["work done to date", "gross value to date", "total to date", "cumulative", "الأعمال المنفذة حتى تاريخه", "الإجمالي حتى تاريخه", "الأعمال المنجزة حتى تاريخه"] },
    { key: "previous", type: "number", required: true, labels: ["previous", "previously certified", "less previous", "السابق", "المستخلصات السابقة", "المصروف سابقًا"] },
    { key: "thisPeriod", type: "number", required: true, labels: ["this period", "this certificate", "current", "الحالي", "هذا المستخلص", "قيمة المستخلص الحالي"] },
    { key: "retentionPct", type: "percent", labels: ["retention percentage", "retention rate", "retention", "نسبة المحتجزات", "نسبة الضمان"] },
    { key: "retention", type: "number", labels: ["retention amount", "less retention", "المحتجزات", "مبلغ المحتجزات", "محتجز الضمان"] },
    { key: "net", type: "number", required: true, labels: ["net amount", "net payable", "amount due", "الصافي", "صافي المستحق", "المبلغ المستحق"] },
  ],
};

/** The label part of a cell («Invoice No.:», «(رقم الفاتورة)»), normalised. */
const labelOf = (cell: string) => key(cell.replace(/[:：]\s*$/, ""));

type Hit = { value: string; loose: boolean; unsure?: boolean };
/** The value written beside a field's label: in the same cell after a colon, or in the next filled cell of the row. The exact label wins over a loose one. */
function findValue(rows: string[][], def: FieldDef): Hit | null {
  const labels = def.labels.map(key);
  const looseLabels = def.labels.map(loose);
  const bags = def.labels.filter(label => key(label).includes(" ")).map(bag);
  // longest first, so «الإجمالي شامل الضريبة» wins over «الإجمالي» when a label and its value share one cell with no colon («البائع مكتب المثال»)
  const prefixes = [...labels].sort((a, b) => b.length - a.length);
  let looseHit: Hit | null = null;
  let sharedHit: Hit | null = null;
  for (const row of rows) {
    for (let i = 0; i < row.length; i++) {
      const cell = row[i];
      const colon = /^([^:：]{2,60})[:：]\s*(.+)$/.exec(cell);
      const candidates: Array<{ label: string; value: string | null }> = colon ? [{ label: colon[1], value: colon[2].trim() }] : [];
      candidates.push({ label: cell, value: row.slice(i + 1).find(next => next.trim())?.trim() ?? null });
      for (const candidate of candidates) {
        if (!candidate.value) continue;
        const label = labelOf(candidate.label);
        if (labels.includes(label)) return { value: candidate.value, loose: false };
        if (!looseHit && looseLabels.includes(loose(candidate.label.replace(/[:：]\s*$/, "")))) looseHit = { value: candidate.value, loose: true };
        if (!looseHit && bags.includes(bag(candidate.label.replace(/[:：]\s*$/, "")))) looseHit = { value: candidate.value, loose: true };
      }
      if (!sharedHit && !colon) {
        const whole = key(cell);
        const prefix = prefixes.find(label => whole.startsWith(`${label} `));
        // the cell's own text after the label, as written (key() only to find where the label ends)
        if (prefix) { const words = prefix.split(" ").length; const value = cell.trim().split(/\s+/).slice(words).join(" "); if (value) sharedHit = { value, loose: true }; }
      }
    }
  }
  return looseHit ?? sharedHit;
}

const VAT_NUMBER = /^3\d{13}3$/;
const TAX_WORD = /ضريب|vat|trn|tax/i;
const BUYER_WORD = /المشتري|العميل|buyer|customer|bill to/i;
/** Never say a VAT number is missing when the document holds one: a 15-digit number from 3 to 3 in a row that names a tax, the seller's before the
 *  buyer's (a label of its own words that no list above holds, «الرقم الضريبي للبائع» before 2026-12-23). Read as loose, so it is self-checked below. */
const vatNumbersIn = (rows: string[][]) => new Set(rows.map(row => row.join(" ")).filter(line => TAX_WORD.test(line))
  .flatMap(line => line.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).match(/(?<!\d)3[\d\s-]{13,20}3(?!\d)/g) ?? [])
  .map(m => m.replace(/[\s-]/g, "")).filter(m => VAT_NUMBER.test(m)));
function vatNumberNearTaxWord(rows: string[][]): Hit | null {
  let buyer: Hit | null = null;
  for (const row of rows) {
    const line = row.join(" ");
    if (!TAX_WORD.test(line)) continue;
    const digits = line.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).match(/(?<!\d)3[\d\s-]{13,20}3(?!\d)/g)?.map(m => m.replace(/[\s-]/g, "")).find(m => VAT_NUMBER.test(m));
    if (!digits) continue;
    if (!BUYER_WORD.test(line)) return { value: digits, loose: true, unsure: true };
    buyer ??= { value: digits, loose: true, unsure: true };
  }
  return buyer;
}
function readField(def: FieldDef, hit: Hit | null): DocumentField {
  if (!hit) return { key: def.key, value: null, number: null, confidence: "low", review: ["MISSING"] };
  const review: ReviewReason[] = hit.loose ? ["LABEL_LOOSE"] : [];
  // a VAT number taken beside a tax word with no label of its own, or one of two in the document: a question, not a reading (the buyer's in the seller's place is worse)
  if (hit.unsure) review.push("VAT_NUMBER_UNSURE");
  let number: number | null = null;
  if (def.type === "number" || def.type === "percent") {
    const q = quantityOf(hit.value.replace(/^(sar|sr|ر\.?س\.?|ريال)\s*/i, ""));
    if (q) number = q.value; else review.push("NOT_A_NUMBER");
  }
  if (def.type === "date" && !documentDate(hit.value)) review.push("NOT_A_DATE");
  if (def.type === "vatNumber" && !VAT_NUMBER.test(hit.value.replace(/[\s-]/g, "").replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)))) review.push("BAD_VAT_NUMBER");
  const wrongKind = review.some(reason => reason === "NOT_A_NUMBER" || reason === "NOT_A_DATE");
  return { key: def.key, value: hit.value, number, confidence: wrongKind ? "low" : review.length ? "medium" : "high", review };
}

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.0005);
const money = (n: number) => String(Math.round(n * 100) / 100);

/** The document's own arithmetic, each check naming the fields it rests on. */
function checksOf(kind: DocumentKind, f: Record<string, DocumentField>): DocumentCheck[] {
  const n = (k: string) => f[k]?.number ?? null;
  const checks: DocumentCheck[] = [];
  if (kind === "invoice") {
    const [sub, vat, total] = [n("subtotal"), n("vat"), n("total")];
    if (sub !== null && vat !== null && total !== null) checks.push({ code: "INVOICE_TOTAL", ok: near(sub + vat, total), detail: `${money(sub)} + ${money(vat)} = ${money(sub + vat)} / ${money(total)}`, fields: ["subtotal", "vat", "total"], computed: sub + vat, stated: total });
    if (sub !== null && vat !== null) checks.push({ code: "VAT_15", ok: near(sub * 0.15, vat), detail: `15% × ${money(sub)} = ${money(sub * 0.15)} / ${money(vat)}`, fields: ["subtotal", "vat"], computed: sub * 0.15, stated: vat });
  }
  if (kind === "paymentClaim") {
    const [toDate, previous, current, pct, retention, net] = [n("toDate"), n("previous"), n("thisPeriod"), n("retentionPct"), n("retention"), n("net")];
    if (toDate !== null && previous !== null && current !== null) checks.push({ code: "CLAIM_THIS_PERIOD", ok: near(toDate - previous, current), detail: `${money(toDate)} − ${money(previous)} = ${money(toDate - previous)} / ${money(current)}`, fields: ["toDate", "previous", "thisPeriod"], computed: toDate - previous, stated: current });
    if (pct !== null && retention !== null && current !== null) checks.push({ code: "CLAIM_RETENTION", ok: near(current * pct / 100, retention), detail: `${money(pct)}% × ${money(current)} = ${money(current * pct / 100)} / ${money(retention)}`, fields: ["retentionPct", "thisPeriod", "retention"], computed: current * pct / 100, stated: retention });
    if (current !== null && net !== null) checks.push({ code: "CLAIM_NET", ok: near(current - (retention ?? 0), net), detail: `${money(current)} − ${money(retention ?? 0)} = ${money(current - (retention ?? 0))} / ${money(net)}`, fields: ["thisPeriod", "retention", "net"], computed: current - (retention ?? 0), stated: net });
    if (toDate !== null && n("contractValue") !== null && toDate > n("contractValue")!) checks.push({ code: "CLAIM_OVER_CONTRACT", ok: false, detail: `${money(toDate)} > ${money(n("contractValue")!)}`, fields: ["toDate", "contractValue"] });
  }
  return checks;
}

/** A recognised document other than the daily report: its kind, every field with its confidence, and its own checks. A failed check lowers its fields to medium. */
export function readConstructionDocument(rows: string[][], kind: "inspectionRequest" | "invoice" | "paymentClaim") {
  const several = vatNumbersIn(rows).size > 1;
  const fields = FIELDS[kind].map(def => {
    if (def.type !== "vatNumber") return readField(def, findValue(rows, def));
    const hit = findValue(rows, def) ?? vatNumberNearTaxWord(rows);
    return readField(def, hit && several ? { ...hit, unsure: true } : hit);
  });
  const byKey = Object.fromEntries(fields.map(field => [field.key, field]));
  const checks = checksOf(kind, byKey);
  // A failed check marks only the fields it does not share with a passing one: 15% of 1,200 is 180, so when 1,200 + 180 ≠ 1,400 the total is the one
  // to doubt, not the amount and the VAT (filming on the live tool, 2026-12-23). When every field of the failed check is confirmed elsewhere, all are marked.
  const passing = new Set(checks.filter(check => check.ok).flatMap(check => check.fields));
  for (const check of checks) if (!check.ok) for (const k of (check.fields.some(f => !passing.has(f)) ? check.fields.filter(f => !passing.has(f)) : check.fields)) {
    const field = byKey[k];
    if (field && field.value !== null && !field.review.includes("CHECK_FAILED")) { field.review.push("CHECK_FAILED"); if (field.confidence === "high") field.confidence = "medium"; }
  }
  // A loose label (an Arabic PDF can store a label's letters out of order) is no reason to doubt a value that the document's own arithmetic confirms:
  // flagging a right total for its label read as our error (accountant buyer check 2026-12-23). It stays flagged only where no passing check holds it.
  // A date that reads as a date and a VAT number of 15 digits from 3 to 3 confirm themselves; a figure needs a passing check; text always stays flagged.
  const confirmed = new Set(checks.filter(check => check.ok).flatMap(check => check.fields));
  const doubted = new Set(checks.filter(check => !check.ok).flatMap(check => check.fields));
  const types = Object.fromEntries(FIELDS[kind].map(def => [def.key, def.type]));
  const selfChecked = (field: DocumentField) => (types[field.key] === "date" && !field.review.includes("NOT_A_DATE")) || (types[field.key] === "vatNumber" && !field.review.includes("BAD_VAT_NUMBER"));
  for (const field of fields) if (field.review.includes("LABEL_LOOSE") && (confirmed.has(field.key) || selfChecked(field)) && !doubted.has(field.key)) {
    field.review = field.review.filter(reason => reason !== "LABEL_LOOSE");
    if (!field.review.length) field.confidence = "high";
  }
  const required = new Set(FIELDS[kind].filter(def => def.required).map(def => def.key));
  return { kind, fields: fields.map(field => ({ ...field, required: required.has(field.key) })), checks, needsReview: fields.filter(field => field.review.length).length };
}

// ---------------------------------------------------------------------------------------------------------------------------------- against earlier documents
// The document employee's second look (owner's target 2026-12-21): a document is checked against the project's earlier documents, which the caller
// passes (the Autopilot registers or a person's own list). Nothing is stored here. Each finding names the earlier document it rests on.
export type EarlierDocument = { kind: DocumentKind; ref?: string; fields: Record<string, string | number | null> };
export type HistoryFinding = { code: "DUPLICATE_INVOICE" | "DUPLICATE_REQUEST_NO" | "CLAIM_PREVIOUS_DIFFERS" | "CLAIM_NUMBER_GAP" | "CLAIM_CONTRACT_VALUE_CHANGED" | "DUPLICATE_REPORT_DATE"; detail: string; earlier: string | null; fields: string[] };

const same = (a: unknown, b: unknown) => a !== null && a !== undefined && b !== null && b !== undefined && key(String(a)) === key(String(b)) && key(String(a)) !== "";
const numberIn = (value: unknown) => (typeof value === "number" ? value : typeof value === "string" ? quantityOf(value)?.value ?? null : null);

/** What the new document says that the earlier ones contradict or repeat. `fields` is the new document's fields by key (value or number). */
export function checkAgainstHistory(kind: DocumentKind, fields: Record<string, string | number | null>, history: EarlierDocument[]): HistoryFinding[] {
  const earlier = history.filter(doc => doc.kind === kind);
  const findings: HistoryFinding[] = [];
  const refOf = (doc: EarlierDocument) => doc.ref ?? null;
  if (kind === "invoice") {
    const twin = earlier.find(doc => same(doc.fields.invoiceNo, fields.invoiceNo) && (same(doc.fields.seller, fields.seller) || same(doc.fields.vatNumber, fields.vatNumber)));
    if (twin) findings.push({ code: "DUPLICATE_INVOICE", detail: `${fields.invoiceNo}`, earlier: refOf(twin), fields: ["invoiceNo", "seller"] });
  }
  if (kind === "inspectionRequest") {
    const twin = earlier.find(doc => same(doc.fields.requestNo, fields.requestNo));
    if (twin) findings.push({ code: "DUPLICATE_REQUEST_NO", detail: `${fields.requestNo}`, earlier: refOf(twin), fields: ["requestNo"] });
  }
  if (kind === "dailyReport") {
    const twin = earlier.find(doc => same(doc.fields.date, fields.date));
    if (twin) findings.push({ code: "DUPLICATE_REPORT_DATE", detail: `${fields.date}`, earlier: refOf(twin), fields: ["date"] });
  }
  if (kind === "paymentClaim") {
    const number = numberIn(fields.claimNo);
    // the claim just before this one: the highest number below it (or, without numbers, the last one given)
    const numbered = earlier.map(doc => ({ doc, n: numberIn(doc.fields.claimNo) })).filter(item => item.n !== null && (number === null || item.n! < number)).sort((a, b) => b.n! - a.n!);
    const last = numbered[0]?.doc ?? (number === null ? earlier[earlier.length - 1] : undefined);
    if (last) {
      const lastToDate = numberIn(last.fields.toDate); const previous = numberIn(fields.previous);
      if (lastToDate !== null && previous !== null && Math.abs(lastToDate - previous) > 0.01) findings.push({ code: "CLAIM_PREVIOUS_DIFFERS", detail: `${previous} / ${lastToDate}`, earlier: refOf(last), fields: ["previous"] });
      const lastNo = numberIn(last.fields.claimNo);
      if (number !== null && lastNo !== null && number !== lastNo + 1) findings.push({ code: "CLAIM_NUMBER_GAP", detail: `${lastNo} → ${number}`, earlier: refOf(last), fields: ["claimNo"] });
      const lastValue = numberIn(last.fields.contractValue); const value = numberIn(fields.contractValue);
      if (lastValue !== null && value !== null && Math.abs(lastValue - value) > 0.01) findings.push({ code: "CLAIM_CONTRACT_VALUE_CHANGED", detail: `${lastValue} → ${value}`, earlier: refOf(last), fields: ["contractValue"] });
    }
  }
  return findings;
}
