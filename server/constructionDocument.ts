// D126-ZERO (owner's approval 2026-12-21): Zero Data Entry knows construction documents, not just tables. From a Word or PDF file it says which kind of
// document it is — a site daily report, an inspection request (WIR), a tax invoice or a payment claim (مستخلص) — reads that kind's fields by their names,
// and gives each field a confidence: high (its label as written and a value of the right kind that passes the checks), medium (found, but the label only
// matched letter by letter, as an Arabic PDF can scramble it, or a check involving it fails) or low (not found, or a value of the wrong kind). Every
// medium or low field is marked for review with its reason. The daily report keeps its own reader (dailyReportDocument.ts); this file covers the others.
// Nothing is stored: the person's corrections stay on their screen.
import { normalizeName } from "../shared/manpowerSheet";
import { documentDate, quantityOf } from "./dailyReportDocument";
import { documentChecks, type DocumentCheck } from "../shared/documentChecks";
import { moneyOf, percentOf } from "../shared/moneyText";
import { readClaimSummary } from "./claimSummary";
import { readInvoiceLines } from "./invoiceLines";

export type DocumentKind = "dailyReport" | "inspectionRequest" | "invoice" | "paymentClaim" | "unknown";
export type FieldType = "text" | "number" | "date" | "percent" | "vatNumber";
export type Confidence = "high" | "medium" | "low";
export type ReviewReason = "MISSING" | "LABEL_LOOSE" | "NOT_A_NUMBER" | "NOT_A_DATE" | "BAD_VAT_NUMBER" | "CHECK_FAILED" | "VAT_NUMBER_UNSURE" | "UNREADABLE";
/** source: where the value was read, the row's number in reading order and its printed text, so the screen can show it in place (V7.0 audit trail). */
export type DocumentField = { key: string; value: string | null; number: number | null; confidence: Confidence; review: ReviewReason[]; labelFound?: boolean; source?: { row: number; text: string } | null };
export type { DocumentCheck, UncheckedCheck } from "../shared/documentChecks";

/** accept: a value this field can hold (a percent field takes «10%», not «25,000»; a money field never takes a VAT number). */
type FieldDef = { key: string; type: FieldType; labels: string[]; required?: boolean; accept?: (value: string) => boolean };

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
  paymentClaim: [["payment certificate", 3], ["interim payment", 3], ["progress payment", 3], ["payment application", 3], ["payment claim", 3], ["progress claim", 3], ["interim claim", 3], ["interim payment certificate", 3], ["مستخلص", 3], ["شهادة دفع", 3], ["to date", 1], ["this period", 1], ["net due", 1], ["هذه الفترة", 1], ["retention", 1], ["المحتجزات", 1], ["previous", 1], ["السابق", 1], ["حتى تاريخه", 1]],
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
const digitsIn = (value: string) => value.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
/** A sum of money: never a run of 10 or more digits with no thousands mark (a VAT or registration number beside «VAT #»), never a percent. */
const isMoney = (value: string) => !/%/.test(value) && !/(?<![\d.,])\d{10,}(?![\d.,])/.test(value.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)));
const isPercent = (value: string) => /%|٪/.test(value) || /^\s*\d{1,2}(\.\d+)?\s*$/.test(value);
const isVatNumberLike = (value: string) => digitsIn(value).length >= 6;
export const FIELDS: Record<"inspectionRequest" | "invoice" | "paymentClaim", FieldDef[]> = {
  inspectionRequest: [
    { key: "requestNo", type: "text", required: true, labels: ["wir no", "wir number", "inspection request no", "request no", "ref no", "رقم الطلب", "رقم طلب الفحص", "رقم المرجع"] },
    { key: "date", type: "date", required: true, labels: ["date", "submission date", "request date", "التاريخ", "تاريخ الطلب", "تاريخ التقديم"] },
    { key: "project", type: "text", labels: ["project", "المشروع", "اسم المشروع"] },
    { key: "contractor", type: "text", labels: ["contractor", "المقاول"] },
    { key: "location", type: "text", required: true, labels: ["location", "area", "zone", "الموقع", "المنطقة", "الموقع والمنطقة"] },
    { key: "activity", type: "text", required: true, labels: ["العمل المطلوب فحصه", "الأعمال المطلوب فحصها", "work to be inspected", "activity", "work description", "description of work", "description", "البند", "وصف الأعمال", "النشاط", "الأعمال المطلوب فحصها"] },
    { key: "inspectionDate", type: "date", labels: ["inspection date", "proposed inspection date", "تاريخ الفحص", "موعد الفحص"] },
    { key: "result", type: "text", labels: ["result", "inspection result", "status", "النتيجة", "نتيجة الفحص", "الحالة"] },
  ],
  invoice: [
    { key: "invoiceNo", type: "text", required: true, labels: ["invoice no", "invoice number", "inv no", "رقم الفاتورة"] },
    { key: "date", type: "date", required: true, labels: ["invoice date", "date", "issue date", "date of issue", "تاريخ الفاتورة", "التاريخ", "تاريخ الإصدار"] },
    { key: "seller", type: "text", required: true, labels: ["seller", "supplier", "vendor", "البائع", "المورد"] },
    { key: "vatNumber", type: "vatNumber", required: true, accept: isVatNumberLike, labels: ["vat number", "vat no", "vat id", "vat reg", "vat registration", "vat registration number", "vat registration no", "vat reg no", "seller vat number", "seller vat no", "supplier vat number", "supplier vat no", "tax number", "tax id", "tax registration number", "tax registration no", "trn", "trn no", "الرقم الضريبي", "الرقم الضريبي للبائع", "الرقم الضريبي للمورد", "رقم التسجيل الضريبي", "رقم تسجيل ضريبة القيمة المضافة", "الرقم الضريبي للمنشأة"] },
    { key: "subtotal", type: "number", required: true, accept: isMoney, labels: ["subtotal", "sub total", "amount before vat", "total before vat", "total excluding vat", "total excl vat", "total exc vat", "taxable amount", "total taxable amount", "net amount", "amount excluding vat", "المجموع قبل الضريبة", "الإجمالي قبل الضريبة", "المبلغ قبل الضريبة", "الإجمالي غير شامل الضريبة", "المبلغ الخاضع للضريبة"] },
    { key: "vat", type: "number", required: true, accept: isMoney, labels: ["vat", "vat amount", "vat 15", "total vat", "vat at 15", "add vat", "tax amount", "output vat", "ضريبة القيمة المضافة", "ضريبة القيمة المضافة 15", "الضريبة", "مبلغ الضريبة", "قيمة الضريبة"] },
    { key: "total", type: "number", required: true, accept: isMoney, labels: ["total", "total amount", "grand total", "total including vat", "total incl vat", "total inc vat", "total amount due", "total due", "amount due", "balance due", "invoice total", "total payable", "amount payable", "total with vat", "الإجمالي", "الإجمالي شامل الضريبة", "المبلغ الإجمالي", "الإجمالي المستحق", "المبلغ المستحق", "إجمالي الفاتورة"] },
  ],
  paymentClaim: [
    { key: "claimNo", type: "text", required: true, labels: ["payment certificate no", "payment certificate number", "certificate no", "ipc no", "interim payment no", "claim no", "application no", "رقم المستخلص", "مستخلص رقم", "رقم شهادة الدفع"] },
    { key: "period", type: "date", labels: ["period ending", "period", "valuation date", "الفترة", "حتى تاريخ", "نهاية الفترة"] },
    { key: "contractValue", type: "number", accept: isMoney, labels: ["contract value", "contract sum", "original contract value", "قيمة العقد"] },
    { key: "toDate", type: "number", required: true, accept: isMoney, labels: ["work done to date", "total work done to date", "value of work done to date", "gross value to date", "gross amount to date", "total to date", "cumulative", "cumulative value", "الأعمال المنفذة حتى تاريخه", "الإجمالي حتى تاريخه", "الأعمال المنجزة حتى تاريخه", "إجمالي الأعمال المنفذة حتى تاريخه", "إجمالي الأعمال حتى تاريخه"] },
    { key: "previous", type: "number", required: true, accept: isMoney, labels: ["previous", "previously certified", "less previous", "less previous certificates", "previous certificates", "previously paid", "previous payments", "السابق", "المستخلصات السابقة", "المصروف سابقًا", "إجمالي المستخلصات السابقة", "ما سبق صرفه", "المعتمد سابقا"] },
    { key: "thisPeriod", type: "number", required: true, accept: isMoney, labels: ["this period", "this certificate", "current", "value of this certificate", "work done this period", "value this period", "this period value", "الحالي", "هذا المستخلص", "قيمة المستخلص الحالي", "قيمة الأعمال لهذه الفترة", "أعمال هذه الفترة", "المنفذ خلال الفترة", "قيمة هذا المستخلص"] },
    { key: "retentionPct", type: "percent", accept: isPercent, labels: ["retention percentage", "retention rate", "retention", "نسبة المحتجزات", "نسبة الضمان", "نسبة المحتجز", "المحتجزات"] },
    { key: "retention", type: "number", accept: isMoney, labels: ["retention amount", "less retention", "retention", "retention money", "المحتجزات", "مبلغ المحتجزات", "محتجز الضمان", "خصم المحتجزات", "ناقص المحتجزات"] },
    { key: "advanceRecovery", type: "number", accept: isMoney, labels: ["advance recovery", "less advance recovery", "advance payment recovery", "recovery of advance payment", "recovery of advance", "استرداد الدفعة المقدمة", "خصم الدفعة المقدمة", "استقطاع الدفعة المقدمة", "استرجاع الدفعة المقدمة"] },
    { key: "claimVat", type: "number", accept: isMoney, labels: ["vat", "vat 15", "vat amount", "add vat", "plus vat", "ضريبة القيمة المضافة", "ضريبة القيمة المضافة 15", "الضريبة", "مبلغ الضريبة", "يضاف ضريبة القيمة المضافة"] },
    { key: "totalDue", type: "number", accept: isMoney, labels: ["total due", "total amount due", "total payable", "total payable incl vat", "amount due incl vat", "gross amount due", "الإجمالي المستحق", "إجمالي المستحق", "المستحق شامل الضريبة", "الإجمالي شامل الضريبة", "المبلغ المستحق شامل الضريبة"] },
    { key: "net", type: "number", required: true, accept: isMoney, labels: ["net amount", "net payable", "amount due", "net amount due", "net amount payable", "amount payable", "net certified", "net due", "net due this certificate", "الصافي", "صافي المستحق", "المبلغ المستحق", "الصافي المستحق", "صافي المستخلص", "المبلغ المستحق الدفع", "صافي المبلغ المستحق"] },
  ],
};

/** The label part of a cell («Invoice No.:», «(رقم الفاتورة)»), normalised. */
const labelOf = (cell: string) => key(cell.replace(/[:：]\s*$/, ""));
const CURRENCY_WORD = /\b(?:sar|sr)\b|ر\.?\s?س\.?|ريال/gi;
const UNIT_WORDS = new Set(["sar", "sr", "riyal", "riyals", "ريال", "ر", "س", "رس", "amount"]);
/** The same label without its currency and its rate («Total (SAR)» → «total», «VAT 15%» → «vat», «Retention 10%» → «retention»), and that rate. */
const plainLabel = (label: string) => {
  const words = label.split(" ");
  const kept = words.filter((word, i) => !/^\d+(\.\d+)?$/.test(word) && !(UNIT_WORDS.has(word) && i > 0));
  return { label: kept.join(" "), rate: words.find(word => /^\d{1,2}(\.\d+)?$/.test(word)) ?? null };
};

type Hit = { value: string; loose: boolean; unsure?: boolean; rate?: string | null; row?: number; rowText?: string };
/** The value written beside a field's label: in the same cell after a colon, or in the next filled cell of the row. The exact label wins over a loose one;
 *  a value the field cannot hold (a heading beside «Total», a VAT number beside «VAT #») is passed over for the next place the label is written. */
function findValue(rows: string[][], def: FieldDef): Hit | null {
  const labels = def.labels.map(key);
  const looseLabels = def.labels.map(loose);
  const bags = def.labels.filter(label => key(label).includes(" ")).map(bag);
  const fits = (value: string) => {
    if (def.accept && !def.accept(value)) return false;
    if (def.type === "number") return moneyOf(value) !== null;
    if (def.type === "percent") return percentOf(value) !== null;
    if (def.type === "date") return documentDate(value) !== null;
    if (def.type === "vatNumber") return digitsIn(value).length >= 6 && !/[A-Za-z\u0600-\u06FF]{3,}/.test(value);
    return true;
  };
  // longest first, so «الإجمالي شامل الضريبة» wins over «الإجمالي» when a label and its value share one cell with no colon («البائع مكتب المثال»)
  const prefixes = [...labels].sort((a, b) => b.length - a.length);
  let exactUnfit: Hit | null = null;
  let looseHit: Hit | null = null;
  let sharedHit: Hit | null = null;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let i = 0; i < row.length; i++) {
      const cell = row[i];
      const colon = /^([^:：]{2,60})[:：]\s*(.+)$/.exec(cell);
      const candidates: Array<{ label: string; value: string | null }> = colon ? [{ label: colon[1], value: colon[2].trim() }] : [];
      const right = row.slice(i + 1).find(next => next.trim())?.trim() ?? null;
      candidates.push({ label: cell, value: right });
      // an Arabic PDF read in visual order: the value sits left of its label, which is then the row's last cell («٦٬٠٠٠ | المجموع قبل الضريبة»)
      const left = right === null ? [...row.slice(0, i)].reverse().find(prev => prev.trim())?.trim() ?? null : null;
      // and a long label wraps onto the next line on its own («ضريبة القيمة» / «%المضافة 15»): the two lines are one label when together they name it
      const next = rows[r + 1]?.filter(c => c.trim());
      const wordy = (text: string) => /[A-Za-z\u0600-\u06FF]/.test(text) && !/[0-9٠-٩]/.test(text);
      const wrapped = wordy(cell) && next?.length === 1 && moneyOf(next[0]) === null && !/[:：]/.test(next[0]) ? `${cell} ${next[0]}` : null;
      for (const label of wrapped ? [cell, wrapped] : [cell]) { if (left && wordy(cell)) candidates.push({ label, value: left }); if (label !== cell && right) candidates.push({ label, value: right }); }
      // «: T-110رقم الفاتورة»: the colon first and the value glued before the label, as the same PDF writes «رقم الفاتورة: T-110»
      const reversed = /^[:：]\s*(.+)$/.exec(cell.trim());
      if (reversed) for (const raw of [...def.labels].sort((a, b) => b.length - a.length)) {
        const at = reversed[1].lastIndexOf(raw);
        if (at > 0 && at + raw.length === reversed[1].length) { candidates.push({ label: raw, value: reversed[1].slice(0, at).trim() }); break; }
      }
      // a heading row of labels with their values in the row below, column under column («Subtotal | VAT | Total» over «1,200 | 180 | 1,380»):
      // only when the label row holds no figure and the row below has as many cells, so a value is never taken from another column
      const below = rows[r + 1];
      // and the row below is a single row of values (a table of item lines under the same heading row is read as a table, never as one field)
      const valuesOnly = (cells: string[] | undefined) => Boolean(cells && cells.length === row.length && cells.every(c => !c.trim() || /^[\d٠-٩\s.,٫٬%()\-\/]+$/.test(c.replace(CURRENCY_WORD, "").trim())));
      if (!colon && !row.some(c => /[0-9٠-٩]/.test(c)) && valuesOnly(below) && !valuesOnly(rows[r + 2]) && below[i]?.trim()) candidates.push({ label: cell, value: below[i].trim() });
      for (const candidate of candidates) {
        if (!candidate.value) continue;
        const label = labelOf(candidate.label);
        const plain = plainLabel(label);
        const exact = labels.includes(label) || (plain.label !== label && labels.includes(plain.label));
        if (exact) {
          const hit = { value: candidate.value, loose: false, rate: plain.rate, row: r, rowText: row.join(" | ") };
          if (fits(candidate.value)) return hit;
          // a label beside a value the field cannot hold: kept only as the last resort, so «not a number» is said where nothing better is written
          if (!exactUnfit && (!def.accept || def.accept(candidate.value))) exactUnfit = hit;
          continue;
        }
        const raw = candidate.label.replace(/[:：]\s*$/, "");
        if (!looseHit && fits(candidate.value) && (looseLabels.includes(loose(raw)) || bags.includes(bag(raw)))) looseHit = { value: candidate.value, loose: true, row: r, rowText: row.join(" | ") };
      }
      if (!sharedHit && !colon) {
        const whole = key(cell);
        const prefix = prefixes.find(label => whole.startsWith(`${label} `));
        // the cell's own text after the label, as written (key() only to find where the label ends)
        if (prefix) { const words = prefix.split(" ").length; const value = cell.trim().split(/\s+/).slice(words).join(" "); if (value && fits(value)) sharedHit = { value, loose: !(def.type === "text" && /^[A-Za-z0-9\u0660-\u0669#\/-]{1,20}$/.test(value) && /[0-9\u0660-\u0669]/.test(value)), row: r, rowText: row.join(" | ") }; }
      }
    }
  }
  return looseHit ?? sharedHit ?? exactUnfit;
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
/** A tax line that holds a number of 10 to 17 digits that is not a valid VAT number (14 digits, or not 3 to 3): the number is in the file but wrong,
 *  which the screen says as «wrong length», never «not found» (live check 2026-12-23: a 14-digit VAT number was called missing). */
function wrongLengthVatNumber(rows: string[][]): Hit | null {
  for (const row of rows) {
    const line = row.join(" ");
    if (!TAX_WORD.test(line) || BUYER_WORD.test(line)) continue;
    const run = line.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).match(/(?<![\d.,])\d[\d -]{8,22}\d(?![\d.,])/g)?.map(m => m.trim()).find(m => { const len = m.replace(/[\s-]/g, "").length; return len >= 10 && len <= 17; });
    if (run) return { value: run, loose: true };
  }
  return null;
}
const TITLE_WORDS: Record<string, RegExp> = {
  paymentClaim: /(?:payment\s+(?:claim|certificate|application)|progress\s+claim|interim\s+(?:payment|claim)|claim|ipc|مستخلص|شهادة\s+دفع)/i,
  invoice: /(?:tax\s+invoice|invoice|فاتورة(?:\s+ضريبية)?)/i,
  inspectionRequest: /(?:inspection\s+request|wir|طلب\s+فحص(?:\s+أعمال)?)/i,
};
function numberInTitle(rows: string[][], kind: string): Hit | null {
  const word = TITLE_WORDS[kind];
  if (!word) return null;
  for (const row of rows.slice(0, 3)) {
    const line = row.join(" ").trim();
    const m = new RegExp(`^${word.source}\\s*(?:no\\.?|number|#|رقم)?\\s*[:#]?\\s*([A-Za-z]{0,4}[-/]?[0-9\u0660-\u0669][\\w\\-/]*)\\s*$`, "i").exec(line);
    if (m) return { value: m[1], loose: false };
  }
  return null;
}
function readField(def: FieldDef, hit: Hit | null): DocumentField {
  if (!hit) return { key: def.key, value: null, number: null, confidence: "low", review: ["MISSING"] };
  const source = hit.row !== undefined ? { row: hit.row, text: hit.rowText ?? "" } : null;
  // a label found beside something that is not a figure, a date or a VAT number of that field is a question, never a value: a word of a long Arabic
  // label shown as the total or the period, or «1.234» shown as 1.234, is a wrong fact (hidden check 2026-12-23). The buyer is asked to enter it.
  const unreadable = (): DocumentField => ({ key: def.key, value: null, number: null, confidence: "low", review: ["UNREADABLE"], labelFound: true, source });
  const review: ReviewReason[] = hit.loose ? ["LABEL_LOOSE"] : [];
  // a VAT number taken beside a tax word with no label of its own, or one of two in the document: a question, not a reading (the buyer's in the seller's place is worse)
  if (hit.unsure) review.push("VAT_NUMBER_UNSURE");
  let number: number | null = null;
  // strictly: «1.234,56» is never 1.234, and a figure we cannot tell apart is asked for, not guessed (shared/moneyText.ts)
  if (def.type === "number" || def.type === "percent") {
    number = def.type === "number" ? moneyOf(hit.value) : percentOf(hit.value);
    if (number === null) return unreadable();
  }
  if (def.type === "date" && !documentDate(hit.value)) return unreadable();
  if (def.type === "vatNumber") {
    const digits = hit.value.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660));
    // a run of figures that is not a VAT number of 15 from 3 to 3 is printed but wrong; anything else beside the label is not a VAT number at all
    if (digits.replace(/\D/g, "").length < 6 || /[A-Za-z\u0600-\u06FF]{3,}/.test(digits)) return unreadable();
    if (!VAT_NUMBER.test(digits.replace(/[\s-]/g, ""))) review.push("BAD_VAT_NUMBER");
  }
  return { key: def.key, value: hit.value, number, confidence: review.length ? "medium" : "high", review, source };
}

/** A recognised document other than the daily report: its kind, every field with its confidence, and its own checks. A failed check lowers its fields to medium. */
export function readConstructionDocument(rows: string[][], kind: "inspectionRequest" | "invoice" | "paymentClaim") {
  const several = vatNumbersIn(rows).size > 1;
  const hits = new Map<string, Hit | null>();
  const fields = FIELDS[kind].map(def => {
    let hit = findValue(rows, def);
    if (def.type === "vatNumber") {
      hit ??= vatNumberNearTaxWord(rows) ?? wrongLengthVatNumber(rows);
      if (hit && several) hit = { ...hit, unsure: true };
    }
    // «PAYMENT CLAIM No. 12», «مستخلص رقم 11»: a document's number in its title line, when no label of its own gives it
    if (!hit && (def.key === "claimNo" || def.key === "requestNo" || def.key === "invoiceNo")) hit = numberInTitle(rows, kind);
    hits.set(def.key, hit);
    const field = readField(def, hit);
    // an optional line that is not in the file (no advance recovery on this certificate) is no reason for a look; a check that needs it asks below
    if (!hit && !def.required) field.review = [];
    return field;
  });
  // «Retention 10%: 25,000»: the rate written in the label is the retention rate when no line of its own gives it
  const pct = fields.find(field => field.key === "retentionPct");
  const rate = hits.get("retention")?.rate;
  if (pct && pct.value === null && rate) Object.assign(pct, { value: `${rate}%`, number: Number(rate), confidence: "high", review: [] });
  const byKey = Object.fromEntries(fields.map(field => [field.key, field]));
  // a certificate's summary table: its total row gives to date, previous and this period where no line of their own says them, and is checked
  // against them where one does; every line and every column is checked too (claimSummary.ts)
  const summary = kind === "paymentClaim" ? readClaimSummary(rows) : null;
  const tableChecks: DocumentCheck[] = [...(summary?.checks ?? [])];
  const tableUnchecked = [...(summary?.unchecked ?? [])];
  if (summary?.total) for (const column of ["toDate", "previous", "thisPeriod"] as const) {
    const field = byKey[column]; const stated = summary.total[column];
    if (!field || stated === null) continue;
    if (field.value === null || field.number === null) Object.assign(field, { value: String(stated), number: stated, confidence: "high", review: [] });
    else if (Math.abs(field.number - stated) > 0.01) tableChecks.push({ code: "CLAIM_TABLE_TOTAL", ok: false, detail: `${stated} / ${field.number}`, fields: [column], computed: stated, stated: field.number });
  }
  // an invoice's item lines: quantity × price = amount on each, and the lines = the amount before VAT (invoiceLines.ts)
  if (kind === "invoice") {
    const summaryLabels = FIELDS.invoice.filter(def => ["subtotal", "vat", "total"].includes(def.key)).flatMap(def => def.labels.map(key));
    const isSummary = (cell: string) => { const label = labelOf(cell.replace(/[:：].*$/, "")); return summaryLabels.includes(label) || summaryLabels.includes(plainLabel(label).label); };
    const items = readInvoiceLines(rows, isSummary, byKey.subtotal?.number ?? null);
    tableChecks.push(...items.checks); tableUnchecked.push(...items.unchecked);
  }
  const numbers = Object.fromEntries(fields.map(field => [field.key, field.number]));
  const found = new Set(fields.filter(field => field.value !== null || field.labelFound).map(field => field.key));
  const base = kind === "inspectionRequest" ? { checks: [] as DocumentCheck[], unchecked: [] } : documentChecks(kind, numbers, found);
  // the seller's VAT number is a check of its own: a number of the wrong form is a finding, so the headline never says «matches» beside it
  if (kind === "invoice") {
    const vatNo = byKey.vatNumber;
    if (vatNo?.value) tableChecks.push({ code: "VAT_NUMBER", ok: !vatNo.review.includes("BAD_VAT_NUMBER"), detail: vatNo.value, fields: ["vatNumber"] });
    else tableUnchecked.push({ code: "VAT_NUMBER", reason: "MISSING_FIELDS", missing: ["vatNumber"], fields: ["vatNumber"] });
  }
  const checks = [...base.checks, ...tableChecks];
  const unchecked = [...base.unchecked, ...tableUnchecked];
  // A failed check marks only the fields it does not share with a passing one: 15% of 1,200 is 180, so when 1,200 + 180 ≠ 1,400 the total is the one
  // to doubt, not the amount and the VAT (filming on the live tool, 2026-12-23). When every field of the failed check is confirmed elsewhere, all are marked.
  const passing = new Set(checks.filter(check => check.ok).flatMap(check => check.fields));
  // a rate (the retention 10%) is set by the contract and is the last figure to doubt: it is blamed only when the check holds nothing else
  const typeOf = Object.fromEntries(FIELDS[kind].map(def => [def.key, def.type]));
  const blamed = (check: DocumentCheck) => {
    const amounts = check.fields.filter(f => typeOf[f] !== "percent");
    const pool = amounts.length ? amounts : check.fields;
    return pool.some(f => !passing.has(f)) ? pool.filter(f => !passing.has(f)) : pool;
  };
  for (const check of checks.filter(c => c.code !== "VAT_NUMBER")) if (!check.ok) for (const k of blamed(check)) {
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
  // a figure a check needs and could not read is marked for review too, so the table and the amber line name the same fields
  for (const item of unchecked) for (const k of item.missing) { const field = byKey[k]; if (field && !field.review.length) { field.review.push("MISSING"); field.confidence = "low"; } }
  return { kind, fields: fields.map(field => ({ ...field, required: required.has(field.key) })), checks, unchecked, summaryLines: summary?.lines ?? [], needsReview: fields.filter(field => field.review.length).length };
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
